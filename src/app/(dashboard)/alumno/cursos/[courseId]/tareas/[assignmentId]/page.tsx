'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Video,
  Award,
  CheckCircle2,
  BookOpenCheck,
  HelpCircle,
  Link2,
  Lock,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { StrictDeadlineBanner } from '@/components/alumno/StrictDeadlineBanner';
import {
  TelemetryEditor,
  CognitiveTelemetryData,
} from '@/components/alumno/TelemetryEditor';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import type { SubmissionFileAttachment } from '@/lib/files/extractText';
import type { TeacherResourceItem } from '@/app/(dashboard)/docente/cursos/[courseId]/page';

interface AssignmentDetail {
  id: string;
  title: string;
  description: string;
  due_at: string;
  sync_session_url: string | null;
  strict_deadline?: boolean;
  assignment_status?: 'borrador' | 'publicada' | 'cerrada';
  teacher_resources?: TeacherResourceItem[];
  rubric_criteria: Array<{
    id: string;
    title: string;
    description: string;
    weight_percentage: number;
    cognitive_traceability_hint: string | null;
  }>;
}

interface PublishedEvaluation {
  final_score: number;
  teacher_general_feedback: string | null;
  is_published_to_student: boolean;
  criterion_evaluations: Array<{
    criterion_id: string;
    criterion_title: string;
    weight_percentage: number;
    teacher_score: number;
    teacher_comment: string;
  }>;
  oral_defense_questions?: Array<{
    question_number: number;
    question: string;
    reference_excerpt: string;
    defended?: boolean;
    defended_successfully?: boolean;
  }>;
}

function getCriterionPerformanceStyle(score: number) {
  if (score >= 85) {
    return {
      level: 'Competencia Sobresaliente',
      border: 'border-emerald-300 bg-emerald-50/40',
      badge: 'bg-emerald-600 text-white',
      bar: 'bg-emerald-600',
    };
  }
  if (score >= 70) {
    return {
      level: 'Competencia Alcanzada',
      border: 'border-indigo-300 bg-indigo-50/40',
      badge: 'bg-indigo-600 text-white',
      bar: 'bg-indigo-600',
    };
  }
  if (score >= 50) {
    return {
      level: 'En Desarrollo / Condicionada',
      border: 'border-amber-300 bg-amber-50/50',
      badge: 'bg-amber-600 text-white',
      bar: 'bg-amber-500',
    };
  }
  return {
    level: 'Competencia No Alcanzada (NA)',
    border: 'border-rose-300 bg-rose-50/50',
    badge: 'bg-rose-600 text-white',
    bar: 'bg-rose-600',
  };
}

