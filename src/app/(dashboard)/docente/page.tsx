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
  Plus,
  AlertTriangle,
  CheckCircle2,
  Landmark,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface DashboardCourse {
  id: string;
  title: string;
  course_code: string;
  group_name: string;
  academic_period: string;
  invite_code: string;
  is_active: boolean;
  enrollmentsCount: number;
  assignmentsCount: number;
  unitsCount: number;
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
  const [department, setDepartment] = useState('Sistemas y Computación');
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
      .select('full_name, department')
      .eq('id', user.id)
      .maybeSingle();

    if (prof?.full_name) {
      setTeacherName(prof.full_name);
    }
    if (prof?.department) {
      setDepartment(prof.department);
    }

    const { data: coursesData } = await supabase
      .from('courses')
      .select(
        `
        id,
        title,
        course_code,
        group_name,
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
            course_code: String(c.course_code || 'SCD-1008'),
            group_name: String(c.group_name || '1SA'),
            academic_period: String(c.academic_period || '2026-2'),
            invite_code: String(c.invite_code),
            is_active: Boolean(c.is_active),
            enrollmentsCount: enrollments.length,
            assignmentsCount: courseAssignmentsCount,
            unitsCount: units.length || 5,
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
        <div className="h-24 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-xl bg-slate-200/70"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-xl bg-slate-200/70" />
          <div className="h-72 animate-pulse rounded-xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Encabezado Institucional Limpio con Resumen del Periodo Académico */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1B396A]">
              <Landmark className="h-3.5 w-3.5" />
              Departamento de {department}
            </span>
            <span className="text-slate-300">•</span>
            <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
              Ciclo Escolar 2026-2
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#0F172A]">
            Panel de Gestión Docente{teacherName ? ` — ${teacherName}` : ''}
          </h1>
          <p className="mt-1 text-xs text-[#475569] sm:text-sm">
            Administración de asignaturas por competencias, dictámenes de evaluación pendientes y supervisión de autoría cognitiva.
          </p>
        </div>

        <Link
          href="/docente/cursos"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#1B396A] sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          Gestionar o Dar de Alta Asignatura
        </Link>
      </div>

      {/* 4 Indicadores Clave en Tarjetas Minimalistas con Borde Superior de Acento */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 border-t-2 border-t-[#1B396A] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Asignaturas Activas
            </span>
            <BookOpen className="h-4 w-4 text-[#1B396A]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#0F172A]">
            {courses.filter((c) => c.is_active).length}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Instrumentación Unidades 1 a 5
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-2 border-t-[#065F46] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Matrícula Inscrita
            </span>
            <Users className="h-4 w-4 text-[#065F46]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#0F172A]">
            {totalStudents}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Estudiantes en padrón oficial
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-2 border-t-[#B45309] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Por Dictaminar
            </span>
            <ClipboardCheck className="h-4 w-4 text-[#B45309]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#92400E]">
            {pendingReviews.length}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Entregas en revisión docente
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-2 border-t-[#991B1B] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Defensa Oral Requerida
            </span>
            <ShieldAlert className="h-4 w-4 text-[#991B1B]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#991B1B]">
            {integrityAlerts.length}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Entregas condicionadas en aula
          </p>
        </div>
      </div>

      {/* Listado de Asignaturas Estilo Canvas LMS */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Asignaturas Impartidas en el Periodo Actual
            </h2>
            <p className="text-xs text-[#475569]">
              Selecciona una asignatura para acceder a su instrumentación por unidades, lista de asistencia, anuncios y sábana oficial.
            </p>
          </div>
          <Link
            href="/docente/cursos"
            className="text-xs font-bold text-[#1B396A] hover:underline"
          >
            Ver catálogo completo &rarr;
          </Link>
        </div>

        {courses.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <BookOpen className="mx-auto h-9 w-9 text-slate-400" />
            <p className="mt-2 text-sm font-bold text-[#0F172A]">
              No hay asignaturas registradas en este periodo
            </p>
            <p className="mt-1 text-xs text-[#475569]">
              Registra una asignatura para generar su clave de acceso y habilitar las Unidades 1 a 5.
            </p>
            <Link
              href="/docente/cursos"
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-bold text-white hover:bg-[#1B396A]"
            >
              <Plus className="h-4 w-4" />
              Registrar Primera Asignatura
            </Link>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <div
                key={course.id}
                className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition hover:border-[#1B396A]"
              >
                <div>
                  {/* Franja Superior Sólida en Azul Institucional (Estilo Canvas LMS) */}
                  <div className="bg-[#0F294A] px-5 py-3.5 text-white">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold tracking-wider text-white">
                          {course.course_code}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-slate-100">
                          Gpo {course.group_name}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyCode(course.invite_code)}
                        title="Copiar código de inscripción"
                        className="inline-flex items-center gap-1 rounded border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-[11px] font-bold text-white hover:bg-white/20"
                      >
                        <KeyRound className="h-3 w-3" />
                        {course.invite_code}
                        {copiedCode === course.invite_code ? (
                          <Check className="h-3 w-3 text-emerald-300" />
                        ) : (
                          <Copy className="h-3 w-3 text-slate-300" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Cuerpo Blanco de la Tarjeta */}
                  <div className="p-5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                      Periodo {course.academic_period}
                    </span>
                    <h3 className="mt-1 text-base font-bold text-[#0F172A]">
                      {course.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#475569]">
                      Titular: {teacherName || 'Docente Titular'}
                    </p>

                    {/* Barra de Progreso / Estructura de Unidades */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569]">
                        <span>Instrumentación U1–U5</span>
                        <span>
                          {course.enrollmentsCount} alumnos •{' '}
                          {course.assignmentsCount} evaluaciones
                        </span>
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
                    href={`/docente/cursos/${course.id}`}
                    className="inline-flex w-full items-center justify-between text-xs font-bold text-[#0F294A] hover:text-[#1B396A]"
                  >
                    <span>Ingresar al Aula Virtual</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Grilla Central: Entregas por Dictaminar + Alertas de Trazabilidad */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Columna 1: Entregas Pendientes de Dictamen Docente */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F172A]">
                Entregas Pendientes de Dictamen Docente
              </h2>
              <p className="text-xs text-[#475569]">
                Valida la pre-evaluación por rúbrica y autoriza la calificación definitiva.
              </p>
            </div>
            <span className="rounded border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-[#92400E]">
              {pendingReviews.length}
            </span>
          </div>

          {pendingReviews.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-[#065F46]" />
              <p className="mt-2 text-sm font-bold text-[#0F172A]">
                Sin entregas pendientes de revisión
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                Todas las entregas recibidas han sido dictaminadas y publicadas.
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
                    <p className="text-sm font-bold text-[#0F172A]">
                      {item.studentName}
                    </p>
                    <p className="text-xs text-[#475569]">
                      {item.courseTitle} • <strong>{item.assignmentTitle}</strong>
                    </p>
                    {item.aiSuggestedScore !== null && (
                      <span className="mt-1 inline-block rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#1B396A]">
                        Pre-evaluación Rúbrica: {item.aiSuggestedScore}/100
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/docente/cursos/${item.courseId}/tareas/${item.assignmentId}/revision/${item.submissionId}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1B396A]"
                  >
                    <span>Emitir Dictamen</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Columna 2: Entregas Condicionadas a Defensa Oral */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F172A]">
                Expedientes Condicionados a Defensa Oral
              </h2>
              <p className="text-xs text-[#475569]">
                Entregas con inserción masiva, archivos sin proceso o similitud entre pares.
              </p>
            </div>
            <span className="rounded border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-[#991B1B]">
              {integrityAlerts.length}
            </span>
          </div>

          {integrityAlerts.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-[#065F46]" />
              <p className="mt-2 text-sm font-bold text-[#0F172A]">
                Sin expedientes observados
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                No se registran anomalías de trazabilidad ni similitud crítica en el grupo.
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
                      <span className="text-sm font-bold text-[#0F172A]">
                        {alert.studentName}
                      </span>
                      {alert.integrityRisk && (
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                            alert.integrityRisk === 'alto'
                              ? 'border-rose-200 bg-rose-50 text-[#991B1B]'
                              : 'border-amber-200 bg-amber-50 text-[#92400E]'
                          }`}
                        >
                          Observación: {alert.integrityRisk}
                        </span>
                      )}
                      {alert.maxSimilarityPct > 0 && (
                        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-[#475569]">
                          Similitud: {alert.maxSimilarityPct}%
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[#475569]">
                      {alert.courseTitle} • {alert.assignmentTitle}
                    </p>
                  </div>

                  <Link
                    href={`/docente/cursos/${alert.courseId}/tareas/${alert.assignmentId}/revision/${alert.submissionId}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-[#92400E] hover:bg-amber-100"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Ver Preguntas de Defensa
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
