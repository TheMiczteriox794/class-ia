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
  Landmark,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface EnrolledCourse {
  id: string;
  title: string;
  description: string | null;
  course_code?: string;
  group_name?: string;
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
      .select(
        'id, title, description, course_code, group_name, academic_period, invite_code'
      )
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
        text: `¡Inscripción registrada en la asignatura con código ${cleaned}!`,
      });
      setInviteCode('');
      await loadEnrolledCourses();
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Código inválido o asignatura no disponible.',
      });
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado Institucional Limpio para Inscripción por Código */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1B396A]">
              <Landmark className="h-3.5 w-3.5" />
              Carga Académica del Estudiante • TecNM / ITZ
            </span>
            <h1 className="mt-1 text-2xl font-extrabold text-[#0F172A]">
              Mis Asignaturas Universitarias
            </h1>
            <p className="mt-0.5 text-xs text-[#475569] sm:text-sm">
              Ingresa la clave de 6 caracteres proporcionada por tu docente para habilitar las Unidades 1 a 5.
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
                placeholder="CLAVE6"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-4 font-mono text-sm font-bold uppercase tracking-widest text-[#0F172A] placeholder:text-slate-400 focus:border-[#0F294A] focus:bg-white focus:outline-none sm:w-40"
              />
            </div>
            <button
              type="submit"
              disabled={joining}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#1B396A] disabled:opacity-50 sm:text-sm"
            >
              {joining && <Loader2 className="h-4 w-4 animate-spin" />}
              Inscribir Asignatura
            </button>
          </form>
        </div>

        {feedback && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-bold ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-[#065F46]'
                : 'border-rose-200 bg-rose-50 text-[#991B1B]'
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

      {/* Grilla de Asignaturas Estilo Canvas LMS */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-48 animate-pulse rounded-xl border border-slate-200 bg-slate-200/60"
            />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <GraduationCap className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-bold text-[#0F172A]">
            No tienes asignaturas registradas en este ciclo
          </h2>
          <p className="mt-1 text-xs text-[#475569]">
            Solicita a tu profesor titular el código de 6 caracteres e ingrésalo arriba.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <div
              key={course.id}
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition hover:border-[#1B396A]"
            >
              <div>
                {/* Franja Superior Sólida en Azul Institucional (#0F294A) */}
                <div className="bg-[#0F294A] px-5 py-3.5 text-white">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold tracking-wider text-white">
                        {course.course_code || 'SCD-1008'}
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-slate-100">
                        Gpo {course.group_name || '1SA'}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-300">
                      #{course.invite_code}
                    </span>
                  </div>
                </div>

                <div className="p-5 pb-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                    <Calendar className="h-3 w-3 text-[#1B396A]" />
                    <span>Periodo {course.academic_period}</span>
                  </div>
                  <h3 className="mt-1 text-base font-bold text-[#0F172A]">
                    {course.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#475569]">
                    {course.description ||
                      'Unidades 1 a 5 con entorno de trazabilidad cognitiva, soporte .DOCX/.PDF y evaluación por rúbrica.'}
                  </p>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569]">
                      <span>Instrumentación Curricular</span>
                      <span>Unidades 1 – 5</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-[#1B396A]"
                        style={{ width: '100%' }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
                <Link
                  href={`/alumno/cursos/${course.id}`}
                  className="inline-flex w-full items-center justify-between rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1B396A]"
                >
                  <span>Consultar Unidades (1–5) y Evaluaciones</span>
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
