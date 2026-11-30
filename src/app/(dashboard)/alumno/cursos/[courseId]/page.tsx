'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Layers,
  Clock,
  Video,
  CheckCircle2,
  AlertCircle,
  FileEdit,
  Loader2,
  Award,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface UnitRow {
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
  submissions: Array<{
    id: string;
    status: 'borrador' | 'entregado' | 'evaluando_ia' | 'revision_docente' | 'publicado';
    submitted_at: string | null;
    ai_evaluations?: {
      final_score: number | null;
      is_published_to_student: boolean;
    } | null;
  }>;
}

export default function AlumnoCourseDetailPage() {
  const params = useParams<{ courseId: string }>();
  const courseId = params?.courseId;
  const supabase = createSupabaseBrowserClient();

  const [courseTitle, setCourseTitle] = useState('');
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [selectedUnit, setSelectedUnit] = useState<number>(1);
  const [assignments, setAssignments] = useState<StudentAssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadStudentCourseView = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);

    const { data: cData } = await supabase
      .from('courses')
      .select('title')
      .eq('id', courseId)
      .single();

    if (cData) setCourseTitle(cData.title);

    const { data: uData } = await supabase
      .from('course_units')
      .select('id, unit_number, title')
      .eq('course_id', courseId)
      .order('unit_number', { ascending: true });

    if (uData && uData.length > 0) {
      setUnits(uData as UnitRow[]);
      const unitIds = uData.map((u) => u.id);

      const { data: aData } = await supabase
        .from('assignments')
        .select(
          `
          id,
          unit_id,
          title,
          description,
          due_at,
          sync_session_url,
          submissions (
            id,
            status,
            submitted_at,
            ai_evaluations!submission_id (
              final_score,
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

    setLoading(false);
  }, [courseId, supabase]);

  useEffect(() => {
    loadStudentCourseView();
  }, [loadStudentCourseView]);

  const activeUnit = units.find((u) => u.unit_number === selectedUnit);
  const unitAssignments = assignments.filter(
    (a) => a.unit_id === activeUnit?.id
  );

  // Calcula la etiqueta de estado visible para el alumno: Pendiente, Entregado o Calificado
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
        label: 'Entregado',
        style: 'bg-indigo-100 text-indigo-800',
        icon: CheckCircle2,
      };
    }

    return {
      label: 'Pendiente',
      style: 'bg-amber-100 text-amber-800',
      icon: AlertCircle,
    };
  };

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
      {/* Cabecera y Selector de Unidades 1 a 5 */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
          Curso Inscrito
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          {courseTitle}
        </h1>

        <div className="mt-5 flex items-center gap-2 overflow-x-auto border-t border-slate-100 pt-4">
          {[1, 2, 3, 4, 5].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => setSelectedUnit(num)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                selectedUnit === num
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Layers className="h-4 w-4" />
              Unidad {num}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de Tareas de la Unidad */}
      <div className="space-y-4">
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
                      Cierre: {new Date(assignment.due_at).toLocaleString()}
                    </span>
                  </div>

                  <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                    {assignment.title}
                  </h2>
                  <p className="text-xs text-slate-600 sm:text-sm">
                    {assignment.description}
                  </p>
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
    </div>
  );
}
