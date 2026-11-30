'use client';

import React, { useState, useMemo } from 'react';
import {
  BookOpenCheck,
  Scale,
  Save,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Layers,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export interface FramingUnitItem {
  id: string;
  unit_number: number;
  title: string;
  specific_competency?: string | null;
  weight_percentage?: number | null;
  syllabus_topics?: string | null;
}

interface CourseSyllabusFramingProps {
  courseTitle: string;
  courseCode?: string;
  groupName?: string;
  units: FramingUnitItem[];
  readOnly?: boolean;
  onSaved?: () => Promise<void>;
}

export function CourseSyllabusFraming({
  courseTitle,
  courseCode = 'SCD-1008',
  groupName = '1SA',
  units,
  readOnly = false,
  onSaved,
}: CourseSyllabusFramingProps) {
  const supabase = createSupabaseBrowserClient();

  const [editableUnits, setEditableUnits] = useState<
    Array<{
      id: string;
      unit_number: number;
      title: string;
      specific_competency: string;
      weight_percentage: number;
      syllabus_topics: string;
    }>
  >(() =>
    units
      .slice()
      .sort((a, b) => a.unit_number - b.unit_number)
      .map((u) => ({
        id: u.id,
        unit_number: u.unit_number,
        title: u.title || `Unidad ${u.unit_number}`,
        specific_competency:
          u.specific_competency ||
          `Desarrolla soluciones aplicando las competencias técnicas de la Unidad ${u.unit_number}.`,
        weight_percentage:
          typeof u.weight_percentage === 'number' ? u.weight_percentage : 20,
        syllabus_topics:
          u.syllabus_topics ||
          `1. Fundamentos teóricos de la Unidad ${u.unit_number}\n2. Desarrollo práctico y estudio de casos\n3. Evaluación de evidencia por competencias`,
      }))
  );

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const totalWeight = useMemo(() => {
    return editableUnits.reduce(
      (sum, u) => sum + (Number(u.weight_percentage) || 0),
      0
    );
  }, [editableUnits]);

  const isValid100 = totalWeight === 100;

  const handleFieldChange = (
    index: number,
    field:
      | 'title'
      | 'specific_competency'
      | 'weight_percentage'
      | 'syllabus_topics',
    value: string | number
  ) => {
    setEditableUnits((prev) =>
      prev.map((u, idx) => (idx === index ? { ...u, [field]: value } : u))
    );
  };

  const handleEqualizeWeights = () => {
    setEditableUnits((prev) =>
      prev.map((u) => ({ ...u, weight_percentage: 20 }))
    );
  };

  const handleSaveFraming = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;

    if (!isValid100) {
      setFeedback({
        type: 'error',
        text: `La suma de la ponderación de las 5 unidades debe ser exactamente 100% (actual: ${totalWeight}%).`,
      });
      return;
    }

    setSaving(true);
    setFeedback(null);

    try {
      for (const u of editableUnits) {
        const { error } = await supabase
          .from('course_units')
          .update({
            title: u.title.trim() || `Unidad ${u.unit_number}`,
            specific_competency: u.specific_competency.trim(),
            weight_percentage: Number(u.weight_percentage),
            syllabus_topics: u.syllabus_topics.trim(),
          })
          .eq('id', u.id);

        if (error) throw error;
      }

      setFeedback({
        type: 'success',
        text: 'Instrumentación Didáctica y ponderaciones de las Unidades 1 a 5 guardadas exitosamente.',
      });
      await onSaved?.();
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo guardar el encuadre del curso.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSaveFraming}
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      {/* Cabecera Institucional */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600">
            <BookOpenCheck className="h-4 w-4" />
            Instrumentación Didáctica por Competencias • TecNM / ITZ
          </span>
          <h2 className="mt-1 text-lg font-bold text-slate-900">
            Encuadre Oficial de la Asignatura: {courseTitle} ({courseCode} •{' '}
            {groupName})
          </h2>
          <p className="text-xs text-slate-500">
            {readOnly
              ? 'Consulta las competencias específicas, temario y ponderación de cada unidad en tu calificación final.'
              : 'Configura la competencia específica, temario y ponderación porcentual de las Unidades 1 a 5 para la Sábana de Calificaciones.'}
          </p>
        </div>

        {/* Medidor de Suma 100% */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2">
          <Scale className="h-4 w-4 text-slate-500" />
          <span className="text-xs font-semibold text-slate-600">
            Suma Ponderada:
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-xs font-extrabold ${
              isValid100
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {isValid100 ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            {totalWeight}% / 100%
          </span>

          {!readOnly && !isValid100 && (
            <button
              type="button"
              onClick={handleEqualizeWeights}
              className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-600 shadow-sm ring-1 ring-slate-200 hover:bg-indigo-50"
            >
              20% c/u (100%)
            </button>
          )}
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

      {/* Tarjetas de las Unidades 1 a 5 */}
      <div className="space-y-4">
        {editableUnits.map((unit, idx) => (
          <div
            key={unit.id}
            className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-indigo-200 hover:bg-white sm:p-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 items-center gap-2.5">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-xs font-extrabold text-white">
                  U{unit.unit_number}
                </span>
                {readOnly ? (
                  <h3 className="text-base font-bold text-slate-900">
                    {unit.title}
                  </h3>
                ) : (
                  <input
                    type="text"
                    value={unit.title}
                    onChange={(e) =>
                      handleFieldChange(idx, 'title', e.target.value)
                    }
                    placeholder={`Título de la Unidad ${unit.unit_number}`}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                )}
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center">
                <span className="text-xs font-bold text-slate-600">
                  Ponderación en Nota Final:
                </span>
                {readOnly ? (
                  <span className="rounded-lg bg-indigo-100 px-3 py-1 font-mono text-xs font-extrabold text-indigo-800">
                    {unit.weight_percentage}%
                  </span>
                ) : (
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={unit.weight_percentage}
                      onChange={(e) =>
                        handleFieldChange(
                          idx,
                          'weight_percentage',
                          Number(e.target.value)
                        )
                      }
                      className="w-20 rounded-xl border border-indigo-200 bg-white px-2.5 py-1 text-center font-mono text-sm font-extrabold text-indigo-700 focus:border-indigo-500 focus:outline-none"
                    />
                    <span className="text-xs font-bold text-slate-600">%</span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Competencia Específica de la Unidad {unit.unit_number}
                </label>
                {readOnly ? (
                  <p className="mt-1.5 rounded-xl border border-slate-200/80 bg-white p-3 text-xs leading-relaxed text-slate-700">
                    {unit.specific_competency}
                  </p>
                ) : (
                  <textarea
                    rows={3}
                    value={unit.specific_competency}
                    onChange={(e) =>
                      handleFieldChange(
                        idx,
                        'specific_competency',
                        e.target.value
                      )
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-800 focus:border-indigo-500 focus:outline-none"
                  />
                )}
              </div>

              <div>
                <label className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <Layers className="h-3.5 w-3.5 text-indigo-600" />
                  Temario / Subtemas Clave (Base para Quizzes IA)
                </label>
                {readOnly ? (
                  <p className="mt-1.5 whitespace-pre-line rounded-xl border border-slate-200/80 bg-white p-3 font-mono text-xs leading-relaxed text-slate-700">
                    {unit.syllabus_topics}
                  </p>
                ) : (
                  <textarea
                    rows={3}
                    value={unit.syllabus_topics}
                    onChange={(e) =>
                      handleFieldChange(idx, 'syllabus_topics', e.target.value)
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-indigo-500 focus:outline-none"
                  />
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {!readOnly && (
        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving || !isValid100}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 sm:text-sm"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Guardar Instrumentación Didáctica (100%)
          </button>
        </div>
      )}
    </form>
  );
}