export default function AlumnoCourseAssignmentPage() {
  const params = useParams<{ courseId: string; assignmentId: string }>();
  const courseId = params?.courseId;
  const assignmentId = params?.assignmentId;
  const supabase = createSupabaseBrowserClient();

  const [studentId, setStudentId] = useState<string>('');
  const [assignment, setAssignment] = useState<AssignmentDetail | null>(null);
  const [existingSubmission, setExistingSubmission] = useState<{
    id: string;
    status: string;
    content_text: string;
    file_attachments: SubmissionFileAttachment[];
    telemetry: CognitiveTelemetryData;
    attempt_number?: number;
    allow_resubmission?: boolean;
    previous_attempts_history?: Array<Record<string, unknown>>;
  } | null>(null);
  const [publishedEval, setPublishedEval] =
    useState<PublishedEvaluation | null>(null);
  const [isDeadlineExpired, setIsDeadlineExpired] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadSubmissionWorkspace = useCallback(async () => {
    if (!assignmentId) return;
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      setStudentId(user.id);
    }

    const { data: aData } = await supabase
      .from('assignments')
      .select(
        `
        *,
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
      const typedAssign = aData as unknown as AssignmentDetail;
      setAssignment(typedAssign);
      const expiredByDate =
        typedAssign.strict_deadline !== false &&
        new Date() > new Date(typedAssign.due_at);
      const closedByTeacher = typedAssign.assignment_status === 'cerrada';
      setIsDeadlineExpired(expiredByDate || closedByTeacher);
    }

    if (user) {
      const { data: subData } = await supabase
        .from('submissions')
        .select(
          `
          id,
          status,
          attempt_number,
          allow_resubmission,
          previous_attempts_history,
          content_text,
          file_attachments,
          telemetry,
          ai_evaluations!submission_id (
            final_score,
            teacher_general_feedback,
            is_published_to_student,
            criterion_evaluations,
            oral_defense_questions
          )
        `
        )
        .eq('assignment_id', assignmentId)
        .eq('student_id', user.id)
        .maybeSingle();

      if (subData) {
        setExistingSubmission({
          id: subData.id,
          status: subData.status,
          attempt_number: subData.attempt_number || 1,
          allow_resubmission: Boolean(subData.allow_resubmission),
          previous_attempts_history: Array.isArray(
            subData.previous_attempts_history
          )
            ? subData.previous_attempts_history
            : [],
          content_text: subData.content_text || '',
          file_attachments: (subData.file_attachments ||
            []) as SubmissionFileAttachment[],
          telemetry: subData.telemetry as CognitiveTelemetryData,
        });

        const evalObj = Array.isArray(subData.ai_evaluations)
          ? subData.ai_evaluations[0]
          : subData.ai_evaluations;

        if (evalObj?.is_published_to_student) {
          setPublishedEval(evalObj as PublishedEvaluation);
        }
      }
    }

    setLoading(false);
  }, [assignmentId, supabase]);

  useEffect(() => {
    loadSubmissionWorkspace();
  }, [loadSubmissionWorkspace]);

  if (loading || !assignment) {
    return (
      <div className="space-y-5">
        <div className="h-20 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-52 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-96 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  const isClosedByTeacher = assignment.assignment_status === 'cerrada';

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Portal Alumno', href: '/alumno' },
          { label: 'Mis Clases', href: '/alumno/cursos' },
          ...(courseId
            ? [{ label: 'Unidades y Boleta', href: `/alumno/cursos/${courseId}` }]
            : []),
          { label: assignment.title },
        ]}
      />

      {courseId && (
        <Link
          href={`/alumno/cursos/${courseId}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a Unidades, Avisos y Boleta de la Asignatura
        </Link>
      )}

      {/* Temporizador Estricto o Aviso de Cierre por el Docente */}
      {isClosedByTeacher ? (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-rose-900">
          <Lock className="h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider">
              Asignación Cerrada Oficialmente por el Docente
            </p>
            <p className="text-xs opacity-80">
              La recepción de entregas para esta práctica ha finalizado.
            </p>
          </div>
        </div>
      ) : (
        <StrictDeadlineBanner
          dueAt={assignment.due_at}
          onDeadlineStatusChange={(expired) =>
            setIsDeadlineExpired(
              assignment.strict_deadline !== false ? expired : false
            )
          }
        />
      )}

      {/* ====================================================================
          TARJETA DE CALIFICACIÓN OFICIAL, RÚBRICA COLOREADA Y 3 PREGUNTAS DE DEFENSA ORAL
      ==================================================================== */}
      {publishedEval && (
        <div className="space-y-5 rounded-2xl border-2 border-indigo-200 bg-white p-5 shadow-md sm:p-6">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <Award className="h-7 w-7" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Dictamen Oficial de Evaluación (TecNM / ITZ)
                </span>
                <h2 className="text-lg font-bold text-slate-900">
                  Rúbrica Evaluada por Competencias y Guía de Defensa Oral
                </h2>
              </div>
            </div>

            <div
              className={`rounded-2xl px-5 py-2.5 text-center text-white shadow-sm ${
                publishedEval.final_score >= 70
                  ? 'bg-emerald-600'
                  : 'bg-rose-600'
              }`}
            >
              <span className="block text-[10px] font-bold uppercase">
                {publishedEval.final_score >= 70
                  ? 'Competencia Acreditada'
                  : 'No Acreditada (NA)'}
              </span>
              <span className="text-2xl font-extrabold">
                {publishedEval.final_score} / 100
              </span>
            </div>
          </div>

          {publishedEval.teacher_general_feedback && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-800 sm:text-sm">
              <strong className="block text-xs font-bold uppercase tracking-wider text-indigo-700">
                Retroalimentación General del Docente:
              </strong>
              <p className="mt-1 whitespace-pre-line">
                {publishedEval.teacher_general_feedback}
              </p>
            </div>
          )}

          {/* Desglose Criterio por Criterio con Colores de Desempeño */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Desempeño Desglosado por Criterio de Rúbrica
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {publishedEval.criterion_evaluations?.map((c, idx) => {
                const perf = getCriterionPerformanceStyle(
                  Number(c.teacher_score || 0)
                );
                return (
                  <div
                    key={c.criterion_id || idx}
                    className={`rounded-xl border p-4 ${perf.border}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-extrabold text-slate-900 sm:text-sm">
                          {c.criterion_title}
                        </span>
                        <span className="ml-1.5 text-xs font-semibold text-slate-500">
                          (Peso: {c.weight_percentage}%)
                        </span>
                        <span className="mt-0.5 block text-[10px] font-bold uppercase text-slate-600">
                          {perf.level}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-extrabold ${perf.badge}`}
                      >
                        {c.teacher_score} / 100
                      </span>
                    </div>

                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                      <div
                        className={`h-full ${perf.bar}`}
                        style={{ width: `${c.teacher_score}%` }}
                      />
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-slate-700">
                      {c.teacher_comment}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bloque Destacado: 3 Preguntas Asignadas de Defensa Oral */}
          {publishedEval.oral_defense_questions &&
            publishedEval.oral_defense_questions.length > 0 && (
              <div className="rounded-2xl border-2 border-indigo-300 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/60 p-5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                    <HelpCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
                      Verificación de Autoría Cognitiva en el Aula
                    </span>
                    <h3 className="text-base font-bold text-slate-900">
                      Tus 3 Preguntas Asignadas para Defensa Oral en Clase
                    </h3>
                    <p className="text-xs text-slate-600">
                      Prepárate para sustentar verbalmente estas 3 decisiones técnicas extraídas directamente de tu entrega:
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  {publishedEval.oral_defense_questions.map((q, idx) => {
                    const isDefended = Boolean(
                      q.defended ?? q.defended_successfully
                    );
                    return (
                      <div
                        key={q.question_number || idx}
                        className="rounded-xl border border-indigo-200 bg-white p-4 shadow-sm"
                      >
                        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                          <span className="text-xs font-extrabold text-indigo-950 sm:text-sm">
                            Pregunta #{q.question_number}: {q.question}
                          </span>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-extrabold ${
                              isDefended
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {isDefended
                              ? 'Acreditada en Defensa Oral'
                              : 'Para Defender en Clase'}
                          </span>
                        </div>
                        {q.reference_excerpt && (
                          <p className="mt-2 rounded-lg bg-slate-50 p-2.5 font-mono text-[11px] text-slate-700">
                            <strong>Fragmento de tu entrega a defender:</strong>{' '}
                            &ldquo;{q.reference_excerpt}&rdquo;
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
        </div>
      )}

      {/* Enunciado de la Tarea, Recursos del Docente y Rúbrica Oficial */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {assignment.title}
            </h1>
            <p className="mt-1.5 whitespace-pre-line text-sm text-slate-600">
              {assignment.description}
            </p>
          </div>

          {assignment.sync_session_url && (
            <a
              href={assignment.sync_session_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <Video className="h-4 w-4" />
              Unirse a Sesión Síncrona
            </a>
          )}
        </div>

        {/* Materiales de Apoyo del Docente */}
        {assignment.teacher_resources &&
          assignment.teacher_resources.length > 0 && (
            <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5">
              <span className="block text-xs font-bold uppercase tracking-wider text-indigo-900">
                Material de Apoyo y Recursos Guía del Docente
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {assignment.teacher_resources.map((res) => (
                  <a
                    key={res.id}
                    href={res.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-bold text-indigo-700 shadow-sm hover:bg-indigo-50"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    {res.title}
                  </a>
                ))}
              </div>
            </div>
          )}

        {/* Tabla de Criterios de la Rúbrica */}
        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <BookOpenCheck className="h-4 w-4 text-indigo-600" />
            <span>Rúbrica Oficial de Evaluación</span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {assignment.rubric_criteria?.map((crit) => (
              <div
                key={crit.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    {crit.title}
                  </span>
                  <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-xs font-extrabold text-indigo-800">
                    {crit.weight_percentage}%
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  {crit.description}
                </p>
                {crit.cognitive_traceability_hint && (
                  <p className="mt-2 flex items-start gap-1 text-[11px] font-medium text-indigo-700">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{crit.cognitive_traceability_hint}</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Área de Entrega: Editor con Telemetría Forense y Carga de Archivos */}
      <TelemetryEditor
        assignmentId={assignment.id}
        studentId={studentId}
        isDeadlineExpired={isDeadlineExpired}
        initialSubmission={existingSubmission}
        previousEvaluationSummary={
          publishedEval
            ? {
                final_score: publishedEval.final_score,
                teacher_general_feedback:
                  publishedEval.teacher_general_feedback,
              }
            : null
        }
        onSubmissionCompleted={() => loadSubmissionWorkspace()}
      />
    </div>
  );
}
