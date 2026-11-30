'use client';

import React, { useMemo } from 'react';
import {
  BarChart3,
  ShieldCheck,
  ShieldAlert,
  Clock,
  AlertTriangle,
  Award,
  Users,
} from 'lucide-react';

interface AnalyticsStudentRow {
  enrollment_id: string;
  student_id: string;
  full_name: string;
  email: string;
  unitScores: Record<number, number | null>;
  generalAverage: number;
  isAccredited: boolean;
  completionPct: number;
  totalCompletedSubmissions: number;
  totalPublishedAssignments: number;
  integrityAlertsCount: number;
}

interface AnalyticsAssignmentRow {
  id: string;
  due_at: string;
  is_published: boolean;
  submissions: Array<{
    id: string;
    status: string;
    submitted_at: string | null;
    attempt_number?: number;
    ai_evaluations?: {
      integrity_risk: 'bajo' | 'medio' | 'alto';
      max_peer_similarity_pct: number;
    } | null;
  }>;
}

interface CourseAnalyticsPanelProps {
  courseTitle: string;
  unitWeights: Record<number, number>;
  gradebookMatrix: AnalyticsStudentRow[];
  assignments: AnalyticsAssignmentRow[];
}

export function CourseAnalyticsPanel({
  courseTitle,
  unitWeights,
  gradebookMatrix,
  assignments,
}: CourseAnalyticsPanelProps) {
  // 1. Promedio grupal por Unidad (U1-U5) y tasa de acreditación
  const unitStats = useMemo(() => {
    return [1, 2, 3, 4, 5].map((uNum) => {
      const scores = gradebookMatrix
        .map((st) => st.unitScores[uNum])
        .filter((val): val is number => val !== null);

      const avg =
        scores.length > 0
          ? Number(
              (scores.reduce((acc, n) => acc + n, 0) / scores.length).toFixed(1)
            )
          : 0;

      const accreditedCount = scores.filter((s) => s >= 70).length;
      const accreditationRate =
        scores.length > 0
          ? Math.round((accreditedCount / scores.length) * 100)
          : 0;

      return {
        unitNumber: uNum,
        weight: unitWeights[uNum] ?? 20,
        averageScore: avg,
        accreditationRate,
        evaluatedStudents: scores.length,
      };
    });
  }, [gradebookMatrix, unitWeights]);

  // 2. Distribución de entregas (A tiempo, Tardías / 2da Oportunidad y Pendientes) + Termómetro de Integridad
  const deliveryAndIntegrityStats = useMemo(() => {
    const publishedAssigns = assignments.filter((a) => a.is_published);
    const totalExpected = publishedAssigns.length * gradebookMatrix.length;

    let onTimeCount = 0;
    let lateOrSecondAttemptCount = 0;
    let verifiedAuthorshipCount = 0;
    let conditionedToDefenseCount = 0;

    publishedAssigns.forEach((assign) => {
      const dueTime = new Date(assign.due_at).getTime();
      (assign.submissions || []).forEach((sub) => {
        if (sub.status === 'borrador') return;

        const subTime = sub.submitted_at
          ? new Date(sub.submitted_at).getTime()
          : dueTime;
        const isSecondAttempt = (sub.attempt_number || 1) > 1;

        if (subTime <= dueTime && !isSecondAttempt) {
          onTimeCount += 1;
        } else {
          lateOrSecondAttemptCount += 1;
        }

        const evalRow = Array.isArray(sub.ai_evaluations)
          ? sub.ai_evaluations[0]
          : sub.ai_evaluations;

        if (
          evalRow &&
          (evalRow.integrity_risk === 'alto' ||
            evalRow.integrity_risk === 'medio' ||
            Number(evalRow.max_peer_similarity_pct || 0) >= 75)
        ) {
          conditionedToDefenseCount += 1;
        } else {
          verifiedAuthorshipCount += 1;
        }
      });
    });

    const totalSubmitted = onTimeCount + lateOrSecondAttemptCount;
    const pendingCount = Math.max(0, totalExpected - totalSubmitted);

    const verifiedPct =
      totalSubmitted > 0
        ? Math.round((verifiedAuthorshipCount / totalSubmitted) * 100)
        : 100;

    return {
      totalExpected,
      totalSubmitted,
      onTimeCount,
      lateOrSecondAttemptCount,
      pendingCount,
      verifiedAuthorshipCount,
      conditionedToDefenseCount,
      verifiedPct,
    };
  }, [assignments, gradebookMatrix.length]);

  // 3. Alerta Temprana: Alumnos en Riesgo Académico (< 70 o < 50% de entregas)
  const atRiskStudents = useMemo(() => {
    return gradebookMatrix.filter(
      (st) =>
        !st.isAccredited ||
        st.completionPct < 50 ||
        st.integrityAlertsCount > 0
    );
  }, [gradebookMatrix]);

  const groupGeneralAverage = useMemo(() => {
    if (gradebookMatrix.length === 0) return 0;
    return Number(
      (
        gradebookMatrix.reduce((acc, s) => acc + s.generalAverage, 0) /
        gradebookMatrix.length
      ).toFixed(1)
    );
  }, [gradebookMatrix]);

  const groupAccreditationRate = useMemo(() => {
    if (gradebookMatrix.length === 0) return 0;
    const passed = gradebookMatrix.filter((s) => s.isAccredited).length;
    return Math.round((passed / gradebookMatrix.length) * 100);
  }, [gradebookMatrix]);

  return (
    <div className="space-y-6">
      {/* Tarjetas Ejecutivas de Resumen Analítico */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Promedio General Grupal
            </span>
            <BarChart3 className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {groupGeneralAverage}{' '}
            <span className="text-sm font-semibold text-slate-400">/ 100</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Ponderado según encuadre oficial
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Tasa de Acreditación (&ge;70)
            </span>
            <Award className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-emerald-700">
            {groupAccreditationRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {gradebookMatrix.filter((s) => s.isAccredited).length} de{' '}
            {gradebookMatrix.length} alumnos acreditados
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Autoría Cognitiva Verificada
            </span>
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-indigo-700">
            {deliveryAndIntegrityStats.verifiedPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {deliveryAndIntegrityStats.conditionedToDefenseCount} condicionadas
            a defensa oral
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Alumnos en Alerta Temprana
            </span>
            <AlertTriangle className="h-5 w-5 text-rose-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-rose-700">
            {atRiskStudents.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Promedio &lt;70, rezago o alerta IA
          </p>
        </div>
      </div>

      {/* Gráfica 1: Desempeño Grupal por Unidad (U1 a U5) y Línea de Acreditación TecNM (70 pts) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Promedio Grupal y Tasa de Acreditación por Unidad (U1–U5)
              </h3>
              <p className="text-xs text-slate-500">
                Comparativa contra el umbral mínimo de acreditación TecNM (70.0 puntos).
              </p>
            </div>
            <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
              {courseTitle}
            </span>
          </div>

          <div className="mt-5 space-y-4">
            {unitStats.map((u) => (
              <div key={u.unitNumber} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">
                    Unidad {u.unitNumber}{' '}
                    <span className="text-slate-400">
                      (Valor: {u.weight}%)
                    </span>
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Acreditación: <strong>{u.accreditationRate}%</strong>
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono font-extrabold ${
                        u.averageScore >= 70
                          ? 'bg-emerald-100 text-emerald-800'
                          : u.averageScore > 0
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {u.averageScore} / 100
                    </span>
                  </div>
                </div>

                {/* Barra con marcador vertical en el umbral 70% */}
                <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="absolute bottom-0 top-0 z-10 w-0.5 bg-slate-900/40"
                    style={{ left: '70%' }}
                    title="Mínimo aprobatorio TecNM: 70"
                  />
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      u.averageScore >= 85
                        ? 'bg-emerald-600'
                        : u.averageScore >= 70
                        ? 'bg-indigo-600'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, u.averageScore)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Gráfica 2 y 3: Distribución de Entregas + Termómetro de Integridad Cognitiva */}
        <div className="space-y-5 lg:col-span-5">
          {/* Distribución de Entregas */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Clock className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Distribución de Cumplimiento de Entregas
              </h3>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl bg-emerald-50 p-3">
                <span className="block text-lg font-extrabold text-emerald-700">
                  {deliveryAndIntegrityStats.onTimeCount}
                </span>
                <span className="font-semibold text-emerald-900">
                  A Tiempo (1ra Op.)
                </span>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <span className="block text-lg font-extrabold text-amber-700">
                  {deliveryAndIntegrityStats.lateOrSecondAttemptCount}
                </span>
                <span className="font-semibold text-amber-900">
                  2da Op. / Tardías
                </span>
              </div>
              <div className="rounded-xl bg-slate-100 p-3">
                <span className="block text-lg font-extrabold text-slate-700">
                  {deliveryAndIntegrityStats.pendingCount}
                </span>
                <span className="font-semibold text-slate-600">Pendientes</span>
              </div>
            </div>
          </div>

          {/* Termómetro de Integridad Cognitiva */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <ShieldAlert className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Termómetro de Integridad Cognitiva del Grupo
              </h3>
            </div>

            <div className="mt-3 flex items-center justify-between text-xs font-bold">
              <span className="text-emerald-700">
                Autoría Directa ({deliveryAndIntegrityStats.verifiedAuthorshipCount})
              </span>
              <span className="text-rose-700">
                Condicionadas a Defensa Oral (
                {deliveryAndIntegrityStats.conditionedToDefenseCount})
              </span>
            </div>

            <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-rose-200">
              <div
                className="h-full bg-emerald-600 transition-all"
                style={{ width: `${deliveryAndIntegrityStats.verifiedPct}%` }}
              />
            </div>

            <p className="mt-2.5 text-[11px] text-slate-500">
              Combina telemetría de escritura manual (`typed_ratio`), tiempo activo y similitud vectorial en `pgvector`.
            </p>
          </div>
        </div>
      </div>

      {/* Sistema de Alerta Temprana: Alumnos en Riesgo Académico */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-rose-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Sistema de Alerta Temprana y Seguimiento Tutorial
              </h3>
              <p className="text-xs text-slate-500">
                Estudiantes que requieren segunda oportunidad, asesoría o defensa oral presencial.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-rose-100 px-3 py-0.5 text-xs font-extrabold text-rose-800">
            {atRiskStudents.length} detectados
          </span>
        </div>

        {atRiskStudents.length === 0 ? (
          <div className="py-8 text-center">
            <ShieldCheck className="mx-auto h-8 w-8 text-emerald-500" />
            <p className="mt-2 text-sm font-bold text-slate-800">
              Todos los alumnos del grupo presentan desempeño acreditado y sin alertas
            </p>
          </div>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {atRiskStudents.map((st) => (
              <div
                key={st.enrollment_id}
                className="flex flex-col justify-between gap-2 py-3 text-xs sm:flex-row sm:items-center"
              >
                <div>
                  <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 font-mono font-extrabold text-slate-800">
                    {st.student_id}
                  </span>
                  <span className="font-bold text-slate-900">
                    {st.full_name}
                  </span>
                  <span className="ml-2 text-slate-500">({st.email})</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                      st.generalAverage >= 70
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    Promedio: {st.generalAverage}/100
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                    Entregas: {st.completionPct}%
                  </span>
                  {st.integrityAlertsCount > 0 && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
                      {st.integrityAlertsCount} alerta(s) defensa oral
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
