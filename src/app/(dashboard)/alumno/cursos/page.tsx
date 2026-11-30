'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  KeyRound,
  GraduationCap,
  ArrowRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Calendar,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface EnrolledCourse {
  id: string;
  title: string;
  description: string | null;
  academic_period: string;
  invite_code: string;
}

export default function AlumnoCursosPage() {
  const supabase = createSupabaseBrowserClient();

  const [courses, setCourses] = useState<EnrolledCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadEnrolledCourses = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('courses')
      .select('id, title, description, academic_period, invite_code')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setCourses(data as EnrolledCourse[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadEnrolledCourses();
  }, [loadEnrolledCourses]);

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inviteCode.trim().toUpperCase();
    if (cleaned.length !== 6) {
      setFeedback({
        type: 'error',
        text: 'El código de invitación debe tener exactamente 6 caracteres.',
      });
      return;
    }

    setJoining(true);
    setFeedback(null);

    try {
      const { error } = await supabase.rpc('join_course_by_code', {
        p_invite_code: cleaned,
      });

      if (error) throw error;

      setFeedback({
        type: 'success',
        text: `¡Te has unido exitosamente a la materia con el código ${cleaned}!`,
      });
      setInviteCode('');
      await loadEnrolledCourses();
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Código inválido o curso no disponible.',
      });
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner para Unirse a una Materia con Código de 6 Caracteres */}
      <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-600 to-violet-700 p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-indigo-100">
              <GraduationCap className="h-3.5 w-3.5" />
              Portal del Estudiante
            </span>
            <h1 className="mt-2 text-xl font-bold sm:text-2xl">
              Mis Clases Universitarias
            </h1>
            <p className="mt-1 text-xs text-indigo-100 sm:text-sm">
              Ingresa el código de 6 caracteres proporcionado por tu docente para desbloquear las Unidades 1 a 5.
            </p>
          </div>

          <form
            onSubmit={handleJoinByCode}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                maxLength={6}
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="ABC234"
                className="w-full rounded-xl bg-white py-2.5 pl-9 pr-4 font-mono text-sm font-extrabold uppercase tracking-widest text-slate-900 placeholder:text-slate-400 focus:outline-none sm:w-40"
              />
            </div>
            <button
              type="submit"
              disabled={joining}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50 sm:text-sm"
            >
              {joining && <Loader2 className="h-4 w-4 animate-spin" />}
              Unirme a Materia
            </button>
          </form>
        </div>

        {feedback && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold ${
              feedback.type === 'success'
                ? 'bg-emerald-500/20 text-emerald-100'
                : 'bg-rose-500/30 text-rose-100'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {/* Grilla de Materias Inscritas */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-slate-200/60"
            />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <GraduationCap className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-bold text-slate-800">
            Todavía no estás inscrito en ninguna materia
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Pide a tu profesor el código de invitación de 6 caracteres e ingrésalo arriba.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <div
              key={course.id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-indigo-300 hover:shadow-md"
            >
              <div>
                <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-indigo-900 px-5 py-3 text-white">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-100">
                      <Calendar className="h-3 w-3" />
                      {course.academic_period}
                    </span>
                    <span className="rounded bg-indigo-500/30 px-2 py-0.5 font-mono text-xs font-extrabold text-indigo-200">
                      #{course.invite_code}
                    </span>
                  </div>
                </div>

                <div className="p-5 pb-0">
                  <h3 className="text-lg font-black text-slate-900">
                    {course.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {course.description ||
                      'Unidades 1 a 5 con editor de trazabilidad cognitiva, soporte .DOCX/.PDF y retroalimentación por rúbrica.'}
                  </p>
                </div>
              </div>

              <div className="mt-5 border-t border-slate-100 p-5 pt-4">
                <Link
                  href={`/alumno/cursos/${course.id}`}
                  className="inline-flex w-full items-center justify-between rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-indigo-700"
                >
                  <span>Ver Unidades (1–5) y Tareas</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
