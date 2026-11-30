'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Layers,
  Clock,
  Video,
  CheckCircle2,
  AlertCircle,
  FileEdit,
  Award,
  Megaphone,
  Pin,
  Link2,
  Lock,
  BarChart3,
  BookOpenCheck,
  HelpCircle,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  CourseSyllabusFraming,
  FramingUnitItem,
} from '@/components/docente/CourseSyllabusFraming';
import { StudentQuizzesPanel } from '@/components/alumno/StudentQuizzesPanel';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import type { TeacherResourceItem } from '@/app/(dashboard)/docente/cursos/[courseId]/page';

interface UnitRow extends FramingUnitItem {
  id: string;
  unit_number: number;
  title: string;
}

interface StudentAssignmentRow {
  id: string;
  unit_id: string;
  title: string;
  description: string;
  due_at: string;
  sync_session_url: string | null;
  strict_deadline?: boolean;
  assignment_status?: 'borrador' | 'publicada' | 'cerrada';
  teacher_resources?: TeacherResourceItem[];
  submissions: Array<{
    id: string;
    status:
      | 'borrador'
      | 'entregado'
      | 'evaluando_ia'
      | 'revision_docente'
      | 'publicado';
    submitted_at: string | null;
    ai_evaluations?: {
      final_score: number | null;
      ai_suggested_score?: number | null;
      is_published_to_student: boolean;
    } | null;
  }>;
}

interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  category: string;
  attachment_url: string | null;
  is_pinned: boolean;
  created_at: string;
}

