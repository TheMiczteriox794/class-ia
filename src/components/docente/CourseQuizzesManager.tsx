'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  HelpCircle,
  Users,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { FramingUnitItem } from './CourseSyllabusFraming';

export interface QuizQuestionItem {
  id: string;
  question: string;
  code_snippet?: string;
  options: [string, string, string, string] | string[];
  correct_option_index: number;
  explanation: string;
}

interface CourseQuizRow {
  id: string;
  course_id: string;
  unit_id: string;
  title: string;
  description: string | null;
  time_limit_minutes: number;
  questions: QuizQuestionItem[];
  is_published: boolean;
  created_at: string;
  quiz_attempts?: Array<{
    id: string;
    student_id: string;
    score: number;
    completed_at: string;
    profiles?: {
      full_name: string;
      student_id?: string | null;
    };
  }>;
}

interface CourseQuizzesManagerProps {
  courseId: string;
  courseTitle: string;
  units: FramingUnitItem[];
}

export function CourseQuizzesManager({
  courseId,
  courseTitle,
  units,
}: CourseQuizzesManagerProps) {
  const supabase = createSupabaseBrowserClient();

  const [quizzes, setQuizzes] = useState<CourseQuizRow[]>([]);
  const [selectedUnitNumber, setSelectedUnitNumber] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [savingQuiz, setSavingQuiz] = useState(false);

  const [showBuilder, setShowBuilder] = useState(false);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizDescription, setQuizDescription] = useState('');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(15);
  const [questions, setQuestions] = useState<QuizQuestionItem[]>([]);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadQuizzes = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('course_quizzes')
      .select(
        `
        *,
        quiz_attempts (
          id,
          student_id,
          score,
          completed_at,
          profiles:student_id (
            full_name,
            student_id
          )
        )
      `
      )
      .eq('course_id', courseId)
      .order('created_at', { ascending: false });

    if (data) {
      setQuizzes(data as unknown as CourseQuizRow[]);
    }
    setLoading(false);
  }, [courseId, supabase]);

  useEffect(() => {
    loadQuizzes();
  }, [loadQuizzes]);

  const activeUnit = units.find((u) => u.unit_number === selectedUnitNumber);
  const unitQuizzes = quizzes.filter((q) => q.unit_id === activeUnit?.id);

  // Generar Quiz Diagnóstico automáticamente con Gemini 3.8 Flash a partir del temario de la unidad
  const handleGenerateWithAI = async () => {
    setGeneratingAi(true);
    setFeedback(null);

    try {
      const unitNumberToUse = activeUnit?.unit_number || selectedUnitNumber;
      const unitTitleToUse =
        activeUnit?.title || `Unidad ${unitNumberToUse} - ${courseTitle}`;

      const res = await fetch('/api/ai/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId,
          courseTitle: courseTitle || 'Asignatura Universitaria',
          unitNumber: unitNumberToUse,
          unitTitle: unitTitleToUse,
          specificCompetency: activeUnit?.specific_competency || '',
          syllabusTopics: activeUnit?.syllabus_topics || '',
          questionCount: 5,
        }),
      });

      const text = await res.text();
      let result: {
        success?: boolean;
        error?: string;
        modelUsed?: string;
        data?: {
          quiz_title: string;
          quiz_description: string;
          questions: QuizQuestionItem[];
        };
      } | null = null;

      try {
        result = text ? JSON.parse(text) : null;
      } catch {
        throw new Error(
          !res.ok
            ? `El servidor devolvió un error (${res.status}): ${text.slice(0, 140) || 'Tiempo de espera agotado o respuesta inválida'}. Por favor intenta nuevamente.`
            : 'La respuesta del servidor no contiene un formato JSON válido.'
        );
      }

      if (!res.ok || !result?.success || !result?.data) {
        throw new Error(
          result?.error ||
            `No se pudo generar el quiz con Gemini (código ${res.status}).`
        );
      }

      setQuizTitle(result.data.quiz_title);
      setQuizDescription(result.data.quiz_description);
      setQuestions(result.data.questions);
      setShowBuilder(true);
      setFeedback({
        type: 'success',
        text: `Quiz diagnóstico generado con ${result.modelUsed || 'Gemini'}. Puedes revisar o ajustar cualquier pregunta antes de publicarlo.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Error al generar quiz.',
      });
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleAddManualQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      {
        id: `q-${Date.now()}`,
        question: '',
        code_snippet: '',
        options: ['Opción A', 'Opción B', 'Opción C', 'Opción D'],
        correct_option_index: 0,
        explanation: '',
      },
    ]);
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;
    if (!quizTitle.trim() || questions.length === 0) {
      setFeedback({
        type: 'error',
        text: 'El quiz debe tener un título y al menos una pregunta.',
      });
      return;
    }

    setSavingQuiz(true);
    setFeedback(null);

    try {
      const { error } = await supabase.from('course_quizzes').insert({
        course_id: courseId,
        unit_id: activeUnit.id,
        title: quizTitle.trim(),
        description: quizDescription.trim() || null,
        time_limit_minutes: timeLimitMinutes,
        questions,
        is_published: true,
      });

      if (error) throw error;

      setShowBuilder(false);
      setQuizTitle('');
      setQuizDescription('');
      setQuestions([]);
      setFeedback({
        type: 'success',
        text: `Evaluación diagnóstica publicada en la Unidad ${selectedUnitNumber}.`,
      });
      await loadQuizzes();
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo guardar la evaluación diagnóstica.',
      });
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleDeleteQuiz = async (quizId: string) => {
    await supabase.from('course_quizzes').delete().eq('id', quizId);
    await loadQuizzes();
  };

  return (
    <div className="space-y-6">
      {/* Barra Superior: Selector de Unidad + Botón Generar con Gemini */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 overflow-x-auto">
          {[1, 2, 3, 4, 5].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => {
                setSelectedUnitNumber(num);
                setShowBuilder(false);
              }}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                selectedUnitNumber === num
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Unidad {num}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={generatingAi}
            onClick={handleGenerateWithAI}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 sm:text-sm"
          >
            {generatingAi ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Generar Quiz con IA desde Temario U{selectedUnitNumber}
          </button>

          <button
            type="button"
            onClick={() => {
              setShowBuilder((prev) => !prev);
              if (questions.length === 0) handleAddManualQuestion();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            {showBuilder ? 'Cerrar Editor' : 'Crear Manualmente'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Editor de Quiz (Generado por IA o Manual) */}
      {showBuilder && (
        <form
          onSubmit={handleSaveQuiz}
          className="space-y-5 rounded-2xl border border-indigo-200 bg-white p-5 shadow-md"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Título del Quiz Diagnóstico *
              </label>
              <input
                type="text"
                required
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                placeholder={`Evaluación Diagnóstica Unidad ${selectedUnitNumber}`}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Tiempo Límite (Minutos)
              </label>
              <input
                type="number"
                min={3}
                max={120}
                value={timeLimitMinutes}
                onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-bold text-slate-900"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700">
                Instrucciones
              </label>
              <input
                type="text"
                value={quizDescription}
                onChange={(e) => setQuizDescription(e.target.value)}
                placeholder="Responde las siguientes preguntas de opción múltiple y análisis de código..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-800"
              />
            </div>
          </div>

          <div className="space-y-4">
            {questions.map((q, qIdx) => (
              <div
                key={q.id || qIdx}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase text-indigo-700">
                    Pregunta #{qIdx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuestions((prev) =>
                        prev.filter((_, i) => i !== qIdx)
                      )
                    }
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={q.question}
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((item, i) =>
                        i === qIdx ? { ...item, question: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Enunciado de la pregunta..."
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-semibold text-slate-900"
                />

                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => (
                    <div key={optIdx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`correct-${qIdx}`}
                        checked={q.correct_option_index === optIdx}
                        onChange={() =>
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === qIdx
                                ? { ...item, correct_option_index: optIdx }
                                : item
                            )
                          )
                        }
                        className="h-4 w-4 text-emerald-600"
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item, i) => {
                              if (i !== qIdx) return item;
                              const nextOpts = [...item.options];
                              nextOpts[optIdx] = e.target.value;
                              return { ...item, options: nextOpts };
                            })
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={handleAddManualQuestion}
              className="inline-flex items-center gap-1 rounded-xl border border-dashed border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-indigo-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Añadir Pregunta
            </button>

            <button
              type="submit"
              disabled={savingQuiz}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 sm:text-sm"
            >
              {savingQuiz && <Loader2 className="h-4 w-4 animate-spin" />}
              Publicar Quiz en Unidad {selectedUnitNumber}
            </button>
          </div>
        </form>
      )}

      {/* Lista de Quizzes Publicados en la Unidad */}
      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
      ) : unitQuizzes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <HelpCircle className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-2 text-sm font-bold text-slate-700">
            No hay quizzes diagnósticos en la Unidad {selectedUnitNumber}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Haz clic en &ldquo;Generar Quiz con IA desde Temario&rdquo; para crear una evaluación automática en segundos.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {unitQuizzes.map((quiz) => (
            <div
              key={quiz.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      {quiz.title}
                    </h3>
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                      <Clock className="h-3 w-3" /> {quiz.time_limit_minutes} min
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      {quiz.questions?.length || 0} preguntas
                    </span>
                  </div>
                  {quiz.description && (
                    <p className="mt-1 text-xs text-slate-600">
                      {quiz.description}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteQuiz(quiz.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  title="Eliminar quiz"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Resultados de Alumnos en este Quiz */}
              <div className="mt-4 border-t border-slate-100 pt-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <Users className="h-3.5 w-3.5 text-indigo-600" />
                  Intentos Registrados ({quiz.quiz_attempts?.length || 0})
                </span>

                {quiz.quiz_attempts && quiz.quiz_attempts.length > 0 && (
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {quiz.quiz_attempts.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div className="truncate pr-2">
                          <span className="font-bold text-slate-900">
                            {att.profiles?.full_name || 'Alumno'}
                          </span>
                          {att.profiles?.student_id && (
                            <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                              ({att.profiles.student_id})
                            </span>
                          )}
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono font-extrabold ${
                            att.score >= 70
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {att.score}/100
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
