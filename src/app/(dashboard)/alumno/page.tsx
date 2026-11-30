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
  Calendar,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface EnrolledCourseCard {
  id: string;
  title: string;
  description: string | null;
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
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle();

    if (prof?.full_name) {
      setStudentName(prof.full_name);
    }

    const { data: coursesData } = await supabase
      .from('courses')
      .select(
        `
        id,
        title,
        description,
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
          academic_period: String(c.academic_period),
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
        text: `¡Inscripción exitosa con el código ${cleaned}! La materia y sus tareas ya están disponibles abajo.`,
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
        <div className="h-36 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 animate-pulse rounded-2xl bg-slate-200/70"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  const pendingTasksCount = tasks.filter(
    (t) => t.submissionStatus === 'pendiente'
  ).length;
  const completedTasksCount = tasks.filter(
    (t) => t.submissionStatus !== 'pendiente'
  ).length;

  return (
    <div className="space-y-6">
      {/* Banner Principal + Unión por Código de 6 Caracteres */}
      <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-600 to-violet-700 p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-indigo-100">
              <GraduationCap className="h-3.5 w-3.5" />
              Portal Universitario del Alumno
            </span>
            <h1 className="mt-2 text-xl font-bold sm:text-2xl">
              Hola{studentName ? `, ${studentName}` : ''}
            </h1>
            <p className="mt-1 text-xs text-indigo-100 sm:text-sm">
              Únete a una materia con su código de 6 caracteres o continúa trabajando en tus entregas.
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
              Unirme con Código
            </button>
          </form>
        </div>

        {joinFeedback && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold ${
              joinFeedback.type === 'success'
                ? 'bg-emerald-500/25 text-emerald-100'
                : 'bg-rose-500/35 text-rose-100'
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

      {/* Resumen de Actividad del Alumno (KPIs de Alto Contraste) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Materias Inscritas
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <BookOpen className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-black text-slate-900">
            {courses.length}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
            Asignaturas TecNM / ITZ activas
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Tareas Pendientes
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-black text-amber-700">
            {pendingTasksCount}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
            Prácticas abiertas para entrega
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Entregas Realizadas
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-black text-emerald-700">
            {completedTasksCount}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
            Con trazabilidad y evaluación IA
          </p>
        </div>
      </div>

      {/* Lista de Tareas Próximas y Entregadas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Tareas Próximas y Estado de Entregas
        </h2>
        <p className="text-xs text-slate-500">
          Accede directamente al editor con trazabilidad cognitiva y consulta tus calificaciones aprobadas.
        </p>

        {tasks.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <Clock className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-bold text-slate-700">
              No tienes tareas asignadas por el momento
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Únete a una materia con el código de 6 caracteres de tu profesor para ver las tareas publicadas.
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
                      <span className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                        {task.courseTitle} • Unidad {task.unitNumber}
                      </span>

                      {task.submissionStatus === 'calificado' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                          <Award className="h-3.5 w-3.5" />
                          Calificado ({task.finalScore}/100)
                        </span>
                      ) : task.submissionStatus === 'entregado' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Entregado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                          <AlertCircle className="h-3.5 w-3.5" />
                          Pendiente
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 text-sm font-bold text-slate-900 sm:text-base">
                      {task.assignmentTitle}
                    </h3>
                    <p
                      className={`mt-0.5 text-xs ${
                        isExpired ? 'font-semibold text-rose-600' : 'text-slate-500'
                      }`}
                    >
                      Fecha límite: {new Date(task.dueAt).toLocaleString()}
                    </p>
                  </div>

                  <Link
                    href={`/alumno/cursos/${task.courseId}/tareas/${task.assignmentId}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-600"
                  >
                    <FileEdit className="h-3.5 w-3.5" />
                    {task.submissionStatus === 'calificado'
                      ? 'Ver Calificación y Defensa Oral'
                      : 'Abrir Tarea'}
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Tarjetas de Materias Inscritas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Mis Materias Inscritas
            </h2>
            <p className="text-xs text-slate-500">
              Explora las 5 unidades temáticas de cada asignatura.
            </p>
          </div>
          <Link
            href="/alumno/cursos"
            className="text-xs font-bold text-indigo-600 hover:text-indigo-700"
          >
            Ver todas &rarr;
          </Link>
        </div>

        {courses.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-bold text-slate-700">
              Aún no estás inscrito en ninguna materia
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <div
                key={course.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-indigo-300 hover:bg-white"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded bg-slate-200/70 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                      <Calendar className="h-3 w-3" />
                      {course.academic_period}
                    </span>
                    <span className="font-mono text-xs font-bold text-indigo-600">
                      #{course.invite_code}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-slate-900">
                    {course.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                    {course.description ||
                      'Curso estructurado en Unidades 1 a 5 con evaluación asistida por IA.'}
                  </p>
                </div>

                <Link
                  href={`/alumno/cursos/${course.id}`}
                  className="mt-4 inline-flex items-center justify-between rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  <span>Explorar Unidades 1–5</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
