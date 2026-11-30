'use client';

import React, { useState, useMemo } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Users,
  FileText,
  Download,
  MessageSquareQuote,
  CheckCircle2,
  Send,
  RefreshCw,
  Loader2,
  Activity,
  HelpCircle,
  Printer,
  Scale,
  Code2,
  Eye,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { AcademicMarkdownViewer } from '@/components/docente/AcademicMarkdownViewer';
import type { SubmissionFileAttachment } from '@/lib/files/extractText';
import type { CognitiveTelemetryData } from '@/components/alumno/TelemetryEditor';

export interface EditableCriterionEvaluation {
  criterion_id: string;
  criterion_title: string;
  weight_percentage: number;
  score_0_to_100: number;
  teacher_score: number;
  weighted_points: number;
  evidence_quote: string;
  detailed_feedback: string;
  teacher_comment: string;
}

export interface OralDefenseQuestionItem {
  question_number: number;
  question: string;
  reference_excerpt: string;
  why_it_verifies_authorship: string;
  expected_mastery_answer: string;
  defended?: boolean;
  defended_successfully?: boolean;
}

export interface PeerSimilarityMatchItem {
  id: string;
  similarity_percentage: number;
  flagged_for_collusion: boolean;
  peer_name: string;
  peer_submission_id: string;
}

interface HumanInTheLoopReviewProps {
  courseTitle?: string;
  assignmentTitle?: string;
  submission: {
    id: string;
    status: string;
    content_text: string;
    submitted_at: string | null;
    file_attachments: SubmissionFileAttachment[];
    telemetry: CognitiveTelemetryData;
    student_name: string;
    student_email: string;
    attempt_number?: number;
    allow_resubmission?: boolean;
    previous_attempts_history?: Array<{
      attempt_number: number;
      submitted_at: string | null;
      content_text: string;
      final_score?: number | null;
      teacher_general_feedback?: string | null;
    }>;
  };
  evaluation: {
    id: string;
    max_peer_similarity_pct: number;
    integrity_risk: 'bajo' | 'medio' | 'alto';
    integrity_justification: string;
    stylistic_audit: {
      coherence_score?: number;
      technical_depth?: string;
      telemetry_correlation?: string;
      observed_signals?: string[];
      requires_oral_defense?: boolean;
      telemetry_penalty_applied?: boolean;
      total_pasted_chars?: number;
    };
    ai_suggested_score: number;
    final_score: number | null;
    criterion_evaluations: EditableCriterionEvaluation[];
    oral_defense_questions: OralDefenseQuestionItem[];
    teacher_general_feedback: string | null;
    is_published_to_student: boolean;
  } | null;
  peerMatches: PeerSimilarityMatchItem[];
  onRefreshEvaluation?: () => Promise<void>;
}