export default function AlumnoCourseDetailPage() {
  const params = useParams<{ courseId: string }>();
  const courseId = params?.courseId;
  const supabase = createSupabaseBrowserClient();

  const [activeTab, setActiveTab] = useState<
    'unidades' | 'encuadre' | 'quizzes' | 'avisos' | 'calificaciones'
  >('unidades');

  const [courseInfo, setCourseInfo] = useState<{
    title: string;
    course_code?: string;
    group_name?: string;
    academic_period?: string;
  } | null>(null);

  const [units, setUnits] = useState<UnitRow[]>([]);
  const [selectedUnit, setSelectedUnit] = useState<number>(1);
  const [assignments, setAssignments] = useState<StudentAssignmentRow[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadStudentCourseView = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);

    const { data: cData } = await supabase
      .from('courses')
      .select('title, course_code, group_name, academic_period')
      .eq('id', courseId)
      .single();

    if (cData) setCourseInfo(cData);

    const { data: uData } = await supabase
      .from('course_units')
      .select('*')
      .eq('course_id', courseId)
      .order('unit_number', { ascending: true });

    if (uData && uData.length > 0) {
      setUnits(uData as UnitRow[]);
      const unitIds = uData.map((u) => u.id);

      const { data: aData } = await supabase
        .from('assignments')
        .select(
          `
          *,
          submissions (
            id,
            status,
            submitted_at,
            ai_evaluations!submission_id (
              final_score,
              ai_suggested_score,
              is_published_to_student
            )
          )
        `
        )
        .in('unit_id', unitIds)
        .eq('is_published', true)
        .order('due_at', { ascending: true });

      if (aData) {
        setAssignments(aData as unknown as StudentAssignmentRow[]);
      }
    }

    const { data: annData } = await supabase
      .from('course_announcements')
      .select('*')
      .eq('course_id', courseId)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });

    if (annData) {
      setAnnouncements(annData as AnnouncementItem[]);
    }

    setLoading(false);
  }, [courseId, supabase]);

  useEffect(() => {
    loadStudentCourseView();
  }, [loadStudentCourseView]);

  const activeUnit = units.find((u) => u.unit_number === selectedUnit);
  const unitAssignments = assignments.filter(
    (a) => a.unit_id === activeUnit?.id
  );

  const getStudentSubmissionBadge = (assignment: StudentAssignmentRow) => {
    const sub = assignment.submissions?.[0];
    const evalRow = Array.isArray(sub?.ai_evaluations)
      ? sub?.ai_evaluations[0]
      : sub?.ai_evaluations;

    if (evalRow?.is_published_to_student && evalRow.final_score !== null) {
      return {
        label: `Calificado (${evalRow.final_score}/100)`,
        style: 'bg-emerald-100 text-emerald-800',
        icon: Award,
      };
    }

    if (
      sub &&
      (sub.status === 'entregado' ||
        sub.status === 'evaluando_ia' ||
        sub.status === 'revision_docente' ||
        sub.status === 'publicado')
    ) {
      return {
        label: 'Entregado (En Revisión)',
        style: 'bg-indigo-100 text-indigo-800',
        icon: CheckCircle2,
      };
    }

    if (assignment.assignment_status === 'cerrada') {
      return {
        label: 'Cerrada por Docente',
        style: 'bg-rose-100 text-rose-800',
        icon: Lock,
      };
    }

    return {
      label: 'Pendiente',
      style: 'bg-amber-100 text-amber-800',
      icon: AlertCircle,
    };
  };

  // Boleta Institucional desglosada por Unidad 1 a 5
  const studentBoleta = useMemo(() => {
    const unitSummaries = [1, 2, 3, 4, 5].map((uNum) => {
      const uObj = units.find((u) => u.unit_number === uNum);
      const uTasks = assignments.filter((a) => a.unit_id === uObj?.id);

      const gradedTasks: Array<{
        id: string;
        title: string;
        score: number | null;
        statusLabel: string;
      }> = uTasks.map((t) => {
        const sub = t.submissions?.[0];
        const evalRow = Array.isArray(sub?.ai_evaluations)
          ? sub?.ai_evaluations[0]
          : sub?.ai_evaluations;

        if (evalRow?.is_published_to_student && evalRow.final_score !== null) {
          return {
            id: t.id,
            title: t.title,
            score: Number(evalRow.final_score),
            statusLabel: 'Calificada',
          };
        }
        if (sub && sub.status !== 'borrador') {
          return {
            id: t.id,
            title: t.title,
            score: null,
            statusLabel: 'En Revisión Docente',
          };
        }
        return {
          id: t.id,
          title: t.title,
          score: null,
          statusLabel: 'Pendiente',
        };
      });

      const publishedScores = gradedTasks
        .map((g) => g.score)
        .filter((s): s is number => s !== null);

      const unitAverage =
        publishedScores.length > 0
          ? Number(
              (
                publishedScores.reduce((acc, n) => acc + n, 0) /
                publishedScores.length
              ).toFixed(1)
            )
          : null;

      return {
        unitNumber: uNum,
        tasksCount: uTasks.length,
        gradedTasks,
        unitAverage,
        isAccredited: unitAverage !== null ? unitAverage >= 70 : null,
      };
    });

    const activeUnitAverages = unitSummaries
      .map((u) => u.unitAverage)
      .filter((a): a is number => a !== null);

    const overallAverage =
      activeUnitAverages.length > 0
        ? Number(
            (
              activeUnitAverages.reduce((acc, n) => acc + n, 0) /
              activeUnitAverages.length
            ).toFixed(1)
          )
        : null;

    return {
      unitSummaries,
      overallAverage,
    };
  }, [assignments, units]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-36 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="space-y-4">
          <div className="h-32 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-32 animate-pulse rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Portal Alumno', href: '/alumno' },
          { label: 'Mis Clases', href: '/alumno/cursos' },
          {
            label: `${courseInfo?.course_code || 'SCD-1008'} • ${
              courseInfo?.title || 'Asignatura'
            }`,
          },
        ]}
      />

      {/* Cabecera Institucional de la Asignatura */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-indigo-950 px-2.5 py-0.5 font-mono text-xs font-extrabold text-white">
            Clave: {courseInfo?.course_code || 'SCD-1008'}
          </span>
          <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
            Grupo: {courseInfo?.group_name || '1SA'}
          </span>
          <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
            Periodo {courseInfo?.academic_period || '2026-2'}
          </span>
        </div>

        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          {courseInfo?.title}
        </h1>

        {/* Pestañas Principales del Portal del Alumno */}
        <div className="mt-5 flex items-center gap-2 overflow-x-auto border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setActiveTab('unidades')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              activeTab === 'unidades'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Layers className="h-4 w-4" />
            Unidades y Tareas (1–5)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('encuadre')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              activeTab === 'encuadre'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BookOpenCheck className="h-4 w-4" />
            Encuadre / Temario
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('quizzes')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              activeTab === 'quizzes'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <HelpCircle className="h-4 w-4" />
            Quizzes Diagnósticos
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('avisos')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              activeTab === 'avisos'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Megaphone className="h-4 w-4" />
            Tablón de Avisos ({announcements.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calificaciones')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              activeTab === 'calificaciones'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Mis Calificaciones (Boleta)
          </button>
        </div>
      </div>

      {/* ====================================================================
          PESTAÑA 1: UNIDADES 1–5 Y TAREAS CON MATERIAL DE APOYO
      ==================================================================== */}
      {activeTab === 'unidades' && (
        <div className="space-y-4">
          {/* Selector de Unidad 1 a 5 */}
          <div className="flex items-center gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            {[1, 2, 3, 4, 5].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setSelectedUnit(num)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                  selectedUnit === num
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Unidad {num}
              </button>
            ))}
          </div>

          {unitAssignments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No hay asignaciones publicadas en la Unidad {selectedUnit}
              </p>
            </div>
          ) : (
            unitAssignments.map((assignment) => {
              const badge = getStudentSubmissionBadge(assignment);
              const BadgeIcon = badge.icon;
              const isExpired = new Date() > new Date(assignment.due_at);

              return (
                <div
                  key={assignment.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold ${badge.style}`}
                      >
                        <BadgeIcon className="h-3.5 w-3.5" />
                        {badge.label}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-xs font-medium ${
                          isExpired
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        Límite: {new Date(assignment.due_at).toLocaleString()}
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                      {assignment.title}
                    </h2>
                    <p className="text-xs text-slate-600 sm:text-sm">
                      {assignment.description}
                    </p>

                    {/* Materiales de Apoyo adjuntados por el Docente */}
                    {assignment.teacher_resources &&
                      assignment.teacher_resources.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {assignment.teacher_resources.map((res) => (
                            <a
                              key={res.id}
                              href={res.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/60 px-2.5 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                              Material Guía: {res.title}
                            </a>
                          ))}
                        </div>
                      )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    {assignment.sync_session_url && (
                      <a
                        href={assignment.sync_session_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Video className="h-4 w-4" />
                        Sesión Síncrona
                      </a>
                    )}

                    <Link
                      href={`/alumno/cursos/${courseId}/tareas/${assignment.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-600"
                    >
                      <FileEdit className="h-4 w-4" />
                      Abrir Espacio de Entrega
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ====================================================================
          PESTAÑA ENCUADRE E INSTRUMENTACIÓN DIDÁCTICA (MODO LECTURA ALUMNO)
      ==================================================================== */}
      {activeTab === 'encuadre' && (
        <CourseSyllabusFraming
          courseTitle={courseInfo?.title || 'Asignatura'}
          courseCode={courseInfo?.course_code || 'SCD-1008'}
          groupName={courseInfo?.group_name || '1SA'}
          units={units}
          readOnly
        />
      )}

      {/* ====================================================================
          PESTAÑA QUIZZES DIAGNÓSTICOS PARA EL ALUMNO
      ==================================================================== */}
      {activeTab === 'quizzes' && courseId && (
        <StudentQuizzesPanel courseId={courseId} units={units} />
      )}

      {/* ====================================================================
          PESTAÑA 2: TABLÓN DE AVISOS OFICIALES DEL CURSO
      ==================================================================== */}
      {activeTab === 'avisos' && (
        <div className="space-y-4">
          {announcements.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Megaphone className="mx-auto h-9 w-9 text-slate-400" />
              <p className="mt-2 text-sm font-bold text-slate-700">
                Tu docente aún no ha publicado avisos en el tablón
              </p>
            </div>
          ) : (
            announcements.map((ann) => (
              <div
                key={ann.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm ${
                  ann.is_pinned ? 'border-indigo-300' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {ann.is_pinned && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-indigo-800">
                      <Pin className="h-3 w-3" /> Aviso Fijado
                    </span>
                  )}
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                    {ann.category.replace('_', ' ')}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(ann.created_at).toLocaleString()}
                  </span>
                </div>

                <h3 className="mt-2 text-base font-bold text-slate-900">
                  {ann.title}
                </h3>
                <p className="mt-1 whitespace-pre-line text-xs text-slate-600 sm:text-sm">
                  {ann.content}
                </p>

                {ann.attachment_url && (
                  <a
                    href={ann.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Descargar / Abrir Recurso Adjunto
                  </a>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ====================================================================
          PESTAÑA 3: BOLETA INSTITUCIONAL DEL ALUMNO POR UNIDADES 1–5
      ==================================================================== */}
      {activeTab === 'calificaciones' && (
        <div className="space-y-5">
          {/* Resumen General de Acreditación TecNM */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Boleta Oficial de Desempeño por Competencias (TecNM / ITZ)
              </span>
              <h2 className="mt-1 text-lg font-bold text-slate-900">
                Seguimiento Académico por Unidad (Escala 0–100, Mínimo Aprobatorio: 70)
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-slate-900 px-4 py-2.5 text-right text-white">
                <span className="block text-[10px] font-bold uppercase text-indigo-300">
                  Promedio Acumulado
                </span>
                <span className="text-xl font-extrabold">
                  {studentBoleta.overallAverage !== null
                    ? `${studentBoleta.overallAverage} / 100`
                    : 'Sin calificar'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {studentBoleta.unitSummaries.map((u) => (
              <div
                key={u.unitNumber}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <span className="text-sm font-extrabold text-slate-900">
                      Unidad {u.unitNumber}
                    </span>
                    {u.unitAverage !== null ? (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                          u.isAccredited
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {u.unitAverage}/100 •{' '}
                        {u.isAccredited ? 'Acreditada' : 'En Riesgo (NA)'}
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                        En curso
                      </span>
                    )}
                  </div>

                  {u.gradedTasks.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-400">
                      Sin tareas publicadas en esta unidad.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {u.gradedTasks.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                        >
                          <Link
                            href={`/alumno/cursos/${courseId}/tareas/${t.id}`}
                            className="truncate pr-2 font-semibold text-slate-800 hover:text-indigo-600"
                          >
                            {t.title}
                          </Link>
                          <span
                            className={`shrink-0 font-mono font-bold ${
                              t.score !== null
                                ? t.score >= 70
                                  ? 'text-emerald-700'
                                  : 'text-rose-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {t.score !== null
                              ? `${t.score}/100`
                              : t.statusLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
