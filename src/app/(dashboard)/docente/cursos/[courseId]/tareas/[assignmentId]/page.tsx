'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  Video,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  BookOpenCheck,
  Users,
  ExternalLink,
  Activity,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import {
  HumanInTheLoopReview,
  EditableCriterionEvaluation,
  OralDefenseQuestionItem,
  PeerSimilarityMatchItem,
} from '@/components/docente/HumanInTheLoopReview';
import type { SubmissionFileAttachment } from '@/lib/files/extractText';
import type { CognitiveTelemetryData } from '@/components/alumno/TelemetryEditor';

interface AssignmentHeader {
  id: string;
  title: string;
  description: string;
  due_at: string;
  sync_session_url: string | null;
  rubric_criteria: Array<{
    id: string;
    title: string;
    description: string;
    weight_percentage: number;
    cognitive_traceability_hint: string | null;
  }>;
}

interface SubmissionFullItem {
  id: string;
  student_id: string;
  status: string;
  content_text: string;
  submitted_at: string | null;
  file_attachments: SubmissionFileAttachment[];
  telemetry: CognitiveTelemetryData;
  student_name: string;
  student_email: string;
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
    };
    ai_suggested_score: number;
    final_score: number | null;
    criterion_evaluations: EditableCriterionEvaluation[];
    oral_defense_questions: OralDefenseQuestionItem[];
    teacher_general_feedback: string | null;
    is_published_to_student: boolean;
  } | null;
}