export function HumanInTheLoopReview({
  courseTitle = 'Materia Universitaria',
  assignmentTitle = 'Evaluación Académica',
  submission,
  evaluation,
  peerMatches,
  onRefreshEvaluation,
}: HumanInTheLoopReviewProps) {
  const supabase = createSupabaseBrowserClient();

  const [mobileTab, setMobileTab] = useState<'submission' | 'audit'>('audit');
  const [rawViewMode, setRawViewMode] = useState(false);

  const [criteriaList, setCriteriaList] = useState<
    EditableCriterionEvaluation[]
  >(evaluation?.criterion_evaluations || []);

  const [oralQuestions, setOralQuestions] = useState<OralDefenseQuestionItem[]>(
    (evaluation?.oral_defense_questions || []).map((q) => ({
      ...q,
      defended: Boolean(q.defended ?? q.defended_successfully),
      defended_successfully: Boolean(q.defended ?? q.defended_successfully),
    }))
  );

  const [generalFeedback, setGeneralFeedback] = useState<string>(
    evaluation?.teacher_general_feedback || ''
  );

  const [oralAdjustmentPoints, setOralAdjustmentPoints] = useState<number>(0);
  const [savingDefenseIdx, setSavingDefenseIdx] = useState<number | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isReevaluating, setIsReevaluating] = useState(false);
  const [evalProgressStage, setEvalProgressStage] = useState<
    null | { step: 1 | 2 | 3; label: string }
  >(null);
  const [isPublished, setIsPublished] = useState<boolean>(
    evaluation?.is_published_to_student || false
  );
  const [allowResubmission, setAllowResubmission] = useState<boolean>(
    Boolean(submission.allow_resubmission)
  );
  const [isGrantingSecondChance, setIsGrantingSecondChance] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  // Detectar si la telemetría o la IA marcaron la entrega como "Condicionada a defensa oral"
  const totalPastedChars = useMemo(() => {
    return (submission.telemetry?.massive_paste_alerts || []).reduce(
      (acc, a) => acc + (Number(a.char_count) || 0),
      0
    );
  }, [submission.telemetry?.massive_paste_alerts]);

  const isBlindDelegationTelemetry =
    (submission.telemetry?.active_editing_seconds || 0) < 45 &&
    (submission.telemetry?.paste_events_count || 0) >= 1 &&
    (totalPastedChars > 1000 || (submission.content_text || '').length > 1000);

  const isExternalFileWithoutEditorProcess =
    (submission.telemetry?.active_editing_seconds || 0) < 45 &&
    (submission.file_attachments?.length || 0) > 0;

  const requiresOralDefense =
    Boolean(evaluation?.stylistic_audit?.requires_oral_defense) ||
    isBlindDelegationTelemetry ||
    isExternalFileWithoutEditorProcess ||
    evaluation?.integrity_risk === 'alto';

  // Contador vivo de preguntas de defensa oral aprobadas
  const defendedCount = useMemo(() => {
    return oralQuestions.filter(
      (q) => Boolean(q.defended ?? q.defended_successfully)
    ).length;
  }, [oralQuestions]);

  // Calificación final ponderada + ajuste por defensa oral
  const calculatedFinalScore = useMemo(() => {
    if (criteriaList.length === 0) return evaluation?.final_score || 0;
    const rubricWeightedTotal = criteriaList.reduce((acc, item) => {
      const score = Number(item.teacher_score ?? item.score_0_to_100) || 0;
      const weight = Number(item.weight_percentage) || 0;
      return acc + (score * weight) / 100;
    }, 0);
    const adjusted = Math.max(
      0,
      Math.min(100, rubricWeightedTotal + oralAdjustmentPoints)
    );
    return Number(adjusted.toFixed(2));
  }, [criteriaList, evaluation?.final_score, oralAdjustmentPoints]);

  const handleCriterionScoreChange = (index: number, newScore: number) => {
    const clamped = Math.max(0, Math.min(100, newScore));
    setCriteriaList((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              ...item,
              teacher_score: clamped,
              weighted_points: Number(
                ((clamped * item.weight_percentage) / 100).toFixed(2)
              ),
            }
          : item
      )
    );
  };

  const handleCriterionCommentChange = (index: number, newComment: string) => {
    setCriteriaList((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, teacher_comment: newComment } : item
      )
    );
  };

  // Guardar inmediatamente el estado `defended: boolean` en el JSON de `ai_evaluations`
  const handleToggleOralDefense = async (index: number) => {
    const nextQuestions = oralQuestions.map((q, idx) => {
      if (idx !== index) return q;
      const nextState = !Boolean(q.defended ?? q.defended_successfully);
      return {
        ...q,
        defended: nextState,
        defended_successfully: nextState,
      };
    });

    setOralQuestions(nextQuestions);

    if (!evaluation?.id) return;
    setSavingDefenseIdx(index);
    try {
      await supabase
        .from('ai_evaluations')
        .update({
          oral_defense_questions: nextQuestions,
          updated_at: new Date().toISOString(),
        })
        .eq('id', evaluation.id);
    } finally {
      setSavingDefenseIdx(null);
    }
  };

  // Botón rápido: Aplicar ajuste de calificación según resultado de Defensa Oral (X / 3)
  const handleApplyOralDefenseAdjustment = async () => {
    const totalQuestions = oralQuestions.length || 3;
    let delta = 0;
    let defenseNote = '';

    if (defendedCount === totalQuestions) {
      // 3/3 defendidas: si había penalización por telemetría, bonifica/restaura +10 pts
      delta = requiresOralDefense ? 10 : 5;
      defenseNote = `[Defensa Oral Aprobada (${defendedCount}/${totalQuestions})]: El alumno sustentó satisfactoriamente sus decisiones técnicas en clase (+${delta} pts).`;
    } else if (defendedCount === 2) {
      delta = 0;
      defenseNote = `[Defensa Oral Parcial (${defendedCount}/${totalQuestions})]: El alumno respondió correctamente 2 de 3 preguntas técnicas; se mantiene la nota ponderada.`;
    } else if (defendedCount === 1) {
      delta = -15;
      defenseNote = `[Defensa Oral Insuficiente (${defendedCount}/${totalQuestions})]: El alumno solo pudo justificar 1 de 3 preguntas sobre su propia entrega (${delta} pts).`;
    } else {
      delta = -30;
      defenseNote = `[Defensa Oral No Acreditada (0/${totalQuestions})]: El alumno no logró explicar las decisiones ni fragmentos de su entrega (${delta} pts).`;
    }

    setOralAdjustmentPoints(delta);

    const updatedFeedback = generalFeedback.includes('[Defensa Oral')
      ? generalFeedback.replace(/\[Defensa Oral[^\n]*/g, defenseNote)
      : `${generalFeedback ? generalFeedback.trim() + '\n\n' : ''}${defenseNote}`;

    setGeneralFeedback(updatedFeedback);

    if (evaluation?.id) {
      const newFinal = Math.max(
        0,
        Math.min(
          100,
          Number(
            (
              criteriaList.reduce(
                (acc, item) =>
                  acc +
                  ((Number(item.teacher_score ?? item.score_0_to_100) || 0) *
                    (Number(item.weight_percentage) || 0)) /
                    100,
                0
              ) + delta
            ).toFixed(2)
          )
        )
      );

      await supabase
        .from('ai_evaluations')
        .update({
          final_score: newFinal,
          oral_defense_questions: oralQuestions,
          teacher_general_feedback: updatedFeedback,
          updated_at: new Date().toISOString(),
        })
        .eq('id', evaluation.id);

      setBannerMessage(
        `Ajuste por Defensa Oral aplicado (${defendedCount}/${totalQuestions} aprobadas -> ${
          delta >= 0 ? `+${delta}` : delta
        } pts). Nueva nota: ${newFinal}/100.`
      );
    }
  };

  const handleDownloadFile = async (attachment: SubmissionFileAttachment) => {
    const { data } = await supabase.storage
      .from('submissions')
      .createSignedUrl(attachment.storage_path, 300);

    if (data?.signedUrl) {
      window.open(data.signedUrl, '_blank');
    }
  };

  const handleRunOrRepeatAiEvaluation = async () => {
    setIsReevaluating(true);
    setBannerMessage(null);
    setEvalProgressStage({
      step: 1,
      label: '1/3 Preparando entrega y archivos adjuntos...',
    });

    const stageTimer = setTimeout(() => {
      setEvalProgressStage({
        step: 2,
        label:
          '2/3 Analizando trazabilidad, similitud (pgvector) y rúbrica con Gemini en paralelo...',
      });
    }, 600);

    try {
      const resp = await fetch('/api/ai/evaluate-submission', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: submission.id,
          forceReevaluate: true,
        }),
      });

      clearTimeout(stageTimer);
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudo ejecutar la evaluación IA.');
      }

      setEvalProgressStage({
        step: 3,
        label: '3/3 ¡Listo! Sincronizando resultados en el panel docente...',
      });

      await onRefreshEvaluation?.();
      setBannerMessage(
        'Evaluación asistida por IA actualizada correctamente.'
      );
    } catch (err) {
      clearTimeout(stageTimer);
      setEvalProgressStage(null);
      setBannerMessage(
        err instanceof Error ? err.message : 'Error al re-evaluar.'
      );
    } finally {
      setIsReevaluating(false);
      setTimeout(() => setEvalProgressStage(null), 1800);
    }
  };

  const handlePublishFinalGrade = async () => {
    if (!evaluation) return;
    setIsPublishing(true);
    setBannerMessage(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error: updateErr } = await supabase
        .from('ai_evaluations')
        .update({
          final_score: calculatedFinalScore,
          criterion_evaluations: criteriaList,
          oral_defense_questions: oralQuestions,
          teacher_general_feedback: generalFeedback,
          reviewed_by: user?.id || null,
          reviewed_at: new Date().toISOString(),
          is_published_to_student: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', evaluation.id);

      if (updateErr) throw updateErr;

      await supabase
        .from('submissions')
        .update({ status: 'publicado' })
        .eq('id', submission.id);

      setIsPublished(true);
      setBannerMessage(
        `¡Calificación final (${calculatedFinalScore}/100) publicada exitosamente al alumno!`
      );
    } catch (err) {
      setBannerMessage(
        err instanceof Error
          ? err.message
          : 'Error al publicar la calificación.'
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const handleExportPdfReport = () => {
    window.print();
  };

  // Autorizar Segunda Oportunidad (Modelo por Competencias TecNM)
  const handleGrantSecondOpportunity = async () => {
    setIsGrantingSecondChance(true);
    setBannerMessage(null);
    try {
      const nextValue = !allowResubmission;
      const { error } = await supabase
        .from('submissions')
        .update({
          allow_resubmission: nextValue,
          updated_at: new Date().toISOString(),
        })
        .eq('id', submission.id);

      if (error) throw error;

      setAllowResubmission(nextValue);
      setBannerMessage(
        nextValue
          ? '¡Segunda Oportunidad autorizada! El alumno ha recibido una notificación y puede enviar su Intento #2.'
          : 'Se revocó el permiso de segunda oportunidad.'
      );
    } catch (err) {
      setBannerMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar el permiso de segunda oportunidad.'
      );
    } finally {
      setIsGrantingSecondChance(false);
    }
  };

  const activeSeconds = submission.telemetry?.active_editing_seconds || 0;
  const activeMinutes = Math.floor(activeSeconds / 60);
  const activeRemSeconds = activeSeconds % 60;

  // Índice Visual de Autoría Cognitiva (0 a 100%) para proyección en pantalla grande
  const authorshipIndexPct = useMemo(() => {
    const typedRatio = submission.telemetry?.typed_ratio ?? 100;
    const coherence = evaluation?.stylistic_audit?.coherence_score ?? 85;
    const peerSimPenalty = Math.max(
      0,
      (evaluation?.max_peer_similarity_pct || 0) - 50
    );
    const shortTimePenalty =
      isBlindDelegationTelemetry || activeSeconds < 45 ? 45 : 0;

    const rawIndex = Math.round(
      typedRatio * 0.55 + coherence * 0.45 - peerSimPenalty * 0.6 - shortTimePenalty
    );
    return Math.max(5, Math.min(99, rawIndex));
  }, [
    activeSeconds,
    evaluation?.max_peer_similarity_pct,
    evaluation?.stylistic_audit?.coherence_score,
    isBlindDelegationTelemetry,
    submission.telemetry?.typed_ratio,
  ]);

  return (
    <div className="space-y-5">
      {/* ====================================================================
          VISTA INTERACTIVA EN PANTALLA (Oculta al imprimir con print:hidden)
      ==================================================================== */}
      <div className="space-y-5 print:hidden">
        {/* Cabecera del Dictamen Académico Oficial */}
        <div className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-[#0F294A] bg-white shadow-xs">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#0F294A]">
                  DICTAMEN ACADÉMICO OFICIAL • REVISIÓN DOCENTE (HUMAN-IN-THE-LOOP)
                </span>
                <span className="rounded border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-[#0F172A]">
                  Intento #{submission.attempt_number || 1}{' '}
                  {(submission.attempt_number || 1) > 1
                    ? '(Segunda Oportunidad)'
                    : '(Primera Oportunidad)'}
                </span>
                {allowResubmission && (
                  <span className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#065F46]">
                    2da Oportunidad Autorizada
                  </span>
                )}
                {requiresOralDefense && (
                  <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-[#92400E]">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#B45309]" />
                    Calificación condicionada a defensa oral
                  </span>
                )}
              </div>
              <h1 className="mt-1.5 text-xl font-extrabold text-[#0F172A]">
                {submission.student_name}
              </h1>
              <p className="text-xs text-[#475569]">
                Correo: {submission.student_email} • Fecha de recepción:{' '}
                {submission.submitted_at
                  ? new Date(submission.submitted_at).toLocaleString()
                  : 'En borrador'}{' '}
                • Folio: <span className="font-mono">{submission.id.slice(0, 8).toUpperCase()}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isReevaluating}
                onClick={handleRunOrRepeatAiEvaluation}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-[#0F172A] hover:bg-slate-50 disabled:opacity-50"
              >
                {isReevaluating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                {evaluation ? 'Actualizar Análisis' : 'Ejecutar Análisis'}
              </button>

              {evaluation && (
                <div
                  className={`rounded-lg border px-4 py-2 text-right ${
                    requiresOralDefense
                      ? 'border-amber-300 bg-amber-50/70'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <span
                    className={`block text-[10px] font-bold uppercase ${
                      requiresOralDefense ? 'text-[#92400E]' : 'text-[#475569]'
                    }`}
                  >
                    Pre-evaluación Rúbrica: {evaluation.ai_suggested_score}/100
                    {requiresOralDefense ? ' (Condicionada)' : ''}
                  </span>
                  <span className="text-base font-extrabold text-[#0F172A]">
                    Dictamen Docente: {calculatedFinalScore} / 100
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {evalProgressStage && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/90 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-indigo-950">
              <span className="inline-flex items-center gap-2">
                {evalProgressStage.step < 3 ? (
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                )}
                {evalProgressStage.label}
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-700 shadow-sm">
                Etapa {evalProgressStage.step}/3
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-indigo-200/70">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                style={{ width: `${(evalProgressStage.step / 3) * 100}%` }}
              />
            </div>
          </div>
        )}

        {bannerMessage && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-semibold text-indigo-900">
            {bannerMessage}
          </div>
        )}

        {/* Selector de Pestañas en Móvil (Mobile-First) */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-200/70 p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab('submission')}
            className={`rounded-lg py-2 text-xs font-bold ${
              mobileTab === 'submission'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600'
            }`}
          >
            1. Entrega y Archivos
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('audit')}
            className={`rounded-lg py-2 text-xs font-bold ${
              mobileTab === 'audit'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600'
            }`}
          >
            2. Auditoría IA y Rúbrica
          </button>
        </div>

        {/* Vista Dividida: Izquierda (Entrega) / Derecha (Auditoría IA + Rúbrica + Defensa Oral) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* ================================================================
              COLUMNA IZQUIERDA: CONTENIDO ENTREGADO (MARKDOWN / CÓDIGO) Y ARCHIVOS
          ================================================================ */}
          <div
            className={`space-y-4 lg:col-span-5 ${
              mobileTab === 'audit' ? 'hidden lg:block' : 'block'
            }`}
          >
            {/* Archivos Adjuntos */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900">
                Archivos Adjuntos ({submission.file_attachments?.length || 0})
              </h2>

              {!submission.file_attachments ||
              submission.file_attachments.length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">
                  El alumno no adjuntó archivos externos.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {submission.file_attachments.map((att, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 text-xs"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="h-4 w-4 shrink-0 text-indigo-600" />
                        <span className="truncate font-semibold text-slate-800">
                          {att.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownloadFile(att)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Abrir
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Contenido del Editor Integrado con Renderizador Académico de Markdown y Código */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900">
                  Contenido Redactado en el Editor Integrado
                </h2>
                <button
                  type="button"
                  onClick={() => setRawViewMode((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {rawViewMode ? (
                    <>
                      <Eye className="h-3.5 w-3.5 text-indigo-600" />
                      Vista Académica
                    </>
                  ) : (
                    <>
                      <Code2 className="h-3.5 w-3.5 text-slate-500" />
                      Texto Raw
                    </>
                  )}
                </button>
              </div>

              <div className="mt-3 max-h-[680px] overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                {rawViewMode ? (
                  <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-800">
                    {submission.content_text ||
                      '(Sin texto en el editor integrado)'}
                  </pre>
                ) : (
                  <AcademicMarkdownViewer content={submission.content_text} />
                )}
              </div>

              {/* Historial Auditable de Intentos Previos (Intento #1) */}
              {submission.previous_attempts_history &&
                submission.previous_attempts_history.length > 0 && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                    <span className="block text-xs font-extrabold uppercase tracking-wider text-amber-900">
                      Historial Auditable de Intentos Previos (
                      {submission.previous_attempts_history.length})
                    </span>
                    <div className="mt-2 space-y-2">
                      {submission.previous_attempts_history.map((prev, pIdx) => (
                        <div
                          key={pIdx}
                          className="rounded-lg border border-amber-200 bg-white p-3 text-xs"
                        >
                          <div className="flex items-center justify-between font-bold text-slate-800">
                            <span>
                              Intento #{prev.attempt_number || pIdx + 1} (1ra
                              Oportunidad)
                            </span>
                            {prev.final_score !== undefined &&
                              prev.final_score !== null && (
                                <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-900">
                                  Nota previa: {prev.final_score}/100
                                </span>
                              )}
                          </div>
                          {prev.submitted_at && (
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              Entregado:{' '}
                              {new Date(prev.submitted_at).toLocaleString()}
                            </p>
                          )}
                          {prev.teacher_general_feedback && (
                            <p className="mt-1 text-[11px] text-slate-600">
                              <strong>Feedback previo:</strong>{' '}
                              {prev.teacher_general_feedback}
                            </p>
                          )}
                          <p className="mt-1.5 line-clamp-3 font-mono text-[11px] text-slate-500">
                            {prev.content_text}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          </div>

          {/* ================================================================
              COLUMNA DERECHA: AUDITORÍA IA, RÚBRICA Y DEFENSA ORAL FUNCIONAL
          ================================================================ */}
          <div
            className={`space-y-5 lg:col-span-7 ${
              mobileTab === 'submission' ? 'hidden lg:block' : 'block'
            }`}
          >
            {!evaluation ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-bold text-slate-800">
                  Esta entrega aún no tiene evaluación generada por IA
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Haz clic en &ldquo;Ejecutar Pipeline IA&rdquo; arriba para correr los Pasos A, B, C y D.
                </p>
              </div>
            ) : (
              <>
                {/* 1. SECCIÓN I: INFORME TÉCNICO DE TRAZABILIDAD COGNITIVA Y AUTORÍA */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
                    <div className="flex items-center gap-2.5">
                      {evaluation.integrity_risk === 'bajo' &&
                      !requiresOralDefense ? (
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-[#065F46]">
                          <ShieldCheck className="h-5 w-5" />
                        </div>
                      ) : evaluation.integrity_risk === 'medio' &&
                        !isBlindDelegationTelemetry ? (
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-[#92400E]">
                          <AlertTriangle className="h-5 w-5" />
                        </div>
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-[#991B1B]">
                          <ShieldAlert className="h-5 w-5" />
                        </div>
                      )}
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1B396A]">
                          SECCIÓN I • EXPEDIENTE DE TRAZABILIDAD COGNITIVA
                        </span>
                        <h2 className="text-base font-bold text-[#0F172A]">
                          Informe de Construcción Progresiva y Autoría
                        </h2>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {requiresOralDefense && (
                        <span className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold uppercase text-[#92400E]">
                          Sujeto a Defensa Oral
                        </span>
                      )}
                      <span
                        className={`rounded border px-3 py-1 text-xs font-bold uppercase ${
                          evaluation.integrity_risk === 'bajo'
                            ? 'border-emerald-200 bg-emerald-50 text-[#065F46]'
                            : evaluation.integrity_risk === 'medio'
                            ? 'border-amber-200 bg-amber-50 text-[#92400E]'
                            : 'border-rose-200 bg-rose-50 text-[#991B1B]'
                        }`}
                      >
                        Observación: {evaluation.integrity_risk}
                      </span>
                    </div>
                  </div>

                  {/* Resumen Formal de Autoría y Dictamen Técnico */}
                  <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                            Índice de Construcción Documentada en Plataforma
                          </span>
                          <span
                            className={`text-xs font-bold ${
                              authorshipIndexPct >= 70 && !requiresOralDefense
                                ? 'text-[#065F46]'
                                : authorshipIndexPct >= 45
                                ? 'text-[#92400E]'
                                : 'text-[#991B1B]'
                            }`}
                          >
                            {authorshipIndexPct}% de Evidencia de Proceso
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full transition-all duration-500 ${
                              authorshipIndexPct >= 70 && !requiresOralDefense
                                ? 'bg-[#065F46]'
                                : authorshipIndexPct >= 45
                                ? 'bg-[#B45309]'
                                : 'bg-[#991B1B]'
                            }`}
                            style={{ width: `${authorshipIndexPct}%` }}
                          />
                        </div>
                        <p className="text-xs leading-relaxed text-[#475569]">
                          <strong className="text-[#0F172A]">
                            Observación Técnica del Proceso:
                          </strong>{' '}
                          {evaluation.integrity_justification}
                        </p>
                      </div>

                      <div className="shrink-0 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-center">
                        <span className="block text-xl font-extrabold text-[#0F294A]">
                          {authorshipIndexPct}%
                        </span>
                        <span className="text-[10px] font-bold uppercase text-[#475569]">
                          Trazabilidad
                        </span>
                      </div>
                    </div>
                  </div>

                  {isBlindDelegationTelemetry && (
                    <div className="mt-3 rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs font-bold text-rose-900">
                      Alerta de Acoplamiento de Telemetría: Se detectó un tiempo activo menor a 45 segundos ({activeSeconds}s) con inserción de bloque masivo (&gt;1,000 caracteres). Se aplicó penalización en criterios de proceso y la nota queda condicionada a defensa oral.
                    </div>
                  )}

                  {isExternalFileWithoutEditorProcess &&
                    !isBlindDelegationTelemetry && (
                      <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-bold text-amber-950">
                        Documento Externo (.DOCX / .PDF) Sin Proceso en Editor: El alumno subió {submission.file_attachments.length} archivo(s) con solo {activeSeconds}s de edición activa en plataforma. Class IA extrajo y evaluó el texto completo del documento adjunto y condicionó la calificación a las 3 preguntas de Defensa Oral generadas de dicho archivo.
                      </div>
                    )}

                  {/* 4 Tarjetas Contrastadas de Telemetría Forense */}
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                      <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-slate-500">
                        <Activity className="h-3.5 w-3.5 text-indigo-600" />
                        Tiempo Activo
                      </span>
                      <p className="mt-1 text-base font-black text-slate-900">
                        {activeMinutes}m {activeRemSeconds}s
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500">
                        {submission.telemetry?.keystroke_count || 0} pulsaciones
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                      <span className="text-[11px] font-bold uppercase text-slate-500">
                        Tecleo vs. Pegado
                      </span>
                      <p
                        className={`mt-1 text-base font-black ${
                          (submission.telemetry?.typed_ratio ?? 100) >= 65
                            ? 'text-emerald-700'
                            : (submission.telemetry?.typed_ratio ?? 100) >= 35
                            ? 'text-amber-700'
                            : 'text-rose-700'
                        }`}
                      >
                        {submission.telemetry?.typed_ratio ?? 100}% Manual
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500">
                        {Math.max(
                          submission.telemetry?.total_pasted_chars || 0,
                          totalPastedChars
                        )}{' '}
                        chars pegados
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                      <span className="text-[11px] font-bold uppercase text-slate-500">
                        Cambios de Pestaña
                      </span>
                      <p className="mt-1 text-base font-black text-slate-900">
                        {submission.telemetry?.tab_switch_count ??
                          submission.telemetry?.focus_loss_count ??
                          0}{' '}
                        salidas
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500">
                        {Math.floor(
                          (submission.telemetry?.outside_window_seconds || 0) /
                            60
                        )}
                        m{' '}
                        {(submission.telemetry?.outside_window_seconds || 0) %
                          60}
                        s fuera
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                      <span className="text-[11px] font-bold uppercase text-slate-500">
                        Similitud Grupo
                      </span>
                      <p
                        className={`mt-1 text-base font-black ${
                          evaluation.max_peer_similarity_pct >= 80
                            ? 'text-rose-700'
                            : evaluation.max_peer_similarity_pct >= 60
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {evaluation.max_peer_similarity_pct}%
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500">
                        Coherencia:{' '}
                        {evaluation.stylistic_audit?.coherence_score ?? 85}/100
                      </p>
                    </div>
                  </div>

                  {/* Barra Visual de Proporción Tecleado Manual vs Pegado Fraccionado */}
                  <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-emerald-800">
                        Construcción Manual ({submission.telemetry?.typed_ratio ?? 100}%)
                      </span>
                      <span className="text-amber-800">
                        Pegado Acumulado (
                        {100 - (submission.telemetry?.typed_ratio ?? 100)}% •{' '}
                        {submission.telemetry?.paste_events_count || 0} eventos)
                      </span>
                    </div>
                    <div className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-amber-200">
                      <div
                        className="h-full bg-emerald-600 transition-all"
                        style={{
                          width: `${submission.telemetry?.typed_ratio ?? 100}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Línea de Tiempo de Construcción Cognitiva (Snapshots: Inicio -> Borrador -> Entrega Final) */}
                  {submission.telemetry?.evolution_snapshots &&
                    submission.telemetry.evolution_snapshots.length > 0 && (
                      <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5">
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-indigo-900">
                          Línea de Tiempo de Evolución del Texto (
                          {submission.telemetry.evolution_snapshots.length} Hitos Registrados)
                        </span>
                        <div className="mt-2.5 max-h-48 space-y-2 overflow-y-auto pr-1">
                          {submission.telemetry.evolution_snapshots.map(
                            (snap, sIdx) => (
                              <div
                                key={sIdx}
                                className="rounded-lg border border-indigo-200/70 bg-white p-2.5 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 font-bold text-indigo-950">
                                    <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-extrabold text-indigo-800">
                                      #{sIdx + 1} {snap.stage_label}
                                    </span>
                                    <span>
                                      {new Date(snap.timestamp).toLocaleTimeString()}
                                    </span>
                                  </span>
                                  <span className="text-[11px] font-semibold text-slate-600">
                                    {snap.char_count} chars • {Math.floor(snap.active_seconds / 60)}m{' '}
                                    {snap.active_seconds % 60}s activos •{' '}
                                    {snap.typed_ratio}% manual
                                  </span>
                                </div>
                                <p className="mt-1 truncate font-mono text-[11px] text-slate-600">
                                  &ldquo;{snap.excerpt}&rdquo;
                                </p>
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    )}

                  {/* Detalle de Bloques Masivos Pegados */}
                  {submission.telemetry?.massive_paste_alerts?.length > 0 && (
                    <div className="mt-3 space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                      <span className="text-[11px] font-bold uppercase text-amber-900">
                        Fragmentos de Pegado Masivo Registrados:
                      </span>
                      {submission.telemetry.massive_paste_alerts.map(
                        (alert, i) => (
                          <p
                            key={i}
                            className="font-mono text-[11px] text-amber-950"
                          >
                            • [{alert.char_count} chars]: &ldquo;
                            {alert.snippet_preview}...&rdquo;
                          </p>
                        )
                      )}
                    </div>
                  )}

                  {/* Alerta de Similitud entre Compañeros (Paso A) */}
                  <div className="mt-4 rounded-xl border border-slate-200 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <Users className="h-4 w-4 text-indigo-600" />
                        Similitud Interna con Compañeros (Embeddings Vectoriales)
                      </span>
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-xs font-extrabold ${
                          evaluation.max_peer_similarity_pct >= 80
                            ? 'bg-rose-100 text-rose-800'
                            : evaluation.max_peer_similarity_pct >= 60
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        Máx: {evaluation.max_peer_similarity_pct}%
                      </span>
                    </div>

                    {peerMatches.length > 0 ? (
                      <div className="mt-2 space-y-1.5">
                        {peerMatches.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs"
                          >
                            <span className="font-semibold text-slate-800">
                              Compañero: {m.peer_name}
                            </span>
                            <span
                              className={`font-bold ${
                                m.flagged_for_collusion
                                  ? 'text-rose-700'
                                  : 'text-slate-600'
                              }`}
                            >
                              {m.similarity_percentage}% de similitud
                              {m.flagged_for_collusion
                                ? ' (¡Alerta Colusión!)'
                                : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1.5 text-xs text-slate-500">
                        No se detectaron entregas de compañeros con similitud riesgosa.
                      </p>
                    )}
                  </div>
                </div>

                {/* 2. SECCIÓN II: EVALUACIÓN ANALÍTICA POR CRITERIO DE RÚBRICA */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="border-b border-slate-200 pb-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#1B396A]">
                      SECCIÓN II • EVALUACIÓN ANALÍTICA POR COMPETENCIAS
                    </span>
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Desglose de Rúbrica Ponderada (Editable por el Docente Titular)
                    </h2>
                    <p className="text-xs text-[#475569]">
                      Ajusta cualquier calificación o dictamen parcial; la nota ponderada se recalcula automáticamente.
                    </p>
                  </div>

                  <div className="mt-4 space-y-4">
                    {criteriaList.map((crit, idx) => (
                      <div
                        key={crit.criterion_id || idx}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#0F172A]">
                              {crit.criterion_title}
                            </span>
                            <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-bold text-[#0F294A]">
                              Ponderación: {crit.weight_percentage}%
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-xs text-[#475569]">
                              Pre-evaluación: {crit.score_0_to_100}/100
                            </span>
                            <label className="text-xs font-bold text-[#0F172A]">
                              Nota Docente:
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={crit.teacher_score ?? crit.score_0_to_100}
                              onChange={(e) =>
                                handleCriterionScoreChange(
                                  idx,
                                  Number(e.target.value)
                                )
                              }
                              className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-center text-sm font-extrabold text-[#0F294A] focus:border-[#0F294A] focus:outline-none"
                            />
                          </div>
                        </div>

                        {crit.evidence_quote && (
                          <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-[#475569]">
                            <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-[#1B396A]" />
                            <div>
                              <strong className="text-[#0F172A]">
                                Cita Textual de Evidencia en la Entrega:
                              </strong>{' '}
                              &ldquo;{crit.evidence_quote}&rdquo;
                            </div>
                          </div>
                        )}

                        <div className="mt-3">
                          <label className="block text-[11px] font-bold uppercase text-[#475569]">
                            Dictamen y Observaciones del Criterio
                          </label>
                          <textarea
                            rows={2}
                            value={
                              crit.teacher_comment ?? crit.detailed_feedback
                            }
                            onChange={(e) =>
                              handleCriterionCommentChange(idx, e.target.value)
                            }
                            className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-[#0F172A] focus:border-[#0F294A] focus:outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. SECCIÓN III: PROTOCOLO DE DEFENSA ORAL EN AULA (3 PREGUNTAS) */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F294A] text-white">
                        <HelpCircle className="h-5 w-5" />
                      </div>
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1B396A]">
                          SECCIÓN III • VERIFICACIÓN PRESENCIAL DE AUTORÍA
                        </span>
                        <h2 className="text-sm font-bold text-[#0F172A]">
                          Cuestionario de Defensa Oral (3 Reactivos sobre la Entrega)
                        </h2>
                      </div>
                    </div>

                    {/* Contador vivo de preguntas aprobadas */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                          defendedCount === 3
                            ? 'border-emerald-200 bg-emerald-50 text-[#065F46]'
                            : defendedCount >= 1
                            ? 'border-amber-200 bg-amber-50 text-[#92400E]'
                            : 'border-slate-200 bg-slate-50 text-[#475569]'
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Reactivos Acreditados: {defendedCount} /{' '}
                        {oralQuestions.length || 3}
                      </span>

                      <button
                        type="button"
                        onClick={handleApplyOralDefenseAdjustment}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#1B396A]"
                      >
                        <Scale className="h-3.5 w-3.5" />
                        Aplicar resolución de defensa oral
                      </button>
                    </div>
                  </div>

                  {oralAdjustmentPoints !== 0 && (
                    <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#0F294A]">
                      <span>
                        Ajuste aplicado por Defensa Oral ({defendedCount}/
                        {oralQuestions.length || 3} reactivos acreditados):{' '}
                        {oralAdjustmentPoints > 0
                          ? `+${oralAdjustmentPoints} puntos`
                          : `${oralAdjustmentPoints} puntos`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setOralAdjustmentPoints(0)}
                        className="text-[11px] font-semibold text-[#1B396A] underline hover:text-[#0F294A]"
                      >
                        Restablecer ajuste (0 pts)
                      </button>
                    </div>
                  )}

                  <div className="mt-4 space-y-3.5">
                    {oralQuestions.map((q, idx) => {
                      const isDefended = Boolean(
                        q.defended ?? q.defended_successfully
                      );

                      return (
                        <div
                          key={q.question_number || idx}
                          className={`rounded-xl border p-4 transition sm:p-5 ${
                            isDefended
                              ? 'border-emerald-300 bg-emerald-50/40'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                            <div className="flex items-start gap-3">
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded font-mono text-xs font-bold text-white ${
                                  isDefended ? 'bg-[#065F46]' : 'bg-[#0F294A]'
                                }`}
                              >
                                0{q.question_number}
                              </span>
                              <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                                  Reactivo de Verificación Oral #{q.question_number}
                                </span>
                                <p className="mt-0.5 text-xs font-bold text-[#0F172A] sm:text-sm">
                                  {q.question}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={savingDefenseIdx === idx}
                              onClick={() => handleToggleOralDefense(idx)}
                              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                                isDefended
                                  ? 'bg-[#065F46] text-white'
                                  : 'border border-slate-300 bg-white text-[#0F172A] hover:border-[#0F294A]'
                              }`}
                            >
                              {savingDefenseIdx === idx ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-4 w-4" />
                              )}
                              {isDefended
                                ? 'Reactivo Acreditado'
                                : 'Acreditar en Aula'}
                            </button>
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                              <span className="block text-[10px] font-bold uppercase text-[#475569]">
                                Evidencia Citada de la Entrega:
                              </span>
                              <p className="mt-1 font-mono text-[11px] text-[#0F172A]">
                                &ldquo;{q.reference_excerpt}&rdquo;
                              </p>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                              <span className="block text-[10px] font-bold uppercase text-[#1B396A]">
                                Criterio de Dominio Esperado:
                              </span>
                              <p className="mt-1 text-[#475569]">
                                {q.expected_mastery_answer}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Comentario General, Exportación de Acta PDF y Publicación Final */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Comentario General del Docente
                  </label>
                  <textarea
                    rows={3}
                    value={generalFeedback}
                    onChange={(e) => setGeneralFeedback(e.target.value)}
                    placeholder="Escribe una conclusión formativa general para el estudiante..."
                    className="mt-2 w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none sm:text-sm"
                  />

                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-xs text-slate-600">
                      Estado actual:{' '}
                      <span
                        className={`font-bold ${
                          isPublished ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isPublished
                          ? 'Publicado y visible para el alumno'
                          : 'Oculto al alumno (En revisión docente)'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isGrantingSecondChance}
                        onClick={handleGrantSecondOpportunity}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold shadow-sm transition sm:text-sm ${
                          allowResubmission
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : calculatedFinalScore < 70
                            ? 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {isGrantingSecondChance ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <RefreshCw className="h-4 w-4" />
                        )}
                        {allowResubmission
                          ? '2da Oportunidad Activa (Revocar)'
                          : 'Autorizar Segunda Oportunidad (Re-entrega)'}
                      </button>

                      <button
                        type="button"
                        onClick={handleExportPdfReport}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm hover:bg-slate-50 sm:text-sm"
                      >
                        <Printer className="h-4 w-4 text-indigo-600" />
                        Exportar Acta de Revisión
                      </button>

                      <button
                        type="button"
                        disabled={isPublishing}
                        onClick={handlePublishFinalGrade}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 sm:text-sm"
                      >
                        {isPublishing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                        Publicar Calificación Final ({calculatedFinalScore}/100)
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ====================================================================
          ACTA OFICIAL DE EVALUACIÓN PARA IMPRESIÓN / PDF (@media print)
      ==================================================================== */}
      <div className="hidden rounded-none bg-white p-6 text-slate-900 print:block">
        <div className="border-b-2 border-slate-900 pb-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-700">
                Class IA • Sistema Universitario de Evaluación y Trazabilidad Cognitiva
              </p>
              <h1 className="mt-1 text-xl font-extrabold text-slate-900">
                ACTA OFICIAL DE REVISIÓN Y DEFENSA DE AUTORÍA
              </h1>
              <p className="mt-0.5 text-xs text-slate-600">
                Materia: <strong>{courseTitle}</strong> • Asignación:{' '}
                <strong>{assignmentTitle}</strong>
              </p>
            </div>
            <div className="border border-slate-900 px-4 py-2 text-right">
              <span className="block text-[10px] font-bold uppercase">
                Calificación Final
              </span>
              <span className="text-2xl font-extrabold">
                {calculatedFinalScore} / 100
              </span>
            </div>
          </div>
        </div>

        {/* Datos del Alumno y Resumen de Telemetría */}
        <div className="mt-4 grid grid-cols-2 gap-4 border-b border-slate-300 pb-4 text-xs">
          <div>
            <p>
              <strong>Alumno:</strong> {submission.student_name}
            </p>
            <p>
              <strong>Correo Institucional:</strong> {submission.student_email}
            </p>
            <p>
              <strong>Fecha de Entrega:</strong>{' '}
              {submission.submitted_at
                ? new Date(submission.submitted_at).toLocaleString()
                : 'Sin fecha'}
            </p>
            <p>
              <strong>Folio de Entrega:</strong> {submission.id}
            </p>
          </div>
          <div>
            <p>
              <strong>Tiempo Activo en Editor:</strong> {activeMinutes}m{' '}
              {activeRemSeconds}s ({submission.telemetry?.keystroke_count || 0}{' '}
              pulsaciones)
            </p>
            <p>
              <strong>Eventos de Pegado:</strong>{' '}
              {submission.telemetry?.paste_events_count || 0} totales (
              {submission.telemetry?.massive_paste_alerts?.length || 0} bloques
              &gt;250 chars)
            </p>
            <p>
              <strong>Similitud Semántica Máxima (pgvector):</strong>{' '}
              {evaluation?.max_peer_similarity_pct ?? 0}%
            </p>
            <p>
              <strong>Nivel de Riesgo / Condición:</strong>{' '}
              <span className="uppercase font-bold">
                {evaluation?.integrity_risk || 'N/A'}
              </span>{' '}
              {requiresOralDefense ? '(Condicionada a Defensa Oral)' : ''}
            </p>
          </div>
        </div>

        {/* Desglose por Criterio de Rúbrica */}
        <div className="mt-4">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
            1. Desglose de Evaluación por Criterio de Rúbrica
          </h2>
          <table className="mt-2 w-full border-collapse border border-slate-300 text-left text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2.5 py-1.5">
                  Criterio
                </th>
                <th className="border border-slate-300 px-2.5 py-1.5">Peso</th>
                <th className="border border-slate-300 px-2.5 py-1.5">
                  Nota IA
                </th>
                <th className="border border-slate-300 px-2.5 py-1.5">
                  Nota Docente
                </th>
                <th className="border border-slate-300 px-2.5 py-1.5">
                  Observaciones y Evidencia
                </th>
              </tr>
            </thead>
            <tbody>
              {criteriaList.map((c, i) => (
                <tr key={i}>
                  <td className="border border-slate-300 px-2.5 py-1.5 font-bold">
                    {c.criterion_title}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5">
                    {c.weight_percentage}%
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5">
                    {c.score_0_to_100}/100
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 font-bold">
                    {c.teacher_score ?? c.score_0_to_100}/100
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5">
                    {c.teacher_comment || c.detailed_feedback}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Registro de Preguntas de Defensa Oral */}
        <div className="mt-4">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
            2. Verificación de Autoría mediante Defensa Oral ({defendedCount} /{' '}
            {oralQuestions.length || 3} Aprobadas)
          </h2>
          <div className="mt-2 space-y-2 text-xs">
            {oralQuestions.map((q, idx) => {
              const isDef = Boolean(q.defended ?? q.defended_successfully);
              return (
                <div
                  key={idx}
                  className="rounded border border-slate-300 p-2.5"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      Pregunta #{q.question_number}: {q.question}
                    </span>
                    <span>
                      Estado: {isDef ? 'APROBADA EN AULA' : 'NO ACREDITADA / PENDIENTE'}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-700">
                    Referencia en entrega: &ldquo;{q.reference_excerpt}&rdquo;
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Dictamen General y Firmas */}
        <div className="mt-4 border-t border-slate-300 pt-3 text-xs">
          <p>
            <strong>Dictamen y Retroalimentación General del Docente:</strong>
          </p>
          <p className="mt-1 whitespace-pre-line">{generalFeedback}</p>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-12 pt-6 text-center text-xs">
          <div className="border-t border-slate-500 pt-2">
            Firma del Docente Evaluador
          </div>
          <div className="border-t border-slate-500 pt-2">
            Firma de Conformidad del Estudiante ({submission.student_name})
          </div>
        </div>
      </div>
    </div>
  );
}
