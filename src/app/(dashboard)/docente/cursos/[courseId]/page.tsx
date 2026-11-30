'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Copy,
  Check,
  Plus,
  Clock,
  Video,
  FileCheck2,
  ChevronRight,
  Loader2,
  KeyRound,
  Layers,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { RubricBuilderCopilot } from '@/components/docente/RubricBuilderCopilot';
import type {
  RubricCriterionInput,
  RubricCopilotResponse,
} from '@/lib/ai/schemas';

interface CourseUnit {
  id: string;
  unit_number: number;
  title: string;
  description: string | null;
}

interface SubmissionSummary {
  id: string;
  student_id: string;
  status: string;
  submitted_at: string | null;
  profiles?: {
    full_name: string;
    email: string;
  };
  ai_evaluations?: {
    ai_suggested_score: number;
    final_score: number | null;
    integrity_risk: 'bajo' | 'medio' | 'alto';
    max_peer_similarity_pct: number;
    is_published_to_student: boolean;
  } | null;
}

interface AssignmentItem {
  id: string;
  unit_id: string;
  title: string;
  description: string;
  due_at: string;
  sync_session_url: string | null;
  is_published: boolean;
  rubric_criteria: Array<{
    id: string;
    title: string;
    weight_percentage: number;
  }>;
  submissions: SubmissionSummary[];
}

