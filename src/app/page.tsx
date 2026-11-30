'use client';

import React, { useState, useMemo } from 'react';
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
  FileText,
  Zap,
  HeartHandshake,
} from 'lucide-react';

const SAMPLE_LIVE_AI_TEXT = `Claro, aquí tienes la solución completa para tu práctica de Fundamentos de Programación sobre el cálculo de promedios semestrales:

En conclusión, es importante destacar que la validación de calificaciones mediante estructuras condicionales permite automatizar el control escolar de manera eficiente. Cabe mencionar que en Python podemos utilizar la función sum() para obtener el promedio rápidamente:

def calcular_promedio_alumno(calificaciones):
    # Calcula el promedio general de las 5 unidades
    promedio = sum(calificaciones) / len(calificaciones)
    if promedio >= 70:
        return "Alumno Aprobado con promedio: " + str(promedio)
    else:
        return "Alumno Reprobado"

# Datos del alumno:
# Nombre: [Inserta tu Nombre Aquí]
# Matrícula: ________
print(calcular_promedio_alumno([95, 90, 88, 92, 60]))`;

export default function InstitutionalLandingPage() {
  const [simulatorTab, setSimulatorTab] = useState<
    'authentic' | 'delegation' | 'live'
  >('authentic');
  const [demoDefendedQuestions, setDemoDefendedQuestions] = useState<
    Record<number, boolean>
  >({ 1: true, 2: false, 3: false });

  // Estado para la Pestaña C: Prueba en Vivo (Pega aquí)
  const [liveInputText, setLiveInputText] = useState<string>(
    SAMPLE_LIVE_AI_TEXT
  );
  const [liveAnalyzedText, setLiveAnalyzedText] = useState<string>(
    SAMPLE_LIVE_AI_TEXT
  );
  const [liveDefendedQuestions, setLiveDefendedQuestions] = useState<
    Record<number, boolean>
  >({ 1: false, 2: false, 3: false });

  const toggleDemoQuestion = (num: number) => {
    setDemoDefendedQuestions((prev) => ({ ...prev, [num]: !prev[num] }));
  };

  const toggleLiveQuestion = (num: number) => {
    setLiveDefendedQuestions((prev) => ({ ...prev, [num]: !prev[num] }));
  };

  const defendedDemoCount = Object.values(demoDefendedQuestions).filter(
    Boolean
  ).length;

  const defendedLiveCount = Object.values(liveDefendedQuestions).filter(
    Boolean
  ).length;

  // Motor instantáneo de análisis en vivo para la Pestaña C
  const liveAnalysis = useMemo(() => {
    const raw = liveAnalyzedText.trim();
    const charCount = raw.length;
    const wordCount = raw ? raw.split(/\s+/).length : 0;
    const lower = raw.toLowerCase();

    const detectedPatterns: string[] = [];

    if (
      lower.includes('claro, aquí') ||
      lower.includes('como modelo de lenguaje') ||
      lower.includes('aquí tienes')
    ) {
      detectedPatterns.push(
        'Saludo conversacional de asistente IA sin limpiar ("Claro, aquí tienes...")'
      );
    }
    if (
      lower.includes('en conclusión') ||
      lower.includes('es importante destacar') ||
      lower.includes('cabe mencionar') ||
      lower.includes('en resumen')
    ) {
      detectedPatterns.push(
        'Muletillas retóricas típicas de plantilla generativa ("En conclusión / Es importante destacar")'
      );
    }
    if (
      raw.includes('____') ||
      raw.includes('[Inserta') ||
      raw.includes('[Nombre') ||
      raw.includes('[Tu ')
    ) {
      detectedPatterns.push(
        'Campos de plantilla sin rellenar (____ / [Inserta tu Nombre Aquí])'
      );
    }
    const hasTecNMControlNumber = /\b2[0-6]09\d{4}\b/.test(raw);
    if (!hasTecNMControlNumber) {
      detectedPatterns.push(
        'Ausencia de Número de Control institucional TecNM / ITZ (ej. 2609XXXX) en casos de prueba'
      );
    }
    if (lower.includes('sum(') && !lower.includes('for ')) {
      detectedPatterns.push(
        'Atajo sum() que omite la regla TecNM: si una unidad es < 70 (ej. 60), el semestre no se acredita aunque el promedio sea >= 70'
      );
    }

    // Extraer líneas significativas para anclar las 3 preguntas de defensa oral al texto real pegado
    const nonEmptyLines = raw
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 12);

    const firstSnippet =
      nonEmptyLines.find(
        (l) =>
          l.includes('def ') ||
          l.includes('promedio') ||
          l.includes('if ') ||
          l.includes('for ')
      ) ||
      nonEmptyLines[0] ||
      'Fragmento inicial del documento';

    const secondSnippet =
      nonEmptyLines.find(
        (l) =>
          l.includes('return') ||
          l.includes('print') ||
          l.includes('import') ||
          l.length > 45
      ) ||
      nonEmptyLines[Math.min(1, nonEmptyLines.length - 1)] ||
      'Lógica principal del texto entregado';

    const authorshipPct = Math.max(
      8,
      Math.min(
        35,
        28 - detectedPatterns.length * 4 + (hasTecNMControlNumber ? 12 : 0)
      )
    );

    const questions = [
      {
        num: 1,
        q: `En tu entrega incluiste "${firstSnippet.slice(0, 75)}". ¿Cómo funciona paso a paso esta lógica y qué ocurre si una sola unidad tiene calificación de 60 (NA)?`,
        ref: firstSnippet.slice(0, 90),
      },
      {
        num: 2,
        q: hasTecNMControlNumber
          ? 'Explica en el pizarrón cómo trazaste la corrida de escritorio con tu Número de Control y qué valores toma cada variable en la iteración final.'
          : 'Tu entrega no incluye una corrida de prueba con tu Número de Control del ITZ (2609XXXX). Si probamos tu código/lógica con tus propias calificaciones en el pizarrón, ¿qué salida exacta produce?',
        ref: secondSnippet.slice(0, 90),
      },
      {
        num: 3,
        q: 'Si el docente te pide modificar tu solución en vivo para detectar cuántas unidades quedaron en Segunda Oportunidad (< 70) sin usar funciones prefabricadas, ¿qué líneas cambiarías?',
        ref: `Documento analizado (${wordCount} palabras • ${charCount} caracteres)`,
      },
    ];

    return {
      charCount,
      wordCount,
      detectedPatterns,
      authorshipPct,
      questions,
    };
  }, [liveAnalyzedText]);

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
                Ingeniería en Sistemas Computacionales • TecNM / ITZ • Modelo por Competencias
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
              Más que prohibir o acusar a ciegas, <strong>Class IA</strong> acompaña y respalda el proceso de aprendizaje universitario. Lee entregas en el editor, documentos{' '}
              <strong className="text-slate-900">Word (.docx), PDF y código fuente</strong>, evalúa con{' '}
              <strong className="text-slate-900">Gemini 3.8 Flash</strong> y genera{' '}
              <strong className="text-slate-900">
                3 preguntas de Defensa Oral personalizadas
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
                <span>Registro Institucional</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {/* Franja de Métricas Institucionales Clave */}
            <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              <div className="rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 bg-white p-4 shadow-sm">
                <p className="text-2xl font-black text-indigo-700 sm:text-3xl">
                  100%
                </p>
                <p className="mt-1 text-xs font-bold text-slate-600">
                  Supervisión Docente (Human-in-the-Loop)
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 bg-white p-4 shadow-sm">
                <p className="text-2xl font-black text-emerald-600 sm:text-3xl">
                  .DOCX / .PDF
                </p>
                <p className="mt-1 text-xs font-bold text-slate-600">
                  Lectura Real de Word, PDF y Código Python
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 border-t-4 border-t-slate-900 bg-white p-4 shadow-sm">
                <p className="text-2xl font-black text-slate-900 sm:text-3xl">
                  U1 – U5
                </p>
                <p className="mt-1 text-xs font-bold text-slate-600">
                  Instrumentación y Sábana Oficial TecNM
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 bg-white p-4 shadow-sm">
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
              SIMULADOR VISUAL INTERACTIVO EN VIVO (3 PESTAÑAS)
          ================================================================ */}
          <div className="mt-16 rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-xl sm:p-8">
            <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                  <Eye className="h-3.5 w-3.5" />
                  Simulador Interactivo en Vivo • 1er Semestre ISC
                </span>
                <h2 className="mt-1.5 text-xl font-black text-slate-950 sm:text-2xl">
                  Materia: SCD-1008 • Fundamentos de Programación (Unidad 1)
                </h2>
                <p className="text-xs text-slate-600 sm:text-sm">
                  Compara el trabajo auténtico de un alumno de 1er semestre contra una copia de IA, o{' '}
                  <strong>pega un texto en vivo en la Pestaña C</strong>:
                </p>
              </div>

              {/* 3 Pestañas Conmutables del Simulador */}
              <div className="grid grid-cols-1 gap-2 rounded-2xl bg-slate-100 p-1.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setSimulatorTab('authentic')}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3.5 py-3 text-xs font-extrabold transition sm:text-sm ${
                    simulatorTab === 'authentic'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Caso A: Alumno Auténtico</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSimulatorTab('delegation')}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3.5 py-3 text-xs font-extrabold transition sm:text-sm ${
                    simulatorTab === 'delegation'
                      ? 'bg-rose-600 text-white shadow-md'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>Caso B: Copia de IA (.docx / 18s)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSimulatorTab('live')}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3.5 py-3 text-xs font-extrabold transition sm:text-sm ${
                    simulatorTab === 'live'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-indigo-700 hover:bg-white/70'
                  }`}
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>Pestaña C: Prueba en Vivo (Pega aquí)</span>
                </button>
              </div>
            </div>

            {/* ==============================================================
                CONTENIDO DE LA PESTAÑA A: APRENDIZAJE AUTÉNTICO (1ER SEMESTRE)
            ============================================================== */}
            {simulatorTab === 'authentic' && (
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
                        No. Control: 26090101 • 1er Semestre Ing. Sistemas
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

                {/* Panel Derecho: Código de 1er Semestre (Ciclos for + Condicionales if/else TecNM) */}
                <div className="space-y-4 lg:col-span-7">
                  <div className="rounded-2xl border border-slate-200 bg-slate-950 p-4 text-slate-100">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono font-bold text-emerald-400">
                        <FileCode2 className="h-4 w-4" />
                        SCD-1008 • Práctica 1: Validador de Calificaciones TecNM (U1–U5)
                      </span>
                      <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        4 Hitos de Construcción Verificados
                      </span>
                    </div>
                    <pre className="mt-3 overflow-x-auto font-mono text-xs leading-relaxed text-emerald-300">
                      <code>{`def evaluar_semestre_tecnm(no_control: str, nombre: str, unidades: list[int]):
    suma = 0
    unidades_reprobadas = 0

    for indice in range(len(unidades)):
        nota = unidades[indice]
        suma = suma + nota
        # Regla oficial TecNM: cada unidad requiere mínimo 70 para acreditar
        if nota < 70:
            unidades_reprobadas = unidades_reprobadas + 1

    promedio = suma / len(unidades)
    if unidades_reprobadas == 0 and promedio >= 70:
        estatus = "ACREDITADO (Competencia Alcanzada)"
    else:
        estatus = f"NA - Requiere 2da Oportunidad ({unidades_reprobadas} unidades < 70)"
    return promedio, estatus

