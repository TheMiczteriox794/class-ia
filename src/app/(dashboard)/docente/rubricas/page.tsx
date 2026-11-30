'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Library,
  Plus,
  Trash2,
  Copy,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { RubricBuilderCopilot } from '@/components/docente/RubricBuilderCopilot';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import type { RubricCriterionInput } from '@/lib/ai/schemas';

export interface RubricTemplateRow {
  id: string;
  teacher_id: string;
  title: string;
  category: string;
  description: string | null;
  criteria: RubricCriterionInput[];
  is_shared_institutional: boolean;
  created_at: string;
}

const RUBRIC_CATEGORIES = [
  'Programación y Algoritmos',
  'Ingeniería de Software y Arquitectura',
  'Bases de Datos y SQL',
  'Redes y Ciberseguridad',
  'Matemáticas y Ciencias Básicas',
  'Investigación y Reporte Técnico',
];

export default function BancoRubricasDocentePage() {
  const supabase = createSupabaseBrowserClient();

  const [templates, setTemplates] = useState<RubricTemplateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreator, setShowCreator] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(RUBRIC_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [isShared, setIsShared] = useState(true);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('rubric_templates')
      .select('*')
      .order('created_at', { ascending: false });

    if (data) {
      setTemplates(data as unknown as RubricTemplateRow[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const handleSaveTemplate = async (criteria: RubricCriterionInput[]) => {
    if (!title.trim()) {
      setFeedback({
        type: 'error',
        text: 'Ingresa un nombre descriptivo para la plantilla de rúbrica.',
      });
      throw new Error('Título requerido');
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Sesión no válida.');

    const { error } = await supabase.from('rubric_templates').insert({
      teacher_id: user.id,
      title: title.trim(),
      category,
      description: description.trim() || null,
      criteria,
      is_shared_institutional: isShared,
    });

    if (error) {
      setFeedback({ type: 'error', text: error.message });
      throw error;
    }

    setTitle('');
    setDescription('');
    setShowCreator(false);
    setFeedback({
      type: 'success',
      text: '¡Plantilla guardada en tu Banco de Rúbricas! Ya puedes importarla en 1 clic desde cualquier tarea.',
    });
    await loadTemplates();
  };

  const handleDuplicateTemplate = async (tpl: RubricTemplateRow) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from('rubric_templates').insert({
      teacher_id: user.id,
      title: `${tpl.title} (Copia)`,
      category: tpl.category,
      description: tpl.description,
      criteria: tpl.criteria,
      is_shared_institutional: tpl.is_shared_institutional,
    });
    await loadTemplates();
  };

  const handleDeleteTemplate = async (id: string) => {
    await supabase.from('rubric_templates').delete().eq('id', id);
    await loadTemplates();
  };

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Portal Docente', href: '/docente' },
          { label: 'Banco Reutilizable de Rúbricas' },
        ]}
      />

      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
            <Library className="h-3.5 w-3.5" />
            Biblioteca Docente • TecNM / ITZ
          </span>
          <h1 className="mt-1.5 text-2xl font-bold text-slate-900">
            Banco Reutilizable de Rúbricas con IA
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Diseña rúbricas blindadas contra plagio una sola vez e impórtalas en 1 clic en cualquiera de tus asignaturas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreator((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          {showCreator ? 'Cerrar Creador' : 'Nueva Plantilla de Rúbrica'}
        </button>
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

      {showCreator && (
        <div className="space-y-5 rounded-2xl border border-indigo-200 bg-slate-50/70 p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Nombre de la Plantilla *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Rúbrica Estándar de Estructuras de Datos en Python"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Academia / Categoría
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900"
              >
                {RUBRIC_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Descripción / Contexto para el Copiloto IA
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe qué tipo de prácticas evalúa esta rúbrica..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>

            <div className="flex items-center pt-5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={isShared}
                  onChange={(e) => setIsShared(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>Compartir en Biblioteca Institucional TecNM</span>
              </label>
            </div>
          </div>

          <RubricBuilderCopilot
            courseTitle={category}
            unitNumber={1}
            assignmentTitle={title || 'Plantilla de Evaluación'}
            assignmentDescription={
              description || 'Evaluación de competencias técnicas y trazabilidad cognitiva.'
            }
            onSaveRubric={async (crit) => {
              await handleSaveTemplate(crit);
            }}
          />
        </div>
      )}

      {/* Catálogo de Plantillas Guardadas */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-52 animate-pulse rounded-2xl bg-slate-200/70"
            />
          ))}
        </div>
      ) : templates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Library className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-base font-bold text-slate-800">
            Tu Banco de Rúbricas está vacío
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Crea una plantilla aquí o guarda cualquier rúbrica directamente desde el creador de tareas de tus materias.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                      {tpl.category}
                    </span>
                    {tpl.is_shared_institutional && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <Sparkles className="h-3 w-3" /> Institucional
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDuplicateTemplate(tpl)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                      title="Duplicar plantilla"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Eliminar plantilla"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <h2 className="mt-2.5 text-base font-bold text-slate-900">
                  {tpl.title}
                </h2>
                {tpl.description && (
                  <p className="mt-1 text-xs text-slate-500">
                    {tpl.description}
                  </p>
                )}

                <div className="mt-3 space-y-1.5">
                  {(tpl.criteria || []).map((c, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs"
                    >
                      <span className="truncate font-semibold text-slate-800">
                        {c.title}
                      </span>
                      <span className="ml-2 shrink-0 font-mono font-extrabold text-indigo-700">
                        {c.weight_percentage}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
