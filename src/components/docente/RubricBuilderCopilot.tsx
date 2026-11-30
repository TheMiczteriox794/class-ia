'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Wand2,
  Scale,
  ArrowRight,
  Loader2,
  BrainCircuit,
  Library,
  BookmarkPlus,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type {
  RubricCriterionInput,
  RubricCopilotResponse,
} from '@/lib/ai/schemas';

interface RubricBuilderCopilotProps {
  courseTitle: string;
  unitNumber: number;
  assignmentTitle: string;
  assignmentDescription: string;
  initialCriteria?: RubricCriterionInput[];
  onSaveRubric?: (
    criteria: RubricCriterionInput[],
    lastAudit: RubricCopilotResponse | null
  ) => Promise<void>;
}

export function RubricBuilderCopilot({
  courseTitle,
  unitNumber,
  assignmentTitle,
  assignmentDescription,
  initialCriteria = [
    {
      id: 'crit-1',
      title: 'Diseño de la Solución y Estructura Lógica',
      description:
        'El alumno descompone el problema en módulos claros y justifica por qué eligió estructuras de datos específicas frente a alternativas.',
      weight_percentage: 40,
      cognitive_traceability_hint:
        'Debe incluir un comentario comparando su solución con el ejemplo visto en la sesión síncrona.',
    },
    {
      id: 'crit-2',
      title: 'Implementación Funcional y Casos Borde',
      description:
        'El código o desarrollo resuelve el problema principal y valida al menos 2 casos límite propuestos por el propio estudiante.',
      weight_percentage: 40,
      cognitive_traceability_hint:
        'Los casos de prueba deben usar datos creados por el alumno, no los del enunciado.',
    },
    {
      id: 'crit-3',
      title: 'Reflexión Metacognitiva y Fuentes',
      description:
        'Documenta errores encontrados durante el desarrollo, cómo los depuró y declara explícitamente cualquier herramienta de apoyo.',
      weight_percentage: 20,
      cognitive_traceability_hint:
        'Bitácora breve de al menos un obstáculo real superado durante la práctica.',
    },
  ],
  onSaveRubric,
}: RubricBuilderCopilotProps) {
  const [criteria, setCriteria] =
    useState<RubricCriterionInput[]>(initialCriteria);
  const [teacherInstruction, setTeacherInstruction] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [copilotAudit, setCopilotAudit] =
    useState<RubricCopilotResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bankMsg, setBankMsg] = useState<string | null>(null);
  const [savedTemplates, setSavedTemplates] = useState<
    Array<{ id: string; title: string; criteria: RubricCriterionInput[] }>
  >([]);
  const supabase = createSupabaseBrowserClient();

  useEffect(() => {
    async function fetchBankTemplates() {
      const { data } = await supabase
        .from('rubric_templates')
        .select('id, title, criteria')
        .order('created_at', { ascending: false })
        .limit(20);
      if (data) {
        setSavedTemplates(
          data as Array<{
            id: string;
            title: string;
            criteria: RubricCriterionInput[];
          }>
        );
      }
    }
    fetchBankTemplates();
  }, [supabase]);

  const handleSaveToBank = async () => {
    setErrorMsg(null);
    setBankMsg(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const tplTitle =
      assignmentTitle.trim() || `Plantilla ${courseTitle} (U${unitNumber})`;
    const { data, error } = await supabase
      .from('rubric_templates')
      .insert({
        teacher_id: user.id,
        title: tplTitle,
        category: courseTitle || 'Ingeniería y Programación',
        description: assignmentDescription || null,
        criteria,
        is_shared_institutional: true,
      })
      .select('id, title, criteria')
      .single();

    if (!error && data) {
      setSavedTemplates((prev) => [
        data as {
          id: string;
          title: string;
          criteria: RubricCriterionInput[];
        },
        ...prev,
      ]);
      setBankMsg(`¡Rúbrica "${tplTitle}" guardada en tu Banco Reutilizable!`);
    }
  };

  const handleImportTemplate = (templateId: string) => {
    const found = savedTemplates.find((t) => t.id === templateId);
    if (!found || !Array.isArray(found.criteria)) return;
    setCriteria(
      found.criteria.map((c, idx) => ({
        ...c,
        id: `tpl-${Date.now()}-${idx}`,
      }))
    );
    setBankMsg(`Plantilla "${found.title}" importada con éxito.`);
  };

  // Cálculo reactivo del porcentaje total
  const totalWeight = useMemo(() => {
    return Number(
      criteria
        .reduce((acc, item) => acc + (Number(item.weight_percentage) || 0), 0)
        .toFixed(2)
    );
  }, [criteria]);

  const isWeightValid = Math.abs(totalWeight - 100) < 0.01;

  // Agregar nuevo criterio
  const handleAddCriterion = () => {
    const remaining = Math.max(5, Number((100 - totalWeight).toFixed(2)));
    setCriteria((prev) => [
      ...prev,
      {
        id: `crit-${Date.now()}`,
        title: '',
        description: '',
        weight_percentage: remaining <= 100 ? remaining : 10,
        cognitive_traceability_hint: '',
      },
    ]);
  };

  // Eliminar criterio
  const handleRemoveCriterion = (index: number) => {
    setCriteria((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Actualizar campo de un criterio
  const handleUpdateCriterion = <K extends keyof RubricCriterionInput>(
    index: number,
    field: K,
    value: RubricCriterionInput[K]
  ) => {
    setCriteria((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      )
    );
  };

  // Normalizar porcentajes automáticamente para que sumen 100%
  const handleNormalizeWeights = () => {
    if (criteria.length === 0) return;
    if (totalWeight <= 0) {
      const equalShare = Number((100 / criteria.length).toFixed(2));
      setCriteria((prev) =>
        prev.map((c, i) => ({
          ...c,
          weight_percentage:
            i === prev.length - 1
              ? Number((100 - equalShare * (prev.length - 1)).toFixed(2))
              : equalShare,
        }))
      );
      return;
    }

    let runningSum = 0;
    setCriteria((prev) =>
      prev.map((c, i) => {
        if (i === prev.length - 1) {
          return {
            ...c,
            weight_percentage: Number((100 - runningSum).toFixed(2)),
          };
        }
        const normalized = Number(
          ((c.weight_percentage / totalWeight) * 100).toFixed(2)
        );
        runningSum += normalized;
        return { ...c, weight_percentage: normalized };
      })
    );
  };

  // Invocar al Copiloto IA (Gemini 3.8 Flash)
  const runCopilot = async (
    mode: 'generate' | 'audit' | 'harden_anti_ai'
  ) => {
    if (!assignmentTitle.trim() || !assignmentDescription.trim()) {
      setErrorMsg(
        'Completa primero el título y la descripción de la tarea para que el Copiloto IA analice el contexto.'
      );
      return;
    }

    setErrorMsg(null);
    setIsAnalyzing(true);

    try {
      const response = await fetch('/api/ai/rubric-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseTitle,
          unitNumber,
          assignmentTitle,
          assignmentDescription,
          mode,
          currentCriteria: criteria,
          teacherInstruction: teacherInstruction.trim() || undefined,
        }),
      });

      const text = await response.text();
      let result: {
        success?: boolean;
        error?: string;
        data?: RubricCopilotResponse;
      } | null = null;

      try {
        result = text ? JSON.parse(text) : null;
      } catch {
        throw new Error(
          !response.ok
            ? `El servidor devolvió un error (${response.status}): ${text.slice(0, 140) || 'Respuesta inválida'}.`
            : 'La respuesta del Copiloto de Rúbricas no contiene un JSON válido.'
        );
      }

      if (!response.ok || !result?.success || !result?.data) {
        throw new Error(
          result?.error || 'Error al consultar el Copiloto de Rúbricas.'
        );
      }

      setCopilotAudit(result.data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Error inesperado con la IA.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Aplicar la rúbrica optimizada propuesta por la IA en 1 clic
  const handleApplySuggestedRubric = () => {
    if (!copilotAudit?.improved_criteria) return;
    setCriteria(
      copilotAudit.improved_criteria.map((c, idx) => ({
        id: `ai-crit-${Date.now()}-${idx}`,
        title: c.title,
        description: c.description,
        weight_percentage: c.weight_percentage,
        cognitive_traceability_hint: c.cognitive_traceability_hint,
      }))
    );
  };

  const handleSave = async () => {
    setErrorMsg(null);
    if (!isWeightValid) {
      setErrorMsg(
        `La suma de las ponderaciones debe ser exactamente 100% (actual: ${totalWeight}%).`
      );
      return;
    }
    if (!onSaveRubric) return;
    setIsSaving(true);
    try {
      await onSaveRubric(criteria, copilotAudit);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la tarea y su rúbrica en Supabase.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Cabecera e Indicador de Ponderación 100% (Mobile-First) */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <BrainCircuit className="h-3.5 w-3.5" />
              Unidad {unitNumber} • Constructor de Rúbricas con Copiloto IA
            </span>
            <h2 className="mt-2 text-lg font-bold text-slate-900 sm:text-xl">
              Criterios de Evaluación y Trazabilidad Cognitiva
            </h2>
            <p className="text-sm text-slate-500">
              Define qué se evaluará o pide a Gemini 3.8 Flash que audite la
              ambigüedad y blinde la tarea contra copias genéricas.
            </p>
          </div>

          {/* Medidor reactivo de 100% */}
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-slate-500" />
              <span className="text-xs font-medium text-slate-600">
                Ponderación Total:
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-sm font-bold ${
                  isWeightValid
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {isWeightValid ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                )}
                {totalWeight}% / 100%
              </span>
            </div>

            {!isWeightValid && criteria.length > 0 && (
              <button
                type="button"
                onClick={handleNormalizeWeights}
                className="rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-indigo-600 shadow-sm ring-1 ring-slate-200 hover:bg-indigo-50"
              >
                Ajustar a 100%
              </button>
            )}
          </div>
        </div>

        {/* Barra de Acciones del Copiloto IA */}
        <div className="mt-5 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-violet-50/50 to-slate-50 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex-1">
              <label
                htmlFor="copilot-instruction"
                className="block text-xs font-semibold uppercase tracking-wider text-indigo-900"
              >
                Instrucción opcional para el Copiloto IA
              </label>
              <input
                id="copilot-instruction"
                type="text"
                value={teacherInstruction}
                onChange={(e) => setTeacherInstruction(e.target.value)}
                placeholder="Ej. Enfócate en complejidad algorítmica O(n) y exige pruebas con datos reales locales..."
                className="mt-1.5 w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 lg:pt-5">
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => runCopilot('audit')}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 sm:flex-none sm:text-sm"
              >
                {isAnalyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Auditar Rúbrica
              </button>

              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => runCopilot('harden_anti_ai')}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 sm:flex-none sm:text-sm"
              >
                <ShieldAlert className="h-4 w-4 text-indigo-600" />
                Blindar Anti-Plagio IA
              </button>

              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => runCopilot('generate')}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:flex-none sm:text-sm"
              >
                <Wand2 className="h-4 w-4 text-violet-600" />
                Generar desde Cero
              </button>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {bankMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{bankMsg}</span>
          </div>
        )}

        {/* Barra de Integración con el Banco Reutilizable de Rúbricas */}
        <div className="mt-4 flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Library className="h-4 w-4 text-indigo-600" />
            <span>Banco Reutilizable de Rúbricas:</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {savedTemplates.length > 0 && (
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) handleImportTemplate(e.target.value);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
              >
                <option value="" disabled>
                  Importar plantilla guardada ({savedTemplates.length})...
                </option>
                {savedTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={handleSaveToBank}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Guardar en mi Banco
            </button>
          </div>
        </div>

        {/* Lista de Criterios (Tarjetas Responsivas en Móvil / Tabla Estructurada en Desktop) */}
        <div className="mt-6 space-y-4">
          {criteria.map((criterion, index) => (
            <div
              key={criterion.id || index}
              className="group rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-indigo-200 hover:bg-white"
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                {/* Nombre del criterio */}
                <div className="md:col-span-4">
                  <label className="block text-xs font-semibold text-slate-600">
                    Criterio #{index + 1} (Nombre)
                  </label>
                  <input
                    type="text"
                    value={criterion.title}
                    onChange={(e) =>
                      handleUpdateCriterion(index, 'title', e.target.value)
                    }
                    placeholder="Ej. Análisis de Complejidad..."
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {/* Descripción del criterio */}
                <div className="md:col-span-6">
                  <label className="block text-xs font-semibold text-slate-600">
                    Descripción y Evidencia Esperada
                  </label>
                  <textarea
                    rows={2}
                    value={criterion.description}
                    onChange={(e) =>
                      handleUpdateCriterion(
                        index,
                        'description',
                        e.target.value
                      )
                    }
                    placeholder="Describe de forma medible qué debe demostrar el alumno..."
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {/* Ponderación (%) y Eliminar */}
                <div className="flex items-start justify-between gap-2 md:col-span-2">
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-600">
                      Peso (%)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      step={1}
                      value={criterion.weight_percentage}
                      onChange={(e) =>
                        handleUpdateCriterion(
                          index,
                          'weight_percentage',
                          Number(e.target.value)
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-center text-sm font-bold text-indigo-700 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveCriterion(index)}
                    title="Eliminar criterio"
                    className="mt-6 rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Anclaje de Trazabilidad Cognitiva */}
              <div className="mt-3">
                <label className="block text-xs font-medium text-indigo-700">
                  Anclaje de Trazabilidad Cognitiva (Evidencia anti-copia genérica):
                </label>
                <input
                  type="text"
                  value={criterion.cognitive_traceability_hint || ''}
                  onChange={(e) =>
                    handleUpdateCriterion(
                      index,
                      'cognitive_traceability_hint',
                      e.target.value
                    )
                  }
                  placeholder="Ej. El alumno debe justificar su diseño con un caso propio o referencia a la discusión en clase..."
                  className="mt-1 w-full rounded-lg border border-indigo-100 bg-indigo-50/40 px-3 py-1.5 text-xs text-slate-700 focus:border-indigo-400 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Botones inferiores: Añadir criterio y Guardar */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={handleAddCriterion}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-600"
          >
            <Plus className="h-4 w-4" />
            Añadir Criterio Manualmente
          </button>

          {onSaveRubric && (
            <button
              type="button"
              disabled={!isWeightValid || isSaving}
              onClick={handleSave}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Guardar Rúbrica Definitiva
            </button>
          )}
        </div>
      </div>

      {/* Panel de Diagnóstico Crítico del Copiloto IA */}
      {copilotAudit && (
        <div className="rounded-xl border border-indigo-200 bg-white p-4 shadow-md sm:p-6">
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Dictamen del Copiloto Pedagógico IA
              </span>
              <h3 className="text-lg font-bold text-slate-900">
                Auditoría de Claridad y Resistencia a Delegación Intelectual
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800">
                Calidad Rúbrica: {copilotAudit.overall_quality_score}/100
              </span>
              <span
                className={`rounded-lg px-3 py-1 text-xs font-bold uppercase ${
                  copilotAudit.ai_delegation_vulnerability === 'baja'
                    ? 'bg-emerald-100 text-emerald-800'
                    : copilotAudit.ai_delegation_vulnerability === 'media'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                Vulnerabilidad a IA Genérica:{' '}
                {copilotAudit.ai_delegation_vulnerability}
              </span>
            </div>
          </div>

          {/* Advertencias críticas detectadas */}
          {copilotAudit.critical_warnings.length > 0 && (
            <div className="mt-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Observaciones Críticas a tu Rúbrica Actual
              </h4>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {copilotAudit.critical_warnings.map((warn, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-900">
                        {warn.criterion_title}
                      </span>
                      <span className="rounded bg-amber-200/70 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-900">
                        {warn.issue_type.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-amber-950">
                      <strong>Diagnóstico:</strong> {warn.critique}
                    </p>
                    <p className="mt-1 text-xs text-emerald-900">
                      <strong>Cómo blindarlo:</strong> {warn.actionable_fix}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Estrategias anti-plagio recomendadas */}
          <div className="mt-5 rounded-lg bg-slate-50 p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Recomendaciones para Blindar la Tarea contra Copias Genéricas
            </h4>
            <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-slate-600 sm:text-sm">
              {copilotAudit.anti_plagiarism_strategies.map((strategy, i) => (
                <li key={i}>{strategy}</li>
              ))}
            </ul>
          </div>

          {/* Propuesta de Criterios Optimizados por la IA (Suman 100%) */}
          <div className="mt-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h4 className="text-sm font-bold text-slate-900">
                Propuesta de Rúbrica Optimizada por IA (Suma verificada: 100%)
              </h4>
              <button
                type="button"
                onClick={handleApplySuggestedRubric}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 sm:text-sm"
              >
                Reemplazar con Rúbrica Optimizada
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {copilotAudit.improved_criteria.map((item, idx) => (
                <div
                  key={idx}
                  className="flex flex-col justify-between gap-2 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 text-sm">
                        {item.title}
                      </span>
                      <span className="rounded bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-800">
                        {item.weight_percentage}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{item.description}</p>
                    <p className="text-xs font-medium text-indigo-700">
                      Trazabilidad: {item.cognitive_traceability_hint}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