# Corrida de prueba con el Número de Control propio de la alumna:
print(evaluar_semestre_tecnm("26090101", "Sofía Mendoza - ITZ Sistemas", [92, 88, 95, 90, 96]))`}</code>
                    </pre>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-emerald-200 bg-white p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">
                          1. Lógica y Ciclos (40%)
                        </span>
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-800">
                          96/100
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">
                        Usa ciclo <code>for</code> y condicionales <code>if/else</code> validando que ninguna unidad sea &lt; 70.
                      </p>
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-white p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">
                          2. Caso Propio ITZ (40%)
                        </span>
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-800">
                          95/100
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">
                        Prueba su algoritmo con su Número de Control real <code>26090101</code> y casos de frontera.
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
                        Explica en su bitácora por qué un promedio &ge; 70 con una unidad en 60 marca NA en el TecNM.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==============================================================
                CONTENIDO DE LA PESTAÑA B: DELEGACIÓN CIEGA A IA / ARCHIVO .DOCX
            ============================================================== */}
            {simulatorTab === 'delegation' && (
              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Panel Izquierdo: Alerta Forense de Pegado / Archivo .docx sin edición */}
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
                        No. Control: 26090104 • 1er Semestre Ing. Sistemas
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
                      <span>12 / 100 (Pegado / .docx sin proceso)</span>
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
                        Tiempo en Editor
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
                        <FileText className="h-3.5 w-3.5 text-rose-600" />
                        Origen del Texto
                      </span>
                      <p className="mt-1 text-base font-black text-rose-700">
                        Pegado / .DOCX
                      </p>
                      <p className="text-[11px] text-rose-600">
                        96% inserción directa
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
                        Omite matrícula 26090104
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
                        No reprueba a ciegas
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

                {/* Panel Derecho: Las 3 Preguntas de Defensa Oral Interactivas (1er Semestre) */}
                <div className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 lg:col-span-7">
                  <div className="flex flex-col justify-between gap-2 border-b border-indigo-100 pb-3 sm:flex-row sm:items-center">
                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                        Paso D del Pipeline • Generador de Defensa Oral (SCD-1008)
                      </span>
                      <h4 className="text-base font-black text-slate-900">
                        3 Preguntas Generadas del Documento para Defender en Clase
                      </h4>
                    </div>
                    <span className="rounded-xl bg-indigo-600 px-3 py-1 text-xs font-extrabold text-white">
                      Haz clic para simular defensa ({defendedDemoCount}/3)
                    </span>
                  </div>

                  {[
                    {
                      num: 1,
                      q: 'En tu función calcular_promedio(notas) usaste sum(notas) / len(notas) en una sola línea: ¿qué pasa si un alumno del ITZ saca [100, 100, 100, 100, 50]? Tu código dice "Aprobado con 90", pero ¿acredita según el reglamento del TecNM?',
                      ref: 'promedio = sum(notas) / len(notas) -> if promedio >= 70: return "Aprobado"',
                    },
                    {
                      num: 2,
                      q: 'Tu archivo no incluye pruebas con tu Número de Control (26090104). Si reemplazamos el arreglo por los últimos 5 dígitos de tu matrícula [9, 0, 1, 0, 4] multiplicados por 10, ¿qué imprime tu programa?',
                      ref: 'Sección de pruebas genéricas sin Número de Control institucional',
                    },
                    {
                      num: 3,
                      q: '¿Cómo reescribirías tu función en el pizarrón usando un ciclo for básico (sin usar sum()) para contar cuántas unidades quedaron por debajo de 70?',
                      ref: 'def calcular_promedio(notas):',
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
                          Cita detectada en la entrega: &ldquo;{item.ref}&rdquo;
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ==============================================================
                CONTENIDO DE LA PESTAÑA C: PRUEBA EN VIVO (PEGA AQUÍ)
            ============================================================== */}
            {simulatorTab === 'live' && (
              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Columna Izquierda: Área para Pegar Texto Generado con IA en Vivo */}
                <div className="space-y-4 rounded-2xl border-2 border-indigo-200 bg-indigo-50/30 p-5 lg:col-span-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-0.5 text-[11px] font-extrabold uppercase text-white">
                        <Zap className="h-3.5 w-3.5" />
                        Demostración en Vivo sin Login
                      </span>
                      <h3 className="mt-1.5 text-base font-black text-slate-950">
                        Pega aquí cualquier respuesta generada por IA
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setLiveInputText(SAMPLE_LIVE_AI_TEXT);
                        setLiveAnalyzedText(SAMPLE_LIVE_AI_TEXT);
                        setLiveDefendedQuestions({
                          1: false,
                          2: false,
                          3: false,
                        });
                      }}
                      className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50"
                    >
                      Restaurar Ejemplo IA
                    </button>
                  </div>

                  <textarea
                    rows={10}
                    value={liveInputText}
                    onChange={(e) => setLiveInputText(e.target.value)}
                    placeholder="Pega aquí en vivo un código o ensayo recién generado con ChatGPT / Gemini / Claude para mostrar cómo Class IA lo audita al instante..."
                    className="w-full rounded-xl border border-indigo-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-slate-800 shadow-inner focus:border-indigo-600 focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs font-bold text-slate-600">
                      <span>{liveInputText.trim().length} caracteres</span>
                      <span className="mx-1.5">•</span>
                      <span>
                        {liveInputText.trim()
                          ? liveInputText.trim().split(/\s+/).length
                          : 0}{' '}
                        palabras
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setLiveAnalyzedText(liveInputText);
                        setLiveDefendedQuestions({
                          1: false,
                          2: false,
                          3: false,
                        });
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 sm:text-sm"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Analizar Fragmento Ahora</span>
                    </button>
                  </div>
                </div>

                {/* Columna Derecha: Diagnóstico Forense Instantáneo + 3 Preguntas del Fragmento Pegado */}
                <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-0.5 text-xs font-extrabold text-amber-900">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                        Calificación Condicionada a Defensa Oral
                      </span>
                      <h4 className="mt-1 text-base font-black text-slate-900">
                        Resultado del Diagnóstico Forense Instantáneo
                      </h4>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="rounded-xl bg-rose-600 px-3.5 py-2 text-center text-white">
                        <span className="block text-lg font-black leading-none">
                          {liveAnalysis.authorshipPct}%
                        </span>
                        <span className="text-[10px] font-bold uppercase">
                          Autoría
                        </span>
                      </div>
                      <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-center">
                        <span className="block text-lg font-black leading-none text-slate-950">
                          {50 + defendedLiveCount * 14}/100
                        </span>
                        <span className="text-[10px] font-bold uppercase text-amber-900">
                          Nota ({defendedLiveCount}/3 def.)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Métricas reales del texto pegado */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <span className="text-[11px] font-bold text-slate-500">
                        Volumen Analizado
                      </span>
                      <p className="mt-0.5 text-sm font-black text-slate-900">
                        {liveAnalysis.wordCount} palabras ({liveAnalysis.charCount} chars)
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <span className="text-[11px] font-bold text-slate-500">
                        Velocidad de Inserción
                      </span>
                      <p className="mt-0.5 text-sm font-black text-rose-700">
                        Pegado directo (&lt; 45s)
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <span className="text-[11px] font-bold text-slate-500">
                        Señales de Plantilla IA
                      </span>
                      <p className="mt-0.5 text-sm font-black text-amber-700">
                        {liveAnalysis.detectedPatterns.length} detectadas
                      </p>
                    </div>
                  </div>

                  {/* Lista de señales detectadas en el fragmento */}
                  {liveAnalysis.detectedPatterns.length > 0 && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-rose-900">
                        Huellas de Delegación a IA Detectadas en el Texto:
                      </span>
                      <ul className="mt-1.5 space-y-1 text-xs font-semibold text-rose-950">
                        {liveAnalysis.detectedPatterns.map((pat, idx) => (
                          <li key={idx}>• {pat}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* 3 Preguntas de Defensa Oral generadas dinámicamente a partir del texto pegado */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                        3 Preguntas de Defensa Oral Generadas de tu Fragmento:
                      </span>
                      <span className="text-xs font-bold text-slate-500">
                        Haz clic en cada pregunta para aprobarla en vivo
                      </span>
                    </div>

                    {liveAnalysis.questions.map((item) => {
                      const isDef = Boolean(liveDefendedQuestions[item.num]);
                      return (
                        <div
                          key={item.num}
                          onClick={() => toggleLiveQuestion(item.num)}
                          className={`cursor-pointer rounded-xl border-2 p-3.5 transition ${
                            isDef
                              ? 'border-emerald-400 bg-emerald-50/80'
                              : 'border-slate-200 bg-white hover:border-indigo-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-extrabold text-slate-900">
                              Pregunta #{item.num}: {item.q}
                            </p>
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                                isDef
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {isDef ? 'Defendida' : 'Marcar Defendida'}
                            </span>
                          </div>
                          <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
                            Extracto citado: &ldquo;{item.ref}&rdquo;
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ====================================================================
          VALOR PARA PADRES DE FAMILIA Y ESTUDIANTES DE 1ER SEMESTRE (TECNM / ITZ)
      ==================================================================== */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-600">
              Tecnología Educativa con Sentido Humano • ITZ Zacatepec
            </span>
            <h2 className="mt-2 text-2xl font-black text-slate-950 sm:text-4xl">
              Una plataforma justa para el estudiante y confiable para las familias
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Los detectores de IA convencionales cometen falsos positivos y acusan sin pruebas.{' '}
              <strong>Class IA</strong> transforma la evaluación en un diálogo transparente:
            </p>
          </div>

          {/* Tarjetas Duales: Para Padres de Familia y Para Alumnos de Ingeniería */}
          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border-2 border-indigo-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white">
                  <HeartHandshake className="h-6 w-6" />
                </div>
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
                    Para Padres de Familia
                  </span>
                  <h3 className="text-xl font-black text-slate-950">
                    Certeza de que sus hijos realmente aprenden
                  </h3>
                </div>
              </div>
              <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <span>
                    <strong>Formación de ingenieros con criterio propio:</strong> Garantiza que el estudiante de 1er semestre comprenda la lógica de programación en lugar de solo copiar y pegar de internet.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <span>
                    <strong>Preparación para entrevistas técnicas reales:</strong> La Defensa Oral de 3 preguntas entrena a los jóvenes para explicar y defender sus proyectos con seguridad frente a sus profesores y futuros empleadores.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <span>
                    <strong>Acompañamiento y Segundas Oportunidades:</strong> Si un alumno no alcanza el mínimo de 70 puntos en su primer intento, el profesor puede abrirle una Segunda Oportunidad con retroalimentación clara.
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-3xl border-2 border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                  <GraduationCap className="h-6 w-6" />
                </div>
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                    Para Estudiantes de 1er Semestre (ISC)
                  </span>
                  <h3 className="text-xl font-black text-slate-950">
                    Cero acusaciones ciegas: tu esfuerzo sí vale
                  </h3>
                </div>
              </div>
              <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong>Tu proceso te respalda:</strong> Mientras programas o redactas en el editor, o si subes tu documento Word (<code>.docx</code>), PDF o archivo <code>.py</code>, siempre tienes derecho a defender tu código en clase.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong>Rúbricas claras desde el primer día:</strong> Sabes exactamente qué evalúa tu profesor en cada Unidad (U1–U5) y recibes comentarios detallados criterio por criterio.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong>Auto-guardado inteligente cada 5 segundos:</strong> Aunque falle tu conexión a internet o se cierre el navegador, tu código y tu tiempo de trabajo nunca se pierden.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-black text-white">
                1
              </div>
              <h3 className="mt-5 text-lg font-black text-slate-900">
                Editor y Lector de Archivos (.DOCX, .PDF, .PY)
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                El alumno puede programar en el editor con trazabilidad o subir su reporte en Word (<code>.docx</code>), PDF o código fuente. El servidor extrae y analiza todo el documento automáticamente.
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
                Gemini 3.8 Flash evalúa cada criterio extrayendo citas textuales y compara vectores semánticos (<code>pgvector</code>) entre compañeros, mientras el docente conserva el 100% de la decisión final.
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
                Si un documento fue generado con IA y subido sin proceso en el editor, la calificación queda condicionada a responder 3 preguntas orales sobre ese mismo documento en el aula.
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
              Accede ahora al portal docente o estudiantil para explorar las Unidades 1 a 5 de Fundamentos de Programación, el Simulador de Grupo y la Sábana Oficial de Calificaciones.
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
