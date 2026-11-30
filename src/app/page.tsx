import React from 'react';
import Link from 'next/link';
import {
  BrainCircuit,
  ShieldCheck,
  Sparkles,
  Activity,
  HelpCircle,
  Table,
  ArrowRight,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  BarChart3,
} from 'lucide-react';

export default function InstitutionalLandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Barra de Navegación Superior Institucional */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
              <BrainCircuit className="h-6 w-6" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-white">
                Class IA
              </span>
              <span className="ml-2 hidden rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-300 sm:inline-block">
                Estándar TecNM / ITZ
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/10 sm:text-sm"
            >
              Iniciar Sesión
            </Link>
            <Link
              href="/registro"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-indigo-600/30 transition hover:bg-indigo-500 sm:text-sm"
            >
              <span>Registro Institucional</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Sección Hero Principal */}
      <section className="relative overflow-hidden border-b border-white/10 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-4 py-1.5 text-xs font-bold text-indigo-200">
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
              Plataforma Académica de Evaluación Formativa e Integridad Cognitiva
            </span>
            <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Evaluación por Competencias con{' '}
              <span className="bg-gradient-to-r from-indigo-400 via-violet-300 to-emerald-300 bg-clip-text text-transparent">
                Trazabilidad Cognitiva y Human-in-the-Loop
              </span>
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-slate-300 sm:text-base">
              Diseñado bajo el modelo educativo del{' '}
              <strong className="text-white">
                Tecnológico Nacional de México (TecNM / ITZ)
              </strong>
              . Audita la construcción real del conocimiento mediante telemetría forense no punitiva, embeddings vectoriales en{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-indigo-200">
                pgvector
              </code>
              , evaluación por rúbrica con Gemini 3.8 Flash y generador automático de preguntas de Defensa Oral.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/registro"
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-500 sm:w-auto"
              >
                <BookOpen className="h-4 w-4" />
                Soy Docente • Crear Asignatura
              </Link>
              <Link
                href="/registro"
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-extrabold text-white transition hover:bg-white/10 sm:w-auto"
              >
                <GraduationCap className="h-4 w-4 text-emerald-400" />
                Soy Alumno • Unirme con Código
              </Link>
            </div>
          </div>

          {/* Demostración Visual de los 4 Pilares Arquitectónicos */}
          <div className="mt-16 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                <Activity className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-white">
                1. Telemetría Anti-Delegación
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Registra tiempo activo, salidas de pestaña, ratio de escritura manual vs. pegado fraccionado (
                <code>typed_ratio</code>) y snapshots de evolución del texto.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-white">
                2. Evaluación Human-in-the-Loop
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Gemini 3.8 Flash evalúa cada criterio de la rúbrica extrayendo citas textuales y cruza similitud semántica en{' '}
                <code>pgvector</code>; el docente aprueba la nota final.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                <HelpCircle className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-white">
                3. Defensa Oral Generativa
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Genera 3 preguntas técnicas personalizadas sobre el código o ensayo del alumno para verificar autoría en clase con ajuste directo de calificación.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                <Table className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-white">
                4. Sábana y Analítica TecNM
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Instrumentación didáctica de Unidades 1 a 5, segundas oportunidades, quizzes con IA, analítica de riesgo y exportación CSV UTF-8 BOM para Excel.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Sección de Flujo Institucional por Competencias */}
      <section className="py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-white/10 bg-gradient-to-r from-indigo-950/80 via-slate-900 to-slate-900 p-6 sm:p-10">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-4">
                <span className="text-xs font-bold uppercase tracking-widest text-indigo-400">
                  Arquitectura de Grado Producción
                </span>
                <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                  Listo para Control Escolar y Acreditación Académica
                </h2>
                <ul className="space-y-2.5 text-xs text-slate-300 sm:text-sm">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      <strong>Encuadre Ponderado:</strong> Unidades 1 a 5 con competencia específica, temario y porcentaje real en la nota final.
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      <strong>Segundas Oportunidades Auditables:</strong> Historial completo del Intento #1 y re-evaluación controlada del Intento #2.
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      <strong>Actas Oficiales en PDF y Sábana Excel:</strong> Impresión de acta individual con firmas y exportación masiva con Número de Control.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-3 rounded-2xl border border-white/10 bg-slate-950/80 p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-indigo-300">
                    Acceso Institucional Directo
                  </span>
                  <BarChart3 className="h-5 w-5 text-indigo-400" />
                </div>
                <p className="text-xs text-slate-400">
                  Ingresa a tu cuenta de Docente o Estudiante para gestionar tus materias del semestre actual.
                </p>
                <div className="mt-2 flex flex-col gap-2.5">
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-xs font-extrabold text-white hover:bg-indigo-500 sm:text-sm"
                  >
                    <span>Entrar al Portal Académico</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/registro"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/10"
                  >
                    Crear Cuenta Nueva (Docente / Alumno)
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