export default function DocenteCourseDetailPage() {
  const params = useParams<{ courseId: string }>();
  const courseId = params?.courseId;
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();

  const [course, setCourse] = useState<{
    id: string;
    title: string;
    description: string | null;
    invite_code: string;
    academic_period: string;
  } | null>(null);

  const [units, setUnits] = useState<CourseUnit[]>([]);
  const [selectedUnitNumber, setSelectedUnitNumber] = useState<number>(1);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Estado para crear nueva tarea con el Constructor de Rúbricas IA
  const [showNewAssignment, setShowNewAssignment] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newDueAt, setNewDueAt] = useState('');
  const [newSyncUrl, setNewSyncUrl] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const loadCourseData = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);

    const { data: courseData, error: courseErr } = await supabase
      .from('courses')
      .select('id, title, description, invite_code, academic_period')
      .eq('id', courseId)
      .single();

    if (courseErr) {
      setCreateError(`Error al cargar la materia: ${courseErr.message}`);
    }
    if (courseData) setCourse(courseData);

    let { data: unitsData, error: unitsErr } = await supabase
      .from('course_units')
      .select('id, unit_number, title, description')
      .eq('course_id', courseId)
      .order('unit_number', { ascending: true });

    if (unitsErr) {
      setCreateError(`Error al cargar las unidades: ${unitsErr.message}`);
    }

    // Si por alguna razón el curso no tenía sus 5 unidades inicializadas, las creamos automáticamente
    if (!unitsErr && (!unitsData || unitsData.length === 0)) {
      const defaultUnits = [1, 2, 3, 4, 5].map((u) => ({
        course_id: courseId,
        unit_number: u,
        title: `Unidad ${u}`,
      }));
      const { data: insertedUnits, error: insertUnitsErr } = await supabase
        .from('course_units')
        .upsert(defaultUnits, { onConflict: 'course_id,unit_number' })
        .select('id, unit_number, title, description')
        .order('unit_number', { ascending: true });

      if (insertUnitsErr) {
        setCreateError(
          `No se pudieron inicializar las unidades del curso: ${insertUnitsErr.message}`
        );
      } else if (insertedUnits) {
        unitsData = insertedUnits;
      }
    }

    if (unitsData && unitsData.length > 0) {
      setUnits(unitsData as CourseUnit[]);

      const unitIds = unitsData.map((u) => u.id);
      // Nota: se especifica ai_evaluations!submission_id para evitar ambigüedad de FKs en PostgREST
      const { data: assignData, error: assignErr } = await supabase
        .from('assignments')
        .select(
          `
          id,
          unit_id,
          title,
          description,
          due_at,
          sync_session_url,
          is_published,
          rubric_criteria (
            id,
            title,
            weight_percentage
          ),
          submissions (
            id,
            student_id,
            status,
            submitted_at,
            profiles:student_id (
              full_name,
              email
            ),
            ai_evaluations!submission_id (
              ai_suggested_score,
              final_score,
              integrity_risk,
              max_peer_similarity_pct,
              is_published_to_student
            )
          )
        `
        )
        .in('unit_id', unitIds)
        .order('due_at', { ascending: true });

      if (assignErr) {
        setCreateError(
          `Error al consultar las asignaciones de la unidad: ${assignErr.message}`
        );
      } else if (assignData) {
        setAssignments(assignData as unknown as AssignmentItem[]);
      }
    }

    setLoading(false);
  }, [courseId, supabase]);

  useEffect(() => {
    loadCourseData();
  }, [loadCourseData]);

  const activeUnit = units.find((u) => u.unit_number === selectedUnitNumber);
  const unitAssignments = assignments.filter(
    (a) => a.unit_id === activeUnit?.id
  );

  const handleCopyCode = async () => {
    if (!course?.invite_code) return;
    await navigator.clipboard.writeText(course.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Guardar la tarea con is_published: true junto con los criterios de la rúbrica validada al 100%
  const handleCreateAssignmentWithRubric = async (
    criteria: RubricCriterionInput[],
    lastAudit: RubricCopilotResponse | null
  ) => {
    setCreateError(null);
    setCreateSuccess(null);

    if (!activeUnit) {
      const msg = `No se encontró la Unidad ${selectedUnitNumber} en la base de datos para esta materia.`;
      setCreateError(msg);
      throw new Error(msg);
    }

    if (!newTitle.trim() || newTitle.trim().length < 3) {
      const msg =
        'El título de la asignación debe tener al menos 3 caracteres.';
      setCreateError(msg);
      throw new Error(msg);
    }

    if (!newDescription.trim()) {
      const msg = 'La descripción e instrucciones de la tarea son obligatorias.';
      setCreateError(msg);
      throw new Error(msg);
    }

    if (!newDueAt) {
      const msg =
        'Debes seleccionar una fecha y hora estricta de cierre para la tarea.';
      setCreateError(msg);
      throw new Error(msg);
    }

    const parsedDueDate = new Date(newDueAt);
    if (Number.isNaN(parsedDueDate.getTime())) {
      const msg = 'La fecha y hora de cierre ingresada no es válida.';
      setCreateError(msg);
      throw new Error(msg);
    }

    if (!criteria || criteria.length === 0) {
      const msg =
        'La rúbrica debe contener al menos un criterio de evaluación.';
      setCreateError(msg);
      throw new Error(msg);
    }

    const invalidCriterion = criteria.find(
      (c) => !c.title.trim() || !c.description.trim()
    );
    if (invalidCriterion) {
      const msg =
        'Todos los criterios de la rúbrica deben tener Nombre y Descripción completos.';
      setCreateError(msg);
      throw new Error(msg);
    }

    // 1. Insertar la asignación con is_published: true por defecto
    const { data: createdAssignment, error: assignErr } = await supabase
      .from('assignments')
      .insert({
        unit_id: activeUnit.id,
        title: newTitle.trim(),
        description: newDescription.trim(),
        due_at: parsedDueDate.toISOString(),
        sync_session_url: newSyncUrl.trim() || null,
        rubric_ai_audit: lastAudit || {},
        is_published: true,
      })
      .select()
      .single();

    if (assignErr || !createdAssignment) {
      const msg = `Error de Supabase al crear la tarea: ${
        assignErr?.message || 'No se devolvió el registro creado.'
      }`;
      setCreateError(msg);
      throw new Error(msg);
    }

    // 2. Insertar los criterios en rubric_criteria enlazados al assignment_id recién creado
    const criteriaRows = criteria.map((c, index) => ({
      assignment_id: createdAssignment.id,
      position: index + 1,
      title: c.title.trim(),
      description: c.description.trim(),
      weight_percentage: Number(c.weight_percentage),
      cognitive_traceability_hint: c.cognitive_traceability_hint?.trim() || null,
    }));

    const { data: insertedCriteria, error: critErr } = await supabase
      .from('rubric_criteria')
      .insert(criteriaRows)
      .select('id, title, weight_percentage');

    if (critErr) {
      const msg = `Error de Supabase al guardar los criterios de la rúbrica: ${critErr.message}`;
      setCreateError(msg);
      throw new Error(msg);
    }

    // 3. Actualizar inmediatamente el estado en memoria + recargar de Supabase + router.refresh()
    const newlyCreatedItem: AssignmentItem = {
      id: createdAssignment.id,
      unit_id: createdAssignment.unit_id,
      title: createdAssignment.title,
      description: createdAssignment.description,
      due_at: createdAssignment.due_at,
      sync_session_url: createdAssignment.sync_session_url,
      is_published: true,
      rubric_criteria: insertedCriteria || [],
      submissions: [],
    };

    setAssignments((prev) =>
      [...prev, newlyCreatedItem].sort(
        (a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime()
      )
    );

    setNewTitle('');
    setNewDescription('');
    setNewDueAt('');
    setNewSyncUrl('');
    setShowNewAssignment(false);
    setCreateSuccess(
      `¡Tarea "${createdAssignment.title}" publicada con éxito en la Unidad ${selectedUnitNumber}!`
    );

    await loadCourseData();
    router.refresh();
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-36 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-14 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="space-y-4">
          <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabecera de la Materia + Código de Invitación de 6 Caracteres */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Materia • Periodo {course?.academic_period}
            </span>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {course?.title}
            </h1>
            {course?.description && (
              <p className="mt-1 text-sm text-slate-500">
                {course.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                Código de Invitación (6 chars)
              </span>
              <div className="mt-0.5 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-indigo-600" />
                <span className="font-mono text-base font-extrabold tracking-widest text-indigo-950">
                  {course?.invite_code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="rounded-md bg-white px-2 py-1 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-100"
                >
                  {copied ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <Check className="h-3.5 w-3.5" /> Copiado
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Copy className="h-3.5 w-3.5" /> Copiar
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Pestañas de Unidades (1, 2, 3, 4 y 5) */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto border-t border-slate-100 pt-4">
          {[1, 2, 3, 4, 5].map((num) => {
            const isSelected = selectedUnitNumber === num;
            return (
              <button
                key={num}
                type="button"
                onClick={() => {
                  setSelectedUnitNumber(num);
                  setShowNewAssignment(false);
                  setCreateError(null);
                  setCreateSuccess(null);
                }}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Layers className="h-4 w-4" />
                Unidad {num}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mensajes de Éxito o Error Global en la Unidad */}
      {createSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 sm:text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{createSuccess}</span>
        </div>
      )}

      {createError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 sm:text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{createError}</span>
        </div>
      )}

      {/* Barra de Acción de la Unidad Seleccionada */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Asignaciones de la Unidad {selectedUnitNumber}
          </h2>
          <p className="text-xs text-slate-500">
            Cada tarea cuenta con cierre estricto, rúbrica blindada por Gemini 3.8 Flash y pipeline de evaluación en 4 pasos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowNewAssignment((prev) => !prev);
            setCreateError(null);
            setCreateSuccess(null);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          {showNewAssignment
            ? 'Cerrar Creador de Tarea'
            : `Crear Tarea en Unidad ${selectedUnitNumber}`}
        </button>
      </div>

      {/* Creador de Asignación + Constructor de Rúbricas con Copiloto IA */}
      {showNewAssignment && (
        <div className="space-y-6 rounded-2xl border border-indigo-200 bg-slate-50/70 p-4 sm:p-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
            <h3 className="text-base font-bold text-slate-900">
              1. Datos Generales y Fecha/Hora Estricta de Cierre
            </h3>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Título de la Asignación *
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ej. Implementación de Árbol Binario de Búsqueda con Casos Propios"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Fecha y Hora Estricta de Cierre *
                </label>
                <input
                  type="datetime-local"
                  value={newDueAt}
                  onChange={(e) => setNewDueAt(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Enlace Opcional a Sesión Síncrona Externa (Meet / Zoom / Teams)
                </label>
                <input
                  type="url"
                  value={newSyncUrl}
                  onChange={(e) => setNewSyncUrl(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Instrucciones y Contexto de la Tarea *
                </label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Especifica el problema a resolver, restricciones vistas en clase y archivos esperados..."
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 2. Constructor de Rúbricas con Copiloto IA */}
          <RubricBuilderCopilot
            courseTitle={course?.title || 'Materia Universitaria'}
            unitNumber={selectedUnitNumber}
            assignmentTitle={newTitle}
            assignmentDescription={newDescription}
            onSaveRubric={handleCreateAssignmentWithRubric}
          />
        </div>
      )}

      {/* Lista de Tareas y Entregas de la Unidad */}
      {unitAssignments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileCheck2 className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            No hay tareas registradas en la Unidad {selectedUnitNumber}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Crea una tarea con el Copiloto de Rúbricas para habilitar entregas de alumnos.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {unitAssignments.map((assignment) => (
            <div
              key={assignment.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      {assignment.title}
                    </h3>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                      Publicada
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {assignment.description}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                      <Clock className="h-3.5 w-3.5 text-slate-500" />
                      Cierre estricto:{' '}
                      {new Date(assignment.due_at).toLocaleString()}
                    </span>

                    {assignment.sync_session_url && (
                      <a
                        href={assignment.sync_session_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Video className="h-3.5 w-3.5" />
                        Sesión Síncrona
                      </a>
                    )}
                  </div>
                </div>

                {/* Chips de Rúbrica */}
                <div className="flex flex-wrap gap-1.5">
                  {assignment.rubric_criteria?.map((rc) => (
                    <span
                      key={rc.id}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {rc.title} ({rc.weight_percentage}%)
                    </span>
                  ))}
                </div>
              </div>

              {/* Tabla / Tarjetas de Entregas de Alumnos para Revisión Human-in-the-Loop */}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Entregas Recibidas ({assignment.submissions?.length || 0})
                  </h4>

                  <Link
                    href={`/docente/cursos/${courseId}/tareas/${assignment.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Abrir Tabla de Entregas y Evaluador de Tarea
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {!assignment.submissions ||
                assignment.submissions.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-400">
                    Aún no hay entregas de alumnos para esta asignación.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {assignment.submissions.map((sub) => {
                      const evalRow = Array.isArray(sub.ai_evaluations)
                        ? sub.ai_evaluations[0]
                        : sub.ai_evaluations;

                      return (
                        <div
                          key={sub.id}
                          className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {sub.profiles?.full_name || 'Alumno Inscrito'}
                            </p>
                            <p className="text-xs text-slate-500">
                              Estado:{' '}
                              <span className="font-semibold capitalize text-indigo-700">
                                {sub.status.replace('_', ' ')}
                              </span>
                              {sub.submitted_at &&
                                ` • Entregado: ${new Date(
                                  sub.submitted_at
                                ).toLocaleString()}`}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {evalRow && (
                              <>
                                <span
                                  className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                                    evalRow.integrity_risk === 'bajo'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : evalRow.integrity_risk === 'medio'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  Riesgo IA: {evalRow.integrity_risk}
                                </span>

                                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                                  Similitud: {evalRow.max_peer_similarity_pct}%
                                </span>

                                <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
                                  {evalRow.is_published_to_student
                                    ? `Publicado: ${evalRow.final_score}/100`
                                    : `Sugerido IA: ${evalRow.ai_suggested_score}/100`}
                                </span>
                              </>
                            )}

                            <Link
                              href={`/docente/cursos/${courseId}/tareas/${assignment.id}/revision/${sub.id}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Revisar (Human-in-the-Loop)
                              <ChevronRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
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
