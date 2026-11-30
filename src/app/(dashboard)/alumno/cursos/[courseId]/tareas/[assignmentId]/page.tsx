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
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { StrictDeadlineBanner } from '@/components/alumno/StrictDeadlineBanner';
import {
  TelemetryEditor,
  CognitiveTelemetryData,
} from '@/components/alumno/TelemetryEditor';
import type { SubmissionFileAttachment } from '@/lib/files/extractText';

interface AssignmentDetail {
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
    defended_successfully?: boolean;
  }>;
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
      setAssignment(aData as unknown as AssignmentDetail);
      setIsDeadlineExpired(new Date() > new Date(aData.due_at));
    }

    if (user) {
      const { data: subData } = await supabase
        .from('submissions')
        .select(
          `
          id,
          status,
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

  return (
    <div className="space-y-6">
      {courseId && (
        <Link
          href={`/alumno/cursos/${courseId}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a las Unidades de la Materia
        </Link>
      )}

      {/* Temporizador Estricto con Bloqueo Automático */}
      <StrictDeadlineBanner
        dueAt={assignment.due_at}
        onDeadlineStatusChange={setIsDeadlineExpired}
      />

      {/* Tarjeta de Calificación Final, Retroalimentación y Preguntas de Defensa Oral (cuando el docente aprueba) */}
      {publishedEval && (
        <div className="space-y-5 rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <Award className="h-7 w-7 text-emerald-600" />
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Evaluación Oficial Aprobada por tu Docente
                </span>
                <h2 className="text-lg font-bold text-slate-900">
                  Calificación, Retroalimentación y Guía de Defensa Oral
                </h2>
              </div>
            </div>

            <div className="rounded-xl bg-emerald-600 px-4 py-2 text-center text-white shadow-sm">
              <span className="block text-[10px] font-bold uppercase">
                Calificación Final
              </span>
              <span className="text-xl font-extrabold">
                {publishedEval.final_score} / 100
              </span>
            </div>
          </div>

          {publishedEval.teacher_general_feedback && (
            <p className="rounded-xl bg-white p-3.5 text-xs text-slate-700 sm:text-sm">
              <strong>Comentario General del Docente:</strong>{' '}
              {publishedEval.teacher_general_feedback}
            </p>
          )}

          {/* Desglose Criterio por Criterio */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {publishedEval.criterion_evaluations?.map((c, idx) => (
              <div
                key={c.criterion_id || idx}
                className="rounded-xl border border-emerald-200 bg-white p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    {c.criterion_title} ({c.weight_percentage}%)
                  </span>
                  <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                    {c.teacher_score} / 100
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  {c.teacher_comment}
                </p>
              </div>
            ))}
          </div>

          {/* Preguntas Generadas para Defensa Oral en Clase */}
          {publishedEval.oral_defense_questions &&
            publishedEval.oral_defense_questions.length > 0 && (
              <div className="rounded-xl border border-indigo-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <HelpCircle className="h-5 w-5 text-indigo-600" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Preguntas Personalizadas para tu Defensa Oral
                    </h3>
                    <p className="text-xs text-slate-500">
                      Generadas a partir de tu entrega para sustentar la autoría de tus decisiones técnicas en clase.
                    </p>
                  </div>
                </div>

                <div className="mt-3 space-y-2.5">
                  {publishedEval.oral_defense_questions.map((q, idx) => (
                    <div
                      key={q.question_number || idx}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-indigo-950">
                          Pregunta #{q.question_number}: {q.question}
                        </span>
                        {q.defended_successfully && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Defendida en Clase
                          </span>
                        )}
                      </div>
                      {q.reference_excerpt && (
                        <p className="mt-1 text-[11px] text-slate-600">
                          <strong>Fragmento de tu entrega:</strong> &ldquo;
                          {q.reference_excerpt}&rdquo;
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
        </div>
      )}

      {/* Enunciado de la Tarea y Criterios Visibles de la Rúbrica */}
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

      {/* Área de Entrega: Editor con Telemetría Cognitiva y Carga de Archivos a Supabase Storage */}
      <TelemetryEditor
        assignmentId={assignment.id}
        studentId={studentId}
        isDeadlineExpired={isDeadlineExpired}
        initialSubmission={existingSubmission}
        onSubmissionCompleted={() => loadSubmissionWorkspace()}
      />
    </div>
  );
}
