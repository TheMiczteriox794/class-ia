'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Users,
  ClipboardCheck,
  ShieldAlert,
  ArrowRight,
  KeyRound,
  Copy,
  Check,
  Sparkles,
  Plus,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface DashboardCourse {
  id: string;
  title: string;
  academic_period: string;
  invite_code: string;
  is_active: boolean;
  enrollmentsCount: number;
  assignmentsCount: number;
}

interface PendingReviewItem {
  submissionId: string;
  assignmentId: string;
  assignmentTitle: string;
  courseId: string;
  courseTitle: string;
  studentName: string;
  submittedAt: string | null;
  status: string;
  aiSuggestedScore: number | null;
  integrityRisk: 'bajo' | 'medio' | 'alto' | null;
  maxSimilarityPct: number;
}

export default function DocenteDashboardPage() {
  const supabase = createSupabaseBrowserClient();

  const [loading, setLoading] = useState(true);
  const [teacherName, setTeacherName] = useState('');
  const [courses, setCourses] = useState<DashboardCourse[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [pendingReviews, setPendingReviews] = useState<PendingReviewItem[]>([]);
  const [integrityAlerts, setIntegrityAlerts] = useState<PendingReviewItem[]>(
    []
  );
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadTeacherDashboard = useCallback(async () => {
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
      setTeacherName(prof.full_name);
    }

    const { data: coursesData } = await supabase
      .from('courses')
      .select(
        `
        id,
        title,
        academic_period,
        invite_code,
        is_active,
        course_enrollments ( id ),
        course_units (
          id,
          unit_number,
          assignments (
            id,
            title,
            submissions (
              id,
              status,
              submitted_at,
              profiles:student_id (
                full_name
              ),
              ai_evaluations!submission_id (
                ai_suggested_score,
                final_score,
                integrity_risk,
                max_peer_similarity_pct,
                is_published_to_student
              )
            )
          )
        )
      `
      )
      .eq('teacher_id', user.id)
      .order('created_at', { ascending: false });

    if (coursesData) {
      let studentsSum = 0;
      const pendingList: PendingReviewItem[] = [];
      const alertsList: PendingReviewItem[] = [];

      const formattedCourses: DashboardCourse[] = coursesData.map(
        (c: Record<string, unknown>) => {
          const enrollments = Array.isArray(c.course_enrollments)
            ? c.course_enrollments
            : [];
          studentsSum += enrollments.length;

          const units = Array.isArray(c.course_units) ? c.course_units : [];
          let courseAssignmentsCount = 0;

          units.forEach((u: Record<string, unknown>) => {
            const assigns = Array.isArray(u.assignments) ? u.assignments : [];
            courseAssignmentsCount += assigns.length;

            assigns.forEach((a: Record<string, unknown>) => {
              const subs = Array.isArray(a.submissions) ? a.submissions : [];
              subs.forEach((s: Record<string, unknown>) => {
                const stProfile = Array.isArray(s.profiles)
                  ? s.profiles[0]
                  : (s.profiles as { full_name?: string } | undefined);

                const evalObj = Array.isArray(s.ai_evaluations)
                  ? s.ai_evaluations[0]
                  : (s.ai_evaluations as
                      | {
                          ai_suggested_score?: number;
                          integrity_risk?: 'bajo' | 'medio' | 'alto';
                          max_peer_similarity_pct?: number;
                          is_published_to_student?: boolean;
                        }
                      | undefined);

                const item: PendingReviewItem = {
                  submissionId: String(s.id),
                  assignmentId: String(a.id),
                  assignmentTitle: String(a.title),
                  courseId: String(c.id),
                  courseTitle: String(c.title),
                  studentName: stProfile?.full_name || 'Estudiante',
                  submittedAt: (s.submitted_at as string) || null,
                  status: String(s.status),
                  aiSuggestedScore:
                    typeof evalObj?.ai_suggested_score === 'number'
                      ? evalObj.ai_suggested_score
                      : null,
                  integrityRisk: evalObj?.integrity_risk || null,
                  maxSimilarityPct: Number(
                    evalObj?.max_peer_similarity_pct || 0
                  ),
                };

                const isPublished = Boolean(evalObj?.is_published_to_student);
                if (!isPublished && s.status !== 'borrador') {
                  pendingList.push(item);
                }

                if (
                  evalObj?.integrity_risk === 'alto' ||
                  evalObj?.integrity_risk === 'medio' ||
                  Number(evalObj?.max_peer_similarity_pct || 0) >= 75
                ) {
                  alertsList.push(item);
                }
              });
            });
          });

          return {
            id: String(c.id),
            title: String(c.title),
            academic_period: String(c.academic_period),
            invite_code: String(c.invite_code),
            is_active: Boolean(c.is_active),
            enrollmentsCount: enrollments.length,
            assignmentsCount: courseAssignmentsCount,
          };
        }
      );

      setCourses(formattedCourses);
      setTotalStudents(studentsSum);
      setPendingReviews(pendingList);
      setIntegrityAlerts(alertsList);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadTeacherDashboard();
  }, [loadTeacherDashboard]);

  const handleCopyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl bg-slate-200/70"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabecera de Bienvenida Ejecutiva (TecNM / ITZ) */}
      <div className="flex flex-col gap-4 rounded-3xl border border-indigo-900/20 bg-gradient-to-r from-slate-950 via-indigo-950 to-indigo-900 p-6 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-indigo-200">
            <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
            Centro de Control Docente • TecNM / ITZ
          </span>
          <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
            Bienvenido{teacherName ? `, ${teacherName}` : ''}
          </h1>
          <p className="mt-1 text-xs text-indigo-100/90 sm:text-sm">
            Supervisa tus asignaturas activas, revisiones pendientes Human-in-the-Loop y alertas de trazabilidad cognitiva.
          </p>
        </div>

        <Link
          href="/docente/cursos"
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-500 px-5 py-3 text-xs font-extrabold text-white shadow-md transition hover:bg-indigo-400 sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          Gestionar o Crear Asignatura
        </Link>
      </div>

      {/* Tarjetas de Métricas Reales (Alto Contraste para Proyección) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Materias Activas
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-black text-slate-950">
            {courses.filter((c) => c.is_active).length}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500">
            Con Unidades 1 a 5 estructuradas
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Alumnos Inscritos
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-black text-slate-950">
            {totalStudents}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500">
            Padrón oficial con No. Control
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Pendientes de Revisión
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <ClipboardCheck className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-black text-amber-700">
            {pendingReviews.length}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500">
            Entregas esperando aprobación docente
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 border-t-4 border-t-rose-600 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Alertas de Integridad
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <ShieldAlert className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-black text-rose-700">
            {integrityAlerts.length}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500">
            Condicionadas a defensa oral
          </p>
        </div>
      </div>

      {/* Grilla Central: Entregas Pendientes + Alertas de Integridad Recientes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Columna 1: Entregas Pendientes de Revisión Humana */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Entregas Pendientes de Revisión Humana
              </h2>
              <p className="text-xs text-slate-500">
                Revisa la evaluación sugerida por Gemini 3.8 Flash y aprueba la nota final.
              </p>
            </div>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
              {pendingReviews.length}
            </span>
          </div>

          {pendingReviews.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
              <p className="mt-2 text-sm font-bold text-slate-800">
                ¡Todo al día! No tienes entregas pendientes por calificar.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Cuando tus alumnos envíen tareas, aparecerán aquí evaluadas por IA.
              </p>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {pendingReviews.slice(0, 6).map((item) => (
                <div
                  key={item.submissionId}
                  className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {item.studentName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.courseTitle} • <strong>{item.assignmentTitle}</strong>
                    </p>
                    {item.aiSuggestedScore !== null && (
                      <span className="mt-1 inline-block rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                        Sugerido IA: {item.aiSuggestedScore}/100
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/docente/cursos/${item.courseId}/tareas/${item.assignmentId}/revision/${item.submissionId}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-600"
                  >
                    <span>Revisar Entrega</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Columna 2: Alertas de Integridad y Similitud Vectorial */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Alertas Recientes de Integridad y Colusión
              </h2>
              <p className="text-xs text-slate-500">
                Detectadas cruzando telemetría del editor y embeddings en pgvector.
              </p>
            </div>
            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800">
              {integrityAlerts.length}
            </span>
          </div>

          {integrityAlerts.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
              <p className="mt-2 text-sm font-bold text-slate-800">
                Sin alertas críticas de integridad
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Ninguna entrega reciente presenta riesgo alto de delegación ni colusión entre pares.
              </p>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {integrityAlerts.slice(0, 6).map((alert) => (
                <div
                  key={alert.submissionId}
                  className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900">
                        {alert.studentName}
                      </span>
                      {alert.integrityRisk && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            alert.integrityRisk === 'alto'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          Riesgo {alert.integrityRisk}
                        </span>
                      )}
                      {alert.maxSimilarityPct > 0 && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          Similitud: {alert.maxSimilarityPct}%
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {alert.courseTitle} • {alert.assignmentTitle}
                    </p>
                  </div>

                  <Link
                    href={`/docente/cursos/${alert.courseId}/tareas/${alert.assignmentId}/revision/${alert.submissionId}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Auditar y Defensa Oral
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Resumen Rápido de Materias Activas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Mis Materias Activas
            </h2>
            <p className="text-xs text-slate-500">
              Accede a las Unidades 1 a 5 o comparte el código de invitación con tus estudiantes.
            </p>
          </div>
          <Link
            href="/docente/cursos"
            className="text-xs font-bold text-indigo-600 hover:text-indigo-700"
          >
            Ver todas &rarr;
          </Link>
        </div>

        {courses.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <BookOpen className="mx-auto h-9 w-9 text-slate-400" />
            <p className="mt-2 text-sm font-bold text-slate-800">
              Aún no tienes materias creadas
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Crea tu primera materia para generar su código de 6 caracteres y configurar sus Unidades 1 a 5.
            </p>
            <Link
              href="/docente/cursos"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Crear Primera Materia
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <div
                key={course.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-indigo-300 hover:bg-white"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-slate-200/70 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                      {course.academic_period}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(course.invite_code)}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-xs font-extrabold text-indigo-700 hover:bg-indigo-100"
                    >
                      <KeyRound className="h-3 w-3" />
                      {course.invite_code}
                      {copiedCode === course.invite_code ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>

                  <h3 className="mt-2.5 text-base font-bold text-slate-900">
                    {course.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {course.enrollmentsCount} alumnos • {course.assignmentsCount}{' '}
                    tareas publicadas
                  </p>
                </div>

                <Link
                  href={`/docente/cursos/${course.id}`}
                  className="mt-4 inline-flex items-center justify-between rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-600"
                >
                  <span>Abrir Unidades 1–5</span>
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