export default function DocenteAssignmentEvaluationPage() {
  const params = useParams<{ courseId: string; assignmentId: string }>();
  const courseId = params?.courseId;
  const assignmentId = params?.assignmentId;
  const supabase = createSupabaseBrowserClient();

  const [loading, setLoading] = useState(true);
  const [assignment, setAssignment] = useState<AssignmentHeader | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionFullItem[]>([]);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<
    string | null
  >(null);
  const [peerMatches, setPeerMatches] = useState<PeerSimilarityMatchItem[]>([]);

  const loadAssignmentSubmissions = useCallback(async () => {
    if (!assignmentId) return;
    setLoading(true);

    const { data: aData } = await supabase
      .from('assignments')
      .select(
        `
        id,
        title,
        description,
        due_at,
        sync_session_url,
        rubric_criteria (
          id,
          title,
          description,
          weight_percentage,
          cognitive_traceability_hint
        )
      `
      )
      .eq('id', assignmentId)
      .maybeSingle();

    if (aData) {
      setAssignment(aData as unknown as AssignmentHeader);
    }

    const { data: subsData } = await supabase
      .from('submissions')
      .select(
        `
        id,
        student_id,
        status,
        content_text,
        submitted_at,
        file_attachments,
        telemetry,
        profiles:student_id (
          full_name,
          email
        ),
        ai_evaluations!submission_id (
          id,
          max_peer_similarity_pct,
          integrity_risk,
          integrity_justification,
          stylistic_audit,
          ai_suggested_score,
          final_score,
          criterion_evaluations,
          oral_defense_questions,
          teacher_general_feedback,
          is_published_to_student
        )
      `
      )
      .eq('assignment_id', assignmentId)
      .order('submitted_at', { ascending: false });

    if (subsData) {
      const formatted: SubmissionFullItem[] = subsData.map(
        (s: Record<string, unknown>) => {
          const prof = Array.isArray(s.profiles)
            ? s.profiles[0]
            : (s.profiles as { full_name?: string; email?: string } | undefined);

          const evalRow = Array.isArray(s.ai_evaluations)
            ? s.ai_evaluations[0]
            : s.ai_evaluations;

          return {
            id: String(s.id),
            student_id: String(s.student_id),
            status: String(s.status),
            content_text: String(s.content_text || ''),
            submitted_at: (s.submitted_at as string) || null,
            file_attachments: (s.file_attachments ||
              []) as SubmissionFileAttachment[],
            telemetry: (s.telemetry || {
              active_editing_seconds: 0,
              keystroke_count: 0,
              paste_events_count: 0,
              massive_paste_alerts: [],
              focus_loss_count: 0,
              snapshots_count: 0,
            }) as CognitiveTelemetryData,
            student_name: prof?.full_name || 'Estudiante Universitario',
            student_email: prof?.email || '',
            evaluation: (evalRow as SubmissionFullItem['evaluation']) || null,
          };
        }
      );

      setSubmissions(formatted);
      setSelectedSubmissionId((prev) => {
        if (prev && formatted.some((item) => item.id === prev)) return prev;
        return formatted.length > 0 ? formatted[0].id : null;
      });
    }

    setLoading(false);
  }, [assignmentId, supabase]);

  useEffect(() => {
    loadAssignmentSubmissions();
  }, [loadAssignmentSubmissions]);

  // Cargar matriz de similitud para la entrega seleccionada
  const loadPeerMatchesForSelected = useCallback(
    async (subId: string | null) => {
      if (!subId) {
        setPeerMatches([]);
        return;
      }

      const { data: simRows } = await supabase
        .from('submission_similarity_matches')
        .select(
          `
          id,
          similarity_percentage,
          flagged_for_collusion,
          submission_b_id,
          peer_submission:submission_b_id (
            id,
            profiles:student_id (
              full_name
            )
          )
        `
        )
        .eq('submission_a_id', subId)
        .order('similarity_percentage', { ascending: false });

      if (simRows) {
        const formattedMatches: PeerSimilarityMatchItem[] = simRows.map(
          (row: Record<string, unknown>) => {
            const peerSub = row.peer_submission as
              | {
                  profiles?:
                    | { full_name?: string }
                    | Array<{ full_name?: string }>;
                }
              | undefined;
            const peerProf = Array.isArray(peerSub?.profiles)
              ? peerSub?.profiles[0]
              : peerSub?.profiles;

            return {
              id: String(row.id),
              similarity_percentage: Number(row.similarity_percentage),
              flagged_for_collusion: Boolean(row.flagged_for_collusion),
              peer_submission_id: String(row.submission_b_id),
              peer_name: peerProf?.full_name || 'Compañero de Clase',
            };
          }
        );
        setPeerMatches(formattedMatches);
      }
    },
    [supabase]
  );

  useEffect(() => {
    loadPeerMatchesForSelected(selectedSubmissionId);
  }, [selectedSubmissionId, loadPeerMatchesForSelected]);

  const selectedSubmission = submissions.find(
    (s) => s.id === selectedSubmissionId
  );

  const getSubmissionStateBadge = (sub: SubmissionFullItem) => {
    if (sub.evaluation?.is_published_to_student) {
      return {
        label: 'Aprobada',
        className: 'bg-emerald-100 text-emerald-800',
      };
    }
    if (sub.evaluation) {
      return {
        label: 'Evaluada por IA',
        className: 'bg-indigo-100 text-indigo-800',
      };
    }
    return {
      label: 'Pendiente',
      className: 'bg-amber-100 text-amber-800',
    };
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-32 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-56 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-96 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Portal Docente', href: '/docente' },
          { label: 'Mis Asignaturas', href: '/docente/cursos' },
          {
            label: 'Unidades y Sábana',
            href: `/docente/cursos/${courseId}`,
          },
          { label: assignment?.title || 'Evaluación de Tarea' },
        ]}
      />

      {/* Navegación Superior */}
      <Link
        href={`/docente/cursos/${courseId}`}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a Unidades de la Materia
      </Link>

      {/* Cabecera de la Tarea y Rúbrica */}
      {assignment && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Gestión de Entregas y Evaluación Human-in-the-Loop
              </span>
              <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
                {assignment.title}
              </h1>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                {assignment.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
                <Clock className="h-3.5 w-3.5 text-slate-500" />
                Cierre: {new Date(assignment.due_at).toLocaleString()}
              </span>
              {assignment.sync_session_url && (
                <a
                  href={assignment.sync_session_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                >
                  <Video className="h-3.5 w-3.5" />
                  Sesión Síncrona
                </a>
              )}
            </div>
          </div>

          {/* Criterios de la Rúbrica */}
          <div className="mt-4 border-t border-slate-100 pt-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <BookOpenCheck className="h-4 w-4 text-indigo-600" />
              Criterios de Rúbrica Activos
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {assignment.rubric_criteria?.map((rc) => (
                <div
                  key={rc.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                >
                  <span className="font-bold text-slate-900">{rc.title}</span>{' '}
                  <span className="font-extrabold text-indigo-700">
                    ({rc.weight_percentage}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tabla de Entregas de Alumnos */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Tabla de Entregas de Alumnos ({submissions.length})
              </h2>
              <p className="text-xs text-slate-500">
                Selecciona un alumno en la tabla para inspeccionar su trabajo, similitud vectorial y aprobar su calificación abajo.
              </p>
            </div>
          </div>
        </div>

        {submissions.length === 0 ? (
          <div className="py-12 text-center">
            <AlertCircle className="mx-auto h-9 w-9 text-slate-400" />
            <p className="mt-2 text-sm font-bold text-slate-800">
              Aún no se han recibido entregas para esta tarea
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Cuando los alumnos envíen su trabajo desde su portal, aparecerán automáticamente en esta tabla.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-3.5 py-2.5">Alumno</th>
                  <th className="px-3.5 py-2.5">Estado</th>
                  <th className="px-3.5 py-2.5">Telemetría</th>
                  <th className="px-3.5 py-2.5">Similitud / Huella IA</th>
                  <th className="px-3.5 py-2.5">Nota IA / Final</th>
                  <th className="px-3.5 py-2.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {submissions.map((sub) => {
                  const badge = getSubmissionStateBadge(sub);
                  const isSelected = sub.id === selectedSubmissionId;
                  const activeMins = Math.floor(
                    (sub.telemetry?.active_editing_seconds || 0) / 60
                  );

                  return (
                    <tr
                      key={sub.id}
                      onClick={() => setSelectedSubmissionId(sub.id)}
                      className={`cursor-pointer transition ${
                        isSelected
                          ? 'bg-indigo-50/70'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-3.5 py-3">
                        <p className="font-bold text-slate-900">
                          {sub.student_name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {sub.submitted_at
                            ? new Date(sub.submitted_at).toLocaleString()
                            : 'En borrador'}
                        </p>
                      </td>

                      <td className="px-3.5 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
                        >
                          {badge.label === 'Aprobada' && (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          {badge.label}
                        </span>
                      </td>

                      <td className="px-3.5 py-3">
                        <span className="inline-flex items-center gap-1 text-slate-700">
                          <Activity className="h-3.5 w-3.5 text-indigo-600" />
                          {activeMins}m •{' '}
                          {sub.telemetry?.massive_paste_alerts?.length || 0}{' '}
                          pegados
                        </span>
                      </td>

                      <td className="px-3.5 py-3">
                        {sub.evaluation ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                                sub.evaluation.integrity_risk === 'bajo'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : sub.evaluation.integrity_risk === 'medio'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              Riesgo: {sub.evaluation.integrity_risk}
                            </span>
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                              Similitud: {sub.evaluation.max_peer_similarity_pct}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">Sin evaluar</span>
                        )}
                      </td>

                      <td className="px-3.5 py-3 font-bold text-slate-900">
                        {sub.evaluation ? (
                          <span>
                            {sub.evaluation.is_published_to_student
                              ? `${sub.evaluation.final_score}/100 (Aprobada)`
                              : `IA: ${sub.evaluation.ai_suggested_score}/100`}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>

                      <td className="px-3.5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedSubmissionId(sub.id);
                            }}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                              isSelected
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-900 text-white hover:bg-indigo-600'
                            }`}
                          >
                            <Sparkles className="h-3 w-3" />
                            {isSelected ? 'Inspeccionando' : 'Evaluar Aquí'}
                          </button>

                          <Link
                            href={`/docente/cursos/${courseId}/tareas/${assignmentId}/revision/${sub.id}`}
                            onClick={(e) => e.stopPropagation()}
                            title="Abrir en vista de pantalla completa"
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Evaluador Human-in-the-Loop Integrado para la Entrega Seleccionada */}
      {selectedSubmission && (
        <div className="pt-2">
          <HumanInTheLoopReview
            key={selectedSubmission.id}
            assignmentTitle={assignment?.title || 'Asignación Universitaria'}
            submission={selectedSubmission}
            evaluation={selectedSubmission.evaluation}
            peerMatches={peerMatches}
            onRefreshEvaluation={async () => {
              await loadAssignmentSubmissions();
              await loadPeerMatchesForSelected(selectedSubmission.id);
            }}
          />
        </div>
      )}
    </div>
  );
}
