'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  GraduationCap,
  KeyRound,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  Award,
  BookOpen,
  FileEdit,
  Loader2,
  Landmark,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface EnrolledCourseCard {
  id: string;
  title: string;
  description: string | null;
  course_code: string;
  group_name: string;
  academic_period: string;
  invite_code: string;
}

interface StudentTaskOverview {
  assignmentId: string;
  assignmentTitle: string;
  dueAt: string;
  courseId: string;
  courseTitle: string;
  unitNumber: number;
  submissionStatus: 'pendiente' | 'entregado' | 'calificado';
  finalScore: number | null;
}

export default function AlumnoDashboardPage() {
  const supabase = createSupabaseBrowserClient();

  const [loading, setLoading] = useState(true);
  const [studentName, setStudentName] = useState('');
  const [studentIdCode, setStudentIdCode] = useState<string | null>(null);
  const [courses, setCourses] = useState<EnrolledCourseCard[]>([]);
  const [tasks, setTasks] = useState<StudentTaskOverview[]>([]);

  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinFeedback, setJoinFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadStudentDashboard = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    const { data: prof } = await supabase
      .from('profiles')
      .select('full_name, student_id')
      .eq('id', user.id)
      .maybeSingle();

    if (prof?.full_name) {
      setStudentName(prof.full_name);
    }
    if (prof?.student_id) {
      setStudentIdCode(prof.student_id);
    }

    const { data: coursesData } = await supabase
      .from('courses')
      .select(
        `
        id,
        title,
        description,
        course_code,
        group_name,
        academic_period,
        invite_code,
        course_units (
          id,
          unit_number,
          assignments (
            id,
            title,
            due_at,
            is_published,
            submissions (
              id,
              status,
              ai_evaluations!submission_id (
                final_score,
                is_published_to_student
              )
            )
          )
        )
      `
      )
      .order('created_at', { ascending: false });

    if (coursesData) {
      const courseCards: EnrolledCourseCard[] = [];
      const taskList: StudentTaskOverview[] = [];

      coursesData.forEach((c: Record<string, unknown>) => {
        courseCards.push({
          id: String(c.id),
          title: String(c.title),
          description: (c.description as string) || null,
          course_code: String(c.course_code || 'SCD-1008'),
          group_name: String(c.group_name || '1SA'),
          academic_period: String(c.academic_period || '2026-2'),
          invite_code: String(c.invite_code),
        });

        const units = Array.isArray(c.course_units) ? c.course_units : [];
        units.forEach((u: Record<string, unknown>) => {
          const assigns = Array.isArray(u.assignments) ? u.assignments : [];
          assigns.forEach((a: Record<string, unknown>) => {
            if (!a.is_published) return;
            const subs = Array.isArray(a.submissions) ? a.submissions : [];
            const mySub = subs[0] as Record<string, unknown> | undefined;
            const evalRow = Array.isArray(mySub?.ai_evaluations)
              ? mySub?.ai_evaluations[0]
              : (mySub?.ai_evaluations as
                  | {
                      final_score?: number | null;
                      is_published_to_student?: boolean;
                    }
                  | undefined);

            let status: 'pendiente' | 'entregado' | 'calificado' = 'pendiente';
            let score: number | null = null;

            if (evalRow?.is_published_to_student) {
              status = 'calificado';
              score =
                typeof evalRow.final_score === 'number'
                  ? evalRow.final_score
                  : null;
            } else if (
              mySub &&
              mySub.status &&
              mySub.status !== 'borrador'
            ) {
              status = 'entregado';
            }

            taskList.push({
              assignmentId: String(a.id),
              assignmentTitle: String(a.title),
              dueAt: String(a.due_at),
              courseId: String(c.id),
              courseTitle: String(c.title),
              unitNumber: Number(u.unit_number),
              submissionStatus: status,
              finalScore: score,
            });
          });
        });
      });

      taskList.sort(
        (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
      );

      setCourses(courseCards);
      setTasks(taskList);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadStudentDashboard();
  }, [loadStudentDashboard]);

  const handleJoinCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inviteCode.trim().toUpperCase();
    if (cleaned.length !== 6) {
      setJoinFeedback({
        type: 'error',
        text: 'El código de invitación debe tener exactamente 6 caracteres.',
      });
      return;
    }

    setJoining(true);
    setJoinFeedback(null);

    try {
      const { error } = await supabase.rpc('join_course_by_code', {
        p_invite_code: cleaned,
      });

      if (error) throw error;

      setJoinFeedback({
        type: 'success',
        text: `¡Inscripción registrada con el código ${cleaned}! La asignatura y sus unidades ya están disponibles.`,
      });
      setInviteCode('');
      await loadStudentDashboard();
    } catch (err) {
      setJoinFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo inscribir con ese código.',
      });
    } finally {
      setJoining(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-32 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 animate-pulse rounded-xl bg-slate-200/70"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />
      </div>
    );
  }

  const pendingTasksCount = tasks.filter(
    (t) => t.submissionStatus === 'pendiente'
  ).length;
  const completedTasksCount = tasks.filter(
    (t) => t.submissionStatus !== 'pendiente'
  ).length;
  const gradedTasks = tasks.filter(
    (t) => t.submissionStatus === 'calificado' && typeof t.finalScore === 'number'
  );
  const averageScore =
    gradedTasks.length > 0
      ? Math.round(
          gradedTasks.reduce((acc, item) => acc + (item.finalScore || 0), 0) /
            gradedTasks.length
        )
      : null;

  return (
    <div className="space-y-6">
      {/* Encabezado Institucional Limpio + Alta de Asignatura por Código */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1B396A]">
                <Landmark className="h-3.5 w-3.5" />
                Portal Académico del Estudiante • TecNM / ITZ
              </span>
              {studentIdCode && (
                <>
                  <span className="text-slate-300">•</span>
                  <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0F294A]">
                    No. Control: {studentIdCode}
                  </span>
                </>
              )}
            </div>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#0F172A]">
              Bienvenido{studentName ? `, ${studentName}` : ''}
            </h1>
            <p className="mt-1 text-xs text-[#475569] sm:text-sm">
              Inscribe una asignatura con la clave de 6 caracteres de tu profesor o continúa con tus entregas de unidad.
            </p>
          </div>

          <form
            onSubmit={handleJoinCourse}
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

        {joinFeedback && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-bold ${
              joinFeedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-[#065F46]'
                : 'border-rose-200 bg-rose-50 text-[#991B1B]'
            }`}
          >
            {joinFeedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{joinFeedback.text}</span>
          </div>
        )}
      </div>

      {/* 4 Indicadores Clave en Tarjetas Minimalistas con Borde Superior de Acento */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 border-t-2 border-t-[#1B396A] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Asignaturas Inscritas
            </span>
            <BookOpen className="h-4 w-4 text-[#1B396A]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#0F172A]">
            {courses.length}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Carga académica activa
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-2 border-t-[#B45309] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Evaluaciones Pendientes
            </span>
            <Clock className="h-4 w-4 text-[#B45309]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#92400E]">
            {pendingTasksCount}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Por entregar en plataforma
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-2 border-t-[#065F46] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Entregas Registradas
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#065F46]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#065F46]">
            {completedTasksCount}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Con expediente de trazabilidad
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-2 border-t-[#0F294A] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Promedio Dictaminado
            </span>
            <Award className="h-4 w-4 text-[#0F294A]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#0F172A]">
            {averageScore !== null ? `${averageScore}` : '—'}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Escala 0 a 100 (Mín. 70)
          </p>
        </div>
      </div>

      {/* Tarjetas de Asignaturas Estilo Canvas LMS */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Mis Asignaturas Cursadas
            </h2>
            <p className="text-xs text-[#475569]">
              Consulta la instrumentación didáctica por unidades (U1–U5), materiales docentes y evaluaciones.
            </p>
          </div>
          <Link
            href="/alumno/cursos"
            className="text-xs font-bold text-[#1B396A] hover:underline"
          >
            Ver todas &rarr;
          </Link>
        </div>

        {courses.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <GraduationCap className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-bold text-[#0F172A]">
              Sin asignaturas inscritas en el periodo actual
            </p>
            <p className="mt-1 text-xs text-[#475569]">
              Ingresa el código de 6 caracteres proporcionado por tu docente en el formulario superior.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
                          {course.course_code}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-slate-100">
                          Gpo {course.group_name}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-slate-300">
                        #{course.invite_code}
                      </span>
                    </div>
                  </div>

                  {/* Cuerpo Blanco */}
                  <div className="p-5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                      Periodo {course.academic_period}
                    </span>
                    <h3 className="mt-1 text-base font-bold text-[#0F172A]">
                      {course.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-[#475569]">
                      {course.description ||
                        'Curso estructurado en Unidades 1 a 5 con evaluación formativa por rúbrica.'}
                    </p>

                    <div className="mt-4">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569]">
                        <span>Estructura Curricular</span>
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

                <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3">
                  <Link
                    href={`/alumno/cursos/${course.id}`}
                    className="inline-flex w-full items-center justify-between text-xs font-bold text-[#0F294A] hover:text-[#1B396A]"
                  >
                    <span>Ingresar a Unidades 1–5</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lista de Evaluaciones y Estado de Entregas */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-bold text-[#0F172A]">
          Calendario de Evaluaciones y Estado de Dictamen
        </h2>
        <p className="text-xs text-[#475569]">
          Accede al entorno de entrega con trazabilidad o consulta tu dictamen por rúbrica y preguntas de defensa oral.
        </p>

        {tasks.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <Clock className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-bold text-[#0F172A]">
              No hay evaluaciones activas por el momento
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {tasks.map((task) => {
              const isExpired = new Date() > new Date(task.dueAt);

              return (
                <div
                  key={task.assignmentId}
                  className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-[#0F294A]">
                        {task.courseTitle} • Unidad {task.unitNumber}
                      </span>

                      {task.submissionStatus === 'calificado' ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#065F46]">
                          <Award className="h-3.5 w-3.5" />
                          Dictaminado ({task.finalScore}/100)
                        </span>
                      ) : task.submissionStatus === 'entregado' ? (
                        <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-[#1B396A]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          En Revisión Docente
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-[#92400E]">
                          <AlertCircle className="h-3.5 w-3.5" />
                          Pendiente de Entrega
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 text-sm font-bold text-[#0F172A] sm:text-base">
                      {task.assignmentTitle}
                    </h3>
                    <p
                      className={`mt-0.5 text-xs ${
                        isExpired ? 'font-semibold text-[#991B1B]' : 'text-[#475569]'
                      }`}
                    >
                      Fecha límite: {new Date(task.dueAt).toLocaleString()}
                    </p>
                  </div>

                  <Link
                    href={`/alumno/cursos/${task.courseId}/tareas/${task.assignmentId}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1B396A]"
                  >
                    <FileEdit className="h-3.5 w-3.5" />
                    {task.submissionStatus === 'calificado'
                      ? 'Consultar Dictamen y Defensa'
                      : 'Abrir Evaluación'}
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
