'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Clock,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Award,
  Play,
  Send,
  Loader2,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { QuizQuestionItem } from '@/components/docente/CourseQuizzesManager';

interface StudentQuizRow {
  id: string;
  unit_id: string;
  title: string;
  description: string | null;
  time_limit_minutes: number;
  questions: QuizQuestionItem[];
  quiz_attempts?: Array<{
    id: string;
    score: number;
    answers: number[];
    completed_at: string;
  }>;
}

interface StudentQuizzesPanelProps {
  courseId: string;
  units: Array<{ id: string; unit_number: number; title: string }>;
}

export function StudentQuizzesPanel({
  courseId,
  units,
}: StudentQuizzesPanelProps) {
  const supabase = createSupabaseBrowserClient();

  const [quizzes, setQuizzes] = useState<StudentQuizRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>(
    {}
  );
  const [submitting, setSubmitting] = useState(false);

  const loadStudentQuizzes = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('course_quizzes')
      .select(
        `
        *,
        quiz_attempts (
          id,
          score,
          answers,
          completed_at
        )
      `
      )
      .eq('course_id', courseId)
      .eq('is_published', true)
      .order('created_at', { ascending: false });

    if (data) {
      setQuizzes(data as unknown as StudentQuizRow[]);
    }
    setLoading(false);
  }, [courseId, supabase]);

  useEffect(() => {
    loadStudentQuizzes();
  }, [loadStudentQuizzes]);

  const handleStartQuiz = (quizId: string) => {
    setActiveQuizId(quizId);
    setSelectedAnswers({});
  };

  const handleSubmitQuiz = async (quiz: StudentQuizRow) => {
    setSubmitting(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const totalQ = quiz.questions.length || 1;
      let correctCount = 0;
      const answerArray: number[] = [];

      quiz.questions.forEach((q, idx) => {
        const chosen = selectedAnswers[idx] ?? -1;
        answerArray.push(chosen);
        if (chosen === q.correct_option_index) {
          correctCount += 1;
        }
      });

      const calculatedScore = Number(((correctCount / totalQ) * 100).toFixed(2));

      await supabase.from('quiz_attempts').upsert(
        {
          quiz_id: quiz.id,
          student_id: user.id,
          answers: answerArray,
          score: calculatedScore,
          completed_at: new Date().toISOString(),
        },
        { onConflict: 'quiz_id,student_id' }
      );

      setActiveQuizId(null);
      await loadStudentQuizzes();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="h-44 animate-pulse rounded-2xl bg-slate-200/70" />;
  }

  if (quizzes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <HelpCircle className="mx-auto h-9 w-9 text-slate-400" />
        <p className="mt-2 text-sm font-bold text-slate-700">
          No hay evaluaciones diagnósticas activas en esta asignatura
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {quizzes.map((quiz) => {
        const unitObj = units.find((u) => u.id === quiz.unit_id);
        const myAttempt = quiz.quiz_attempts?.[0];
        const isRunning = activeQuizId === quiz.id;

        return (
          <div
            key={quiz.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                    Unidad {unitObj?.unit_number || 1}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    <Clock className="h-3.5 w-3.5" /> {quiz.time_limit_minutes} min
                  </span>
                  {myAttempt && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-extrabold ${
                        myAttempt.score >= 70
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      <Award className="h-3.5 w-3.5" />
                      Calificación: {myAttempt.score} / 100
                    </span>
                  )}
                </div>
                <h3 className="mt-2 text-base font-bold text-slate-900">
                  {quiz.title}
                </h3>
                {quiz.description && (
                  <p className="mt-0.5 text-xs text-slate-600">
                    {quiz.description}
                  </p>
                )}
              </div>

              {!myAttempt && !isRunning && (
                <button
                  type="button"
                  onClick={() => handleStartQuiz(quiz.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700"
                >
                  <Play className="h-3.5 w-3.5" />
                  Iniciar Evaluación Diagnóstica
                </button>
              )}
            </div>

            {/* Vista Interactiva para Resolver el Quiz */}
            {isRunning && (
              <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
                {quiz.questions.map((q, qIdx) => (
                  <div
                    key={q.id || qIdx}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <p className="text-xs font-bold text-slate-900 sm:text-sm">
                      {qIdx + 1}. {q.question}
                    </p>
                    {q.code_snippet && (
                      <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">
                        <code>{q.code_snippet}</code>
                      </pre>
                    )}
                    <div className="mt-3 space-y-2">
                      {q.options.map((opt, optIdx) => (
                        <label
                          key={optIdx}
                          className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-xs transition ${
                            selectedAnswers[qIdx] === optIdx
                              ? 'border-indigo-600 bg-indigo-50 font-bold text-indigo-950'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${quiz.id}-${qIdx}`}
                            checked={selectedAnswers[qIdx] === optIdx}
                            onChange={() =>
                              setSelectedAnswers((prev) => ({
                                ...prev,
                                [qIdx]: optIdx,
                              }))
                            }
                            className="h-4 w-4 text-indigo-600"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveQuizId(null)}
                    className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSubmitQuiz(quiz)}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Enviar Respuestas y Calificar
                  </button>
                </div>
              </div>
            )}

            {/* Retroalimentación Inmediata tras Completar el Quiz */}
            {myAttempt && (
              <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Retroalimentación Formativa de tus Respuestas
                </p>
                {quiz.questions.map((q, qIdx) => {
                  const chosen = myAttempt.answers?.[qIdx] ?? -1;
                  const isCorrect = chosen === q.correct_option_index;
                  return (
                    <div
                      key={q.id || qIdx}
                      className={`rounded-xl border p-3 text-xs ${
                        isCorrect
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-rose-200 bg-rose-50/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-slate-900">
                          {qIdx + 1}. {q.question}
                        </span>
                        {isCorrect ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                        )}
                      </div>
                      <p className="mt-1 text-slate-700">
                        <strong>Respuesta correcta:</strong>{' '}
                        {q.options[q.correct_option_index]}
                      </p>
                      {q.explanation && (
                        <p className="mt-1 text-[11px] text-slate-600">
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
