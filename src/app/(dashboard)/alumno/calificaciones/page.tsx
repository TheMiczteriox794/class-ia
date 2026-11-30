'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Award,
  Printer,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  ArrowRight,
  GraduationCap,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';

interface KardexCourseItem {
  courseId: string;
  courseTitle: string;
  courseCode: string;
  groupName: string;
  academicPeriod: string;
  unitScores: Record<number, number | null>;
  unitWeights: Record<number, number>;
  finalAverage: number | null;
  isAccredited: boolean;
}

export default function AlumnoKardexGlobalPage() {
  const supabase = createSupabaseBrowserClient();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<{
    full_name: string;
    email: string;
    student_id: string;
    department: string;
    institution: string;
  } | null>(null);

  const [kardexRows, setKardexRows] = useState<KardexCourseItem[]>([]);

  const loadGlobalKardex = useCallback(async () => {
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
      .select('full_name, email, student_id, department, institution')
      .eq('id', user.id)
      .maybeSingle();

    setProfile({
      full_name:
        prof?.full_name || user.user_metadata?.full_name || 'Estudiante TecNM',
      email: prof?.email || user.email || '',
      student_id:
        prof?.student_id || user.user_metadata?.student_id || 'S/N',
      department:
        prof?.department ||
        user.user_metadata?.department ||
        'Sistemas y Computación',
      institution:
        prof?.institution ||
        user.user_metadata?.institution ||
        'Tecnológico Nacional de México / ITZ',
    });

    const { data: coursesData } = await supabase
      .from('courses')
      .select(
        `
        id,
        title,
        course_code,
        group_name,
        academic_period,
        course_units (
          id,
          unit_number,
          weight_percentage,
          assignments (
            id,
            title,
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
      const rows: KardexCourseItem[] = coursesData.map(
        (c: Record<string, unknown>) => {
          const units = Array.isArray(c.course_units) ? c.course_units : [];
          const unitScores: Record<number, number | null> = {
            1: null,
            2: null,
            3: null,
            4: null,
            5: null,
          };
          const unitWeights: Record<number, number> = {
            1: 20,
            2: 20,
            3: 20,
            4: 20,
            5: 20,
          };

          let weightedSum = 0;
          let activeWeightSum = 0;

          units.forEach((u: Record<string, unknown>) => {
            const uNum = Number(u.unit_number);
            const uWeight =
              typeof u.weight_percentage === 'number'
                ? u.weight_percentage
                : 20;
            unitWeights[uNum] = uWeight;

            const assigns = Array.isArray(u.assignments) ? u.assignments : [];
            const publishedAssigns = assigns.filter(
              (a: Record<string, unknown>) => Boolean(a.is_published)
            );

            if (publishedAssigns.length === 0) {
              unitScores[uNum] = null;
              return;
            }

            const gradedScores: number[] = [];
            publishedAssigns.forEach((a: Record<string, unknown>) => {
              const subs = Array.isArray(a.submissions) ? a.submissions : [];
              const mySub = subs[0] as Record<string, unknown> | undefined;
              const evalObj = Array.isArray(mySub?.ai_evaluations)
                ? mySub?.ai_evaluations[0]
                : (mySub?.ai_evaluations as
                    | {
                        final_score?: number | null;
                        is_published_to_student?: boolean;
                      }
                    | undefined);

              if (
                evalObj?.is_published_to_student &&
                typeof evalObj.final_score === 'number'
              ) {
                gradedScores.push(evalObj.final_score);
              }
            });

            if (gradedScores.length > 0) {
              const uAvg = Number(
                (
                  gradedScores.reduce((acc, n) => acc + n, 0) /
                  gradedScores.length
                ).toFixed(1)
              );
              unitScores[uNum] = uAvg;
              weightedSum += uAvg * uWeight;
              activeWeightSum += uWeight;
            }
          });

          const finalAverage =
            activeWeightSum > 0
              ? Number((weightedSum / activeWeightSum).toFixed(1))
              : null;

          return {
            courseId: String(c.id),
            courseTitle: String(c.title),
            courseCode: String(c.course_code || 'SCD-1008'),
            groupName: String(c.group_name || '1SA'),
            academicPeriod: String(c.academic_period || '2026-2'),
            unitScores,
            unitWeights,
            finalAverage,
            isAccredited: finalAverage !== null ? finalAverage >= 70 : true,
          };
        }
      );

      setKardexRows(rows);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadGlobalKardex();
  }, [loadGlobalKardex]);

  const semesterGeneralAverage = useMemo(() => {
    const valid = kardexRows
      .map((r) => r.finalAverage)
      .filter((v): v is number => v !== null);
    if (valid.length === 0) return null;
    return Number(
      (valid.reduce((acc, n) => acc + n, 0) / valid.length).toFixed(1)
    );
  }, [kardexRows]);

  const atRiskCoursesCount = useMemo(() => {
    return kardexRows.filter(
      (r) => r.finalAverage !== null && r.finalAverage < 70
    ).length;
  }, [kardexRows]);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-80 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Portal Alumno', href: '/alumno' },
          { label: 'Kardex y Boleta Global por Competencias' },
        ]}
      />

      {/* Cabecera Ejecutiva de Kardex + Botón Imprimir Boleta PDF */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
              <GraduationCap className="h-3.5 w-3.5" />
              Control Escolar • {profile?.institution}
            </span>
            <h1 className="mt-1.5 text-2xl font-bold text-slate-900">
              Boleta Parcial Consolidada (Kardex por Unidades 1–5)
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              Alumno: <strong>{profile?.full_name}</strong> • No. Control:{' '}
              <strong className="font-mono text-indigo-700">
                {profile?.student_id}
              </strong>{' '}
              • Depto: <strong>{profile?.department}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-600 sm:text-sm"
            >
              <Printer className="h-4 w-4" />
              Imprimir / Descargar Boleta PDF
            </button>
          </div>
        </div>

        {/* Métricas Resumen del Semestre */}
        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Asignaturas Inscritas
            </span>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {kardexRows.length}
            </p>
          </div>

          <div className="rounded-xl bg-indigo-50/70 p-4">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Promedio General Ponderado
            </span>
            <p className="mt-1 text-2xl font-extrabold text-indigo-950">
              {semesterGeneralAverage !== null
                ? `${semesterGeneralAverage} / 100`
                : 'En curso'}
            </p>
          </div>

          <div
            className={`rounded-xl p-4 ${
              atRiskCoursesCount > 0 ? 'bg-rose-50' : 'bg-emerald-50'
            }`}
          >
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                atRiskCoursesCount > 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              Asignaturas en Riesgo (&lt;70)
            </span>
            <p
              className={`mt-1 text-2xl font-extrabold ${
                atRiskCoursesCount > 0 ? 'text-rose-900' : 'text-emerald-900'
              }`}
            >
              {atRiskCoursesCount}
            </p>
          </div>
        </div>
      </div>

      {/* Tabla Oficial de Calificaciones por Unidad (U1 a U5) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Desglose Oficial por Asignatura y Unidades de Competencia (Escala 0–100, Mínimo Aprobatorio: 70)
        </h2>

        {kardexRows.length === 0 ? (
          <div className="py-12 text-center">
            <BookOpen className="mx-auto h-9 w-9 text-slate-400" />
            <p className="mt-2 text-sm font-bold text-slate-700">
              Aún no tienes asignaturas inscritas en este periodo
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-slate-300 bg-slate-100 text-[11px] font-extrabold uppercase text-slate-700">
                  <th className="border border-slate-200 px-3 py-2.5">Clave</th>
                  <th className="border border-slate-200 px-3 py-2.5">
                    Asignatura / Grupo
                  </th>
                  <th className="border border-slate-200 px-3 py-2.5 text-center">
                    U1
                  </th>
                  <th className="border border-slate-200 px-3 py-2.5 text-center">
                    U2
                  </th>
                  <th className="border border-slate-200 px-3 py-2.5 text-center">
                    U3
                  </th>
                  <th className="border border-slate-200 px-3 py-2.5 text-center">
                    U4
                  </th>
                  <th className="border border-slate-200 px-3 py-2.5 text-center">
                    U5
                  </th>
                  <th className="border border-slate-200 px-3 py-2.5 text-center">
                    Promedio Ponderado
                  </th>
                  <th className="border border-slate-200 px-3 py-2.5 text-center">
                    Estatus TecNM
                  </th>
                  <th className="border border-slate-200 px-3 py-2.5 text-right print:hidden">
                    Detalle
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {kardexRows.map((row) => (
                  <tr key={row.courseId} className="hover:bg-slate-50">
                    <td className="border border-slate-200 px-3 py-3 font-mono font-extrabold text-indigo-950">
                      {row.courseCode}
                    </td>
                    <td className="border border-slate-200 px-3 py-3">
                      <p className="font-bold text-slate-900">
                        {row.courseTitle}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Grupo {row.groupName} • Periodo {row.academicPeriod}
                      </p>
                    </td>
                    {[1, 2, 3, 4, 5].map((uNum) => {
                      const val = row.unitScores[uNum];
                      return (
                        <td
                          key={uNum}
                          className={`border border-slate-200 px-3 py-3 text-center font-mono font-bold ${
                            val === null
                              ? 'text-slate-400'
                              : val >= 70
                              ? 'text-slate-900'
                              : 'bg-rose-50/70 text-rose-700'
                          }`}
                        >
                          {val === null ? '—' : val}
                          <span className="block text-[9px] font-normal text-slate-400">
                            ({row.unitWeights[uNum]}%)
                          </span>
                        </td>
                      );
                    })}
                    <td className="border border-slate-200 px-3 py-3 text-center font-mono text-sm font-extrabold text-indigo-950">
                      {row.finalAverage !== null ? row.finalAverage : '—'}
                    </td>
                    <td className="border border-slate-200 px-3 py-3 text-center">
                      {row.finalAverage === null ? (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                          CURSANDO
                        </span>
                      ) : row.isAccredited ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" /> ACREDITADA
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800">
                          <AlertTriangle className="h-3 w-3" /> EN RIESGO (NA)
                        </span>
                      )}
                    </td>
                    <td className="border border-slate-200 px-3 py-3 text-right print:hidden">
                      <Link
                        href={`/alumno/cursos/${row.courseId}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-600"
                      >
                        <span>Ver Curso</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-8 hidden border-t border-slate-300 pt-6 text-center text-xs text-slate-600 print:block">
          Documento emitido por el Sistema de Evaluación Formativa y Trazabilidad Cognitiva Class IA —{' '}
          {new Date().toLocaleString()}
        </div>
      </div>
    </div>
  );
}
