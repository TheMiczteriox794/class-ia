'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  BrainCircuit,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  Activity,
  HelpCircle,
  Table,
  ArrowRight,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  Clock,
  FileCode2,
  AlertTriangle,
  Users,
  Award,
  Layers,
  Eye,
} from 'lucide-react';

export default function InstitutionalLandingPage() {
  const [simulatorTab, setSimulatorTab] = useState<'authentic' | 'delegation'>(
    'authentic'
  );
  const [demoDefendedQuestions, setDemoDefendedQuestions] = useState<
    Record<number, boolean>
  >({ 1: true, 2: false, 3: false });

  const toggleDemoQuestion = (num: number) => {
    setDemoDefendedQuestions((prev) => ({ ...prev, [num]: !prev[num] }));
  };

  const defendedDemoCount = Object.values(demoDefendedQuestions).filter(
    Boolean
  ).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-600 selection:text-white">
      {/* ====================================================================
          BARRA DE NAVEGACIÓN INSTITUCIONAL (LUMINOSA Y DE ALTO CONTRASTE)
      ==================================================================== */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-950 via-indigo-700 to-indigo-600 text-white shadow-md shadow-indigo-600/20">
              <BrainCircuit className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-black tracking-tight text-slate-950">
                  Class IA
                </span>
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-indigo-800">
                  TecNM / ITZ
                </span>
              </div>
              <p className="hidden text-xs font-medium text-slate-500 sm:block">
                Tecnológico Nacional de México • Instituto Tecnológico de Zacatepec
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/login"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-800 shadow-sm transition hover:border-indigo-400 hover:text-indigo-700 sm:text-sm"
            >
              Iniciar Sesión
            </Link>
            <Link
              href="/registro"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-indigo-600/25 transition hover:bg-indigo-700 sm:px-5 sm:text-sm"
            >
              <span>Crear Cuenta</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* ====================================================================
          HERO PRINCIPAL DE ALTO IMPACTO (PROYECTOR-FRIENDLY)
      ==================================================================== */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-white via-indigo-50/40 to-slate-50 pb-16 pt-12 sm:pb-24 sm:pt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-indigo-200 bg-white px-4 py-1.5 shadow-sm">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-950">
                Innovación Educativa TecNM / ITZ • Modelo por Competencias
              </span>
            </div>

            <h1 className="mt-6 text-3xl font-black tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              Evaluación Formativa e{' '}
              <span className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-emerald-600 bg-clip-text text-transparent">
                Integridad Cognitiva
              </span>{' '}
              en la Era de la IA
            </h1>

            <p className="mx-auto mt-5 max-w-3xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Más que detectar texto, <strong>Class IA</strong> acompaña el proceso de pensamiento del estudiante universitario. Combina{' '}
              <strong className="text-slate-900">
                trazabilidad cognitiva transparente
              </strong>
              , evaluación por rúbrica con{' '}
              <strong className="text-slate-900">Gemini 3.8 Flash</strong> y{' '}
              <strong className="text-slate-900">
                Defensa Oral personalizada en el aula
              </strong>{' '}
              bajo supervisión docente (<em>Human-in-the-Loop</em>).
            </p>

            {/* Botones de Acción Directa */}
            <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
              <Link
                href="/login"
                className="inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-slate-950 px-7 py-4 text-sm font-extrabold text-white shadow-lg transition hover:bg-indigo-700 sm:w-auto sm:text-base"
              >
                <BookOpen className="h-5 w-5 text-indigo-300" />
                <span>Entrar como Docente</span>
              </Link>

              <Link
                href="/login"
                className="inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-indigo-600 px-7 py-4 text-sm font-extrabold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-700 sm:w-auto sm:text-base"
              >
                <GraduationCap className="h-5 w-5" />
                <span>Entrar como Alumno</span>
              </Link>

              <Link
                href="/registro"
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-300 bg-white px-6 py-3.5 text-sm font-extrabold text-slate-800 transition hover:border-indigo-500 hover:text-indigo-700 sm:w-auto sm:text-base"
              >
                <span>Registro Nuevo</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {/* Franja de Métricas Institucionales Clave */}
            <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-2xl font-black text-indigo-700 sm:text-3xl">
                  100%
                </p>
                <p className="mt-1 text-xs font-bold text-slate-600">
                  Supervisión Docente (Human-in-the-Loop)
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-2xl font-black text-emerald-600 sm:text-3xl">
                  U1 – U5
                </p>
                <p className="mt-1 text-xs font-bold text-slate-600">
                  Instrumentación y Sábana Oficial TecNM
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-2xl font-black text-slate-900 sm:text-3xl">
                  768d
                </p>
                <p className="mt-1 text-xs font-bold text-slate-600">
                  Vectores Semánticos Anti-Colusión
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-2xl font-black text-amber-600 sm:text-3xl">
                  3 Preguntas
                </p>
                <p className="mt-1 text-xs font-bold text-slate-600">
                  Defensa Oral Personalizada por Entrega
                </p>
              </div>
            </div>
          </div>

          {/* ================================================================
              SIMULADOR VISUAL INTERACTIVO EN VIVO (COMPARATIVA DE CASOS)
          ================================================================ */}
          <div className="mt-16 rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-xl sm:p-8">
            <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                  <Eye className="h-3.5 w-3.5" />
                  Demostración Interactiva en Vivo
                </span>
                <h2 className="mt-1.5 text-xl font-black text-slate-950 sm:text-2xl">
                  ¿Cómo distingue Class IA el aprendizaje real de una copia generada con IA?
                </h2>
                <p className="text-xs text-slate-600 sm:text-sm">
                  Alterna entre ambos casos reales de la materia{' '}
                  <strong>SCD-1008 • Fundamentos de Programación (Unidad 1)</strong>:
                </p>
              </div>

              {/* Pestañas Conmutables del Simulador */}
              <div className="grid grid-cols-1 gap-2 rounded-2xl bg-slate-100 p-1.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setSimulatorTab('authentic')}
                  className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold transition sm:text-sm ${
                    simulatorTab === 'authentic'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Caso A: Aprendizaje Auténtico</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSimulatorTab('delegation')}
                  className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold transition sm:text-sm ${
                    simulatorTab === 'delegation'
                      ? 'bg-rose-600 text-white shadow-md'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>Caso B: Delegación Ciega a IA</span>
                </button>
              </div>
            </div>

            {/* CONTENIDO DE LA PESTAÑA A: APRENDIZAJE AUTÉNTICO */}
            {simulatorTab === 'authentic' ? (
              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Panel Izquierdo: Medidor de Autoría + Telemetría */}
                <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-extrabold uppercase text-emerald-800">
                        Autoría Cognitiva Verificada
                      </span>
                      <h3 className="mt-2 text-lg font-black text-slate-900">
                        Sofía Mendoza Rivera
                      </h3>
                      <p className="font-mono text-xs font-bold text-slate-600">
                        No. Control: 26090101 • Ing. en Sistemas
                      </p>
                    </div>

                    <div className="flex h-20 w-20 flex-col items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md">
                      <span className="text-2xl font-black">96%</span>
                      <span className="text-[10px] font-bold uppercase">
                        Autoría
                      </span>
                    </div>
                  </div>

                  {/* Barra de Progreso de Autoría */}
                  <div>
                    <div className="flex justify-between text-xs font-bold text-emerald-950">
                      <span>Índice de Construcción Propia</span>
                      <span>96 / 100 (Excelente)</span>
                    </div>
                    <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-emerald-200">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                        style={{ width: '96%' }}
                      />
                    </div>
                  </div>

                  {/* 4 Indicadores Forenses */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-emerald-200 bg-white p-3">
                      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-emerald-600" />
                        Tiempo Activo
                      </span>
                      <p className="mt-1 text-base font-black text-slate-900">
                        38 min 14 s
                      </p>
                      <p className="text-[11px] text-emerald-700">
                        1,890 pulsaciones reales
                      </p>
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-white p-3">
                      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                        <Activity className="h-3.5 w-3.5 text-emerald-600" />
                        Ratio de Escritura
                      </span>
                      <p className="mt-1 text-base font-black text-emerald-700">
                        94% Tecleado
                      </p>
                      <p className="text-[11px] text-slate-500">
                        0 alertas de pegado masivo
                      </p>
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-white p-3">
                      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                        <Layers className="h-3.5 w-3.5 text-emerald-600" />
                        Línea Evolutiva
                      </span>
                      <p className="mt-1 text-base font-black text-slate-900">
                        4 Hitos Grabados
                      </p>
                      <p className="text-[11px] text-emerald-700">
                        Inicio &rarr; Pruebas &rarr; Final
                      </p>
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-white p-3">
                      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                        <Users className="h-3.5 w-3.5 text-emerald-600" />
                        Similitud Grupo
                      </span>
                      <p className="mt-1 text-base font-black text-slate-900">
                        14.2% (Normal)
                      </p>
                      <p className="text-[11px] text-emerald-700">
                        Sin colusión en pgvector
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-emerald-600 p-4 text-white">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-bold uppercase text-emerald-100">
                          Dictamen Sugerido por Gemini 3.8 Flash
                        </span>
                        <p className="text-base font-black">
                          Competencia Acreditada Directamente
                        </p>
                      </div>
                      <span className="rounded-xl bg-white px-3.5 py-1.5 text-xl font-black text-emerald-800">
                        95 / 100
                      </span>
                    </div>
                  </div>
                </div>

                {/* Panel Derecho: Evolución del Código y Desglose de Rúbrica */}
                <div className="space-y-4 lg:col-span-7">
                  <div className="rounded-2xl border border-slate-200 bg-slate-950 p-4 text-slate-100">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono font-bold text-emerald-400">
                        <FileCode2 className="h-4 w-4" />
                        Evidencia de Código con Caso Propio (Matrícula 26090101)
                      </span>
                      <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        4 Hitos de Construcción Verificados
                      </span>
                    </div>
                    <pre className="mt-3 overflow-x-auto font-mono text-xs leading-relaxed text-emerald-300">
                      <code>{`class ArbolBinarioBusqueda:
    def _insertar_rec(self, actual, matricula: int, nombre: str):
        if matricula == actual.matricula:
            # Decisión propia documentada en bitácora: actualiza duplicados
            actual.nombre = nombre
            return
        if matricula < actual.matricula:
            actual.izq = self._insertar_rec(actual.izq, matricula, nombre)

# Caso de prueba diseñado con el Número de Control propio de la alumna:
abb.insertar(26090101, "Sofía Mendoza - ITZ Sistemas")`}</code>
                    </pre>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-emerald-200 bg-white p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">
                          1. Diseño Lógico (40%)
                        </span>
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-800">
                          96/100
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">
                        Justifica O(log n) promedio y maneja colisiones de matrícula.
                      </p>
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-white p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">
                          2. Casos Propios (40%)
                        </span>
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-800">
                          95/100
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">
                        Utiliza su matrícula 26090101 y valida árbol degenerado.
                      </p>
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-white p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">
                          3. Metacognición (20%)
                        </span>
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-800">
                          93/100
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">
                        Documenta cómo corrigió la recursión infinita inicial.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* CONTENIDO DE LA PESTAÑA B: DELEGACIÓN CIEGA A IA */
              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Panel Izquierdo: Alerta Forense de Pegado en 18s */}
                <div className="space-y-4 rounded-2xl border-2 border-rose-200 bg-rose-50/40 p-5 lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-0.5 text-xs font-extrabold uppercase text-white">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Condicionada a Defensa Oral
                      </span>
                      <h3 className="mt-2 text-lg font-black text-slate-900">
                        Jorge Luis Domínguez Soto
                      </h3>
                      <p className="font-mono text-xs font-bold text-slate-600">
                        No. Control: 26090104 • Ing. en Sistemas
                      </p>
                    </div>

                    <div className="flex h-20 w-20 flex-col items-center justify-center rounded-2xl bg-rose-600 text-white shadow-md">
                      <span className="text-2xl font-black">12%</span>
                      <span className="text-[10px] font-bold uppercase">
                        Autoría
                      </span>
                    </div>
                  </div>

                  {/* Barra de Progreso de Autoría */}
                  <div>
                    <div className="flex justify-between text-xs font-bold text-rose-950">
                      <span>Índice de Construcción Propia</span>
                      <span>12 / 100 (Inserción Masiva sin Edición)</span>
                    </div>
                    <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-rose-200">
                      <div
                        className="h-full rounded-full bg-rose-600 transition-all duration-500"
                        style={{ width: '12%' }}
                      />
                    </div>
                  </div>

                  {/* 4 Indicadores Forenses de Delegación */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-rose-200 bg-white p-3">
                      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-rose-600" />
                        Tiempo Activo
                      </span>
                      <p className="mt-1 text-base font-black text-rose-700">
                        18 segundos
                      </p>
                      <p className="text-[11px] text-rose-600">
                        Umbral mínimo: 45s
                      </p>
                    </div>

                    <div className="rounded-xl border border-rose-200 bg-white p-3">
                      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                        <Activity className="h-3.5 w-3.5 text-rose-600" />
                        Caracteres Pegados
                      </span>
                      <p className="mt-1 text-base font-black text-rose-700">
                        11,653 chars
                      </p>
                      <p className="text-[11px] text-rose-600">
                        96% pegado de golpe
                      </p>
                    </div>

                    <div className="rounded-xl border border-rose-200 bg-white p-3">
                      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                        <Layers className="h-3.5 w-3.5 text-amber-600" />
                        Anclaje al Curso
                      </span>
                      <p className="mt-1 text-base font-black text-amber-700">
                        Plantilla Genérica
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Omite matrícula propia
                      </p>
                    </div>

                    <div className="rounded-xl border border-rose-200 bg-white p-3">
                      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                        <HelpCircle className="h-3.5 w-3.5 text-indigo-600" />
                        Acción Pedagógica
                      </span>
                      <p className="mt-1 text-base font-black text-indigo-700">
                        Defensa en Aula
                      </p>
                      <p className="text-[11px] text-slate-600">
                        No acusa sin verificar
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-amber-500 p-4 text-slate-950">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-extrabold uppercase text-amber-950">
                          Nota Condicionada a Defensa Oral ({defendedDemoCount}/3 aprobadas)
                        </span>
                        <p className="text-sm font-black">
                          {defendedDemoCount === 3
                            ? '¡Defensa Oral Acreditada en Clase!'
                            : 'Penalización en proceso hasta defender en aula'}
                        </p>
                      </div>
                      <span className="rounded-xl bg-white px-3.5 py-1.5 text-xl font-black text-slate-950">
                        {52 + defendedDemoCount * 12} / 100
                      </span>
                    </div>
                  </div>
                </div>

                {/* Panel Derecho: Las 3 Preguntas de Defensa Oral Interactivas */}
                <div className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 lg:col-span-7">
                  <div className="flex flex-col justify-between gap-2 border-b border-indigo-100 pb-3 sm:flex-row sm:items-center">
                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                        Paso D del Pipeline • Generador de Defensa Oral
                      </span>
                      <h4 className="text-base font-black text-slate-900">
                        3 Preguntas Generadas Automáticamente para el Docente
                      </h4>
                    </div>
                    <span className="rounded-xl bg-indigo-600 px-3 py-1 text-xs font-extrabold text-white">
                      Haz clic para simular defensa ({defendedDemoCount}/3)
                    </span>
                  </div>

                  {[
                    {
                      num: 1,
                      q: 'En tu clase BinarySearchTree usaste un ciclo while True iterativo en lugar de recursión: ¿qué ocurre en la línea 19 si se inserta dos veces la misma matrícula?',
                      ref: 'while True: if value < current.value: ... else: current = current.right',
                    },
                    {
                      num: 2,
                      q: 'Tu reporte menciona O(log n), pero no incluye pruebas con tu Número de Control (26090104). Si insertas los dígitos 2-6-0-9-0-1-0-4 en orden, ¿cuál será la altura exacta del árbol?',
                      ref: 'Sección de análisis de complejidad sin datos locales del laboratorio',
                    },
                    {
                      num: 3,
                      q: '¿Cómo modificarías tu método insert() en el pizarrón para que devuelva la profundidad del nodo recién insertado?',
                      ref: 'def insert(self, value: int) -> None:',
                    },
                  ].map((item) => {
                    const isDef = Boolean(demoDefendedQuestions[item.num]);
                    return (
                      <div
                        key={item.num}
                        onClick={() => toggleDemoQuestion(item.num)}
                        className={`cursor-pointer rounded-xl border-2 p-4 transition ${
                          isDef
                            ? 'border-emerald-400 bg-emerald-50/80 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-indigo-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-xs font-extrabold text-slate-900 sm:text-sm">
                            Pregunta #{item.num}: {item.q}
                          </p>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                              isDef
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {isDef ? 'Defendida' : 'Simular Aprobación'}
                          </span>
                        </div>
                        <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                          Referencia en entrega: &ldquo;{item.ref}&rdquo;
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECCIÓN "¿CÓMO FUNCIONA?" EN 3 PASOS PARA PADRES Y DOCENTES
      ==================================================================== */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-600">
              Pedagogía Transparente y Justa
            </span>
            <h2 className="mt-2 text-2xl font-black text-slate-950 sm:text-4xl">
              ¿Por qué Class IA impulsa el aprendizaje real en lugar de solo castigar?
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Los detectores de IA tradicionales fallan y acusan injustamente. Nuestro enfoque se basa en <strong>evidencia verificable y diálogo académico</strong>:
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-black text-white">
                1
              </div>
              <h3 className="mt-5 text-lg font-black text-slate-900">
                Espacio de Trabajo con Trazabilidad
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                El alumno desarrolla sus prácticas en un editor que respalda su esfuerzo: registra su tiempo activo, evolución de borradores y auto-guarda cada 5 segundos sin bloquear jamás su entrega.
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-lg font-black text-white">
                2
              </div>
              <h3 className="mt-5 text-lg font-black text-slate-900">
                Evaluación por Rúbrica + Docente al Mando
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                Gemini 3.8 Flash analiza cada criterio de la rúbrica del profesor extrayendo citas textuales y verifica similitud entre compañeros, ahorrando horas de revisión mientras el docente conserva el 100% de la decisión final.
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-lg font-black text-slate-950">
                3
              </div>
              <h3 className="mt-5 text-lg font-black text-slate-900">
                Defensa Oral y Segundas Oportunidades
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                Si un trabajo fue pegado en segundos, el sistema genera 3 preguntas sobre ese mismo documento para que el estudiante lo defienda en clase, o habilita una Segunda Oportunidad para alcanzar la competencia (&ge;70).
              </p>
            </div>
          </div>

          {/* CTA Final Institucional */}
          <div className="mt-14 rounded-3xl bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 p-8 text-center text-white shadow-xl sm:p-12">
            <Award className="mx-auto h-12 w-12 text-indigo-400" />
            <h3 className="mt-4 text-2xl font-black sm:text-3xl">
              Tecnológico Nacional de México • Instituto Tecnológico de Zacatepec
            </h3>
            <p className="mx-auto mt-2 max-w-2xl text-xs text-indigo-200 sm:text-sm">
              Accede ahora al portal docente o estudiantil para explorar las Unidades 1 a 5, el Copiloto de Rúbricas, el Simulador de Grupo y la Sábana Oficial de Calificaciones.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg hover:bg-indigo-500"
              >
                <span>Iniciar Sesión en Class IA</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/guia"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-bold text-white hover:bg-white/15"
              >
                <Table className="h-4 w-4" />
                <span>Consultar Protocolo Académico</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
