import React from 'react';
import Link from 'next/link';
import {
  Landmark,
  BookOpen,
  GraduationCap,
  ShieldCheck,
  FileCheck2,
  Scale,
  ArrowRight,
  CheckCircle2,
  FileText,
  Users,
  Award,
  Layers,
} from 'lucide-react';

export default function InstitutionalLandingPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] selection:bg-[#0F294A] selection:text-white">
      {/* Franja Institucional Superior */}
      <div className="bg-[#0F294A] px-4 py-1.5 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between text-[11px] font-medium tracking-wide text-slate-200 sm:px-6 lg:px-8">
          <span>
            TECNOLÓGICO NACIONAL DE MÉXICO • INSTITUTO TECNOLÓGICO DE ZACATEPEC
          </span>
          <span className="hidden sm:inline">
            SISTEMA INSTITUCIONAL DE GESTIÓN ACADÉMICA Y EVALUACIÓN POR COMPETENCIAS
          </span>
        </div>
      </div>

      {/* ====================================================================
          ENCABEZADO OFICIAL (BLANCO, SOBRIO Y AUTORITATIVO)
      ==================================================================== */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#0F294A] text-white">
              <Landmark className="h-5 w-5" />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-base font-extrabold tracking-tight text-[#0F294A] sm:text-lg">
                  TecNM • Instituto Tecnológico de Zacatepec
                </span>
                <span className="hidden text-slate-300 sm:inline">|</span>
                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold tracking-wide text-[#1B396A]">
                  Class IA
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/guia"
              className="hidden rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#0F294A] md:inline-block"
            >
              Protocolo Académico
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0F172A] transition hover:border-[#1B396A] hover:text-[#1B396A] sm:text-sm"
            >
              Iniciar Sesión
            </Link>
            <Link
              href="/registro"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1B396A] sm:px-5 sm:text-sm"
            >
              <span>Registro Institucional</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* ====================================================================
          SECCIÓN HERO EDITORIAL (DISEÑO ASIMÉTRICO DE 2 COLUMNAS)
      ==================================================================== */}
      <section className="border-b border-slate-200 bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Columna Izquierda: Discurso Institucional y Acceso al Campus */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 border-l-2 border-[#B45309] bg-slate-50 px-3 py-1">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#B45309]">
                  DEPARTAMENTO DE SISTEMAS Y COMPUTACIÓN • MODELO POR COMPETENCIAS
                </span>
              </div>

              <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-[#0F172A] sm:text-4xl lg:text-[42px]">
                Plataforma de Gestión Académica y Evaluación Formativa con Trazabilidad Cognitiva
              </h1>

              <p className="mt-5 text-base leading-relaxed text-[#475569] sm:text-lg">
                Diseñada bajo los lineamientos académicos del{' '}
                <strong className="font-semibold text-[#0F172A]">
                  Tecnológico Nacional de México
                </strong>
                , Class IA articula la instrumentación didáctica por unidades, la revisión docente asistida por rúbricas analíticas y la verificación de autoría mediante defensa oral en el aula.
              </p>

              <p className="mt-3 text-sm leading-relaxed text-[#475569] sm:text-base">
                Ofrece a los docentes evidencia objetiva del proceso de aprendizaje de cada estudiante, y brinda a las familias y alumnos un entorno formativo transparente, libre de juicios automatizados arbitrarios y centrado en el desarrollo de criterio profesional propio.
              </p>

              {/* Botones Formales de Acceso al Campus */}
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2.5 rounded-lg bg-[#0F294A] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#1B396A]"
                >
                  <BookOpen className="h-4 w-4 text-slate-200" />
                  <span>Acceso al Portal Docente</span>
                </Link>

                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2.5 rounded-lg border border-[#1B396A] bg-white px-6 py-3.5 text-sm font-bold text-[#0F294A] transition hover:bg-slate-50"
                >
                  <GraduationCap className="h-4 w-4 text-[#1B396A]" />
                  <span>Acceso al Portal Estudiantil</span>
                </Link>

                <Link
                  href="/registro"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-3.5 text-sm font-semibold text-[#475569] transition hover:text-[#0F294A]"
                >
                  <span>Solicitar Alta</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {/* Indicadores Institucionales Sobrios */}
              <div className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-200 pt-8">
                <div>
                  <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Instrumentación Oficial
                  </span>
                  <p className="mt-1 text-xl font-extrabold text-[#0F294A] sm:text-2xl">
                    Unidades 1 – 5
                  </p>
                  <p className="mt-0.5 text-xs text-[#475569]">
                    Acreditación mínima &ge; 70 pts
                  </p>
                </div>

                <div>
                  <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Formatos Auditables
                  </span>
                  <p className="mt-1 text-xl font-extrabold text-[#0F294A] sm:text-2xl">
                    DOCX • PDF • Código
                  </p>
                  <p className="mt-0.5 text-xs text-[#475569]">
                    Lectura integral y editor propio
                  </p>
                </div>

                <div>
                  <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Gobernanza Académica
                  </span>
                  <p className="mt-1 text-xl font-extrabold text-[#065F46] sm:text-2xl">
                    100% Docente
                  </p>
                  <p className="mt-0.5 text-xs text-[#475569]">
                    Supervisión Human-in-the-Loop
                  </p>
                </div>
              </div>
            </div>

            {/* Columna Derecha: Tarjeta Arquitectónica — Expediente de Evaluación Institucional */}
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                {/* Cabecera del Expediente */}
                <div className="border-b border-slate-200 bg-[#0F294A] px-6 py-4 text-white">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-slate-300">
                      EXPEDIENTE DE EVALUACIÓN INSTITUCIONAL
                    </span>
                    <span className="rounded border border-white/20 bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                      SCD-1008 • GPO 1SA
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-base font-bold text-white">
                    Arquitectura de Evaluación en Tres Capas
                  </h2>
                  <p className="text-xs text-slate-300">
                    Ingeniería en Sistemas Computacionales • Fundamentos de Programación
                  </p>
                </div>

                {/* Cuerpo del Expediente: Las 3 Capas del Sistema */}
                <div className="divide-y divide-slate-200 p-6">
                  {/* Capa 01 */}
                  <div className="pb-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-300 bg-slate-50 font-mono text-xs font-bold text-[#0F294A]">
                          01
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-[#0F172A]">
                            Instrumentación por Unidades (1–5)
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                            Estructuración curricular con competencias específicas, ponderación oficial por unidad, rúbricas analíticas ponderadas y control de primera y segunda oportunidad.
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold uppercase text-[#1B396A]">
                        Curricular
                      </span>
                    </div>
                  </div>

                  {/* Capa 02 */}
                  <div className="py-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-300 bg-slate-50 font-mono text-xs font-bold text-[#0F294A]">
                          02
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-[#0F172A]">
                            Auditoría de Trazabilidad y Autoría
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                            Registro transparente de evolución de borradores, tiempo efectivo de construcción, análisis de documentos adjuntos (<code>.docx</code>, <code>.pdf</code>, <code>.py</code>) y verificación semántica entre pares.
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase text-[#92400E]">
                        Diagnóstico
                      </span>
                    </div>
                  </div>

                  {/* Capa 03 */}
                  <div className="pt-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-300 bg-slate-50 font-mono text-xs font-bold text-[#0F294A]">
                          03
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-[#0F172A]">
                            Dictamen Docente y Defensa Oral
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                            Generación de 3 preguntas técnicas sobre la propia entrega del alumno para verificación presencial en aula. El profesor titular emite y firma el acta definitiva.
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-[#065F46]">
                        Resolución
                      </span>
                    </div>
                  </div>
                </div>

                {/* Pie Técnico del Expediente */}
                <div className="border-t border-slate-200 bg-slate-50 px-6 py-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#475569]">
                      Estado del Protocolo de Evaluación
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#065F46]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Vigente • Ciclo Escolar 2026
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          PILARES ACADÉMICOS (3 COLUMNAS SOBRIAS)
      ==================================================================== */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="text-xs font-bold uppercase tracking-widest text-[#B45309]">
              FUNDAMENTO PEDAGÓGICO Y NORMATIVO
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
              Rigor académico y certidumbre formativa en la educación superior
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#475569] sm:text-base">
              El sistema sustituye las métricas opacas de detección por un modelo auditable que protege al estudiante dedicado y proporciona al cuerpo docente instrumentos objetivos de evaluación.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {/* Pilar 1 */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 border-t-2 border-t-[#0F294A] bg-white p-6 shadow-xs">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#475569]">
                    PILAR I
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-[#0F294A]">
                    <FileCheck2 className="h-5 w-5" />
                  </div>
                </div>

                <h3 className="mt-4 text-lg font-bold text-[#0F172A]">
                  Evaluación por Rúbricas y Competencias TecNM
                </h3>

                <p className="mt-2.5 text-xs leading-relaxed text-[#475569] sm:text-sm">
                  Cada asignatura se organiza conforme a la instrumentación didáctica oficial en 5 unidades temáticas. Las entregas son analizadas criterio por criterio extrayendo citas textuales de evidencia y generando retroalimentación formativa que el docente valida antes de su publicación en la sábana oficial.
                </p>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4 text-xs font-semibold text-[#1B396A]">
                Rúbricas ponderadas • Sábana CSV oficial
              </div>
            </div>

            {/* Pilar 2 */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 border-t-2 border-t-[#1B396A] bg-white p-6 shadow-xs">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#475569]">
                    PILAR II
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-[#1B396A]">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                </div>

                <h3 className="mt-4 text-lg font-bold text-[#0F172A]">
                  Transparencia y Trazabilidad del Proceso de Estudio
                </h3>

                <p className="mt-2.5 text-xs leading-relaxed text-[#475569] sm:text-sm">
                  El entorno de trabajo documenta el desarrollo progresivo del alumno (hitos de construcción, tiempo activo y respaldo automático), además de procesar documentos externos en formato Word (<code>.docx</code>), <code>.pdf</code> y código fuente (<code>.py</code>, <code>.java</code>, <code>.cpp</code>) sin bloquear jamás el envío de una práctica.
                </p>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4 text-xs font-semibold text-[#1B396A]">
                Bitácora evolutiva • Comparación vectorial entre pares
              </div>
            </div>

            {/* Pilar 3 */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 border-t-2 border-t-[#B45309] bg-white p-6 shadow-xs">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#475569]">
                    PILAR III
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-[#B45309]">
                    <Scale className="h-5 w-5" />
                  </div>
                </div>

                <h3 className="mt-4 text-lg font-bold text-[#0F172A]">
                  Defensa Oral y Segundas Oportunidades
                </h3>

                <p className="mt-2.5 text-xs leading-relaxed text-[#475569] sm:text-sm">
                  Cuando una entrega presenta inserción directa sin proceso de edición en plataforma, la calificación no se anula arbitrariamente: queda condicionada a la defensa oral de 3 preguntas formuladas a partir del propio documento del estudiante, o a la apertura de una Segunda Oportunidad para acreditar la competencia (&ge; 70).
                </p>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4 text-xs font-semibold text-[#92400E]">
                Verificación en aula • Acta de revisión imprimible
              </div>
            </div>
          </div>

          {/* Bloque Informativo Institucional para la Comunidad Universitaria */}
          <div className="mt-12 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8">
                <span className="text-xs font-bold uppercase tracking-wider text-[#1B396A]">
                  COMPROMISO CON LA COMUNIDAD UNIVERSITARIA Y LAS FAMILIAS
                </span>
                <h3 className="mt-1.5 text-xl font-bold text-[#0F172A]">
                  Formación de ingenieros con criterio propio y ética profesional
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#475569] sm:text-sm">
                  En el Instituto Tecnológico de Zacatepec promovemos el uso responsable de la tecnología. Class IA asegura que las herramientas de inteligencia artificial sirvan como apoyo formativo sin sustituir el razonamiento lógico, la capacidad de programación ni la expresión técnica oral que distinguen a nuestros egresados.
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row lg:col-span-4 lg:justify-end">
                <Link
                  href="/guia"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-[#0F172A] transition hover:border-[#0F294A] hover:text-[#0F294A]"
                >
                  <FileText className="h-4 w-4 text-[#1B396A]" />
                  <span>Consultar Protocolo Académico</span>
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#1B396A]"
                >
                  <span>Ingresar al Campus</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          FOOTER INSTITUCIONAL (AZUL MARINO #0F294A)
      ==================================================================== */}
      <footer className="border-t border-slate-800 bg-[#0F294A] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="md:col-span-6">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white">
                  <Landmark className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">
                    Tecnológico Nacional de México
                  </p>
                  <p className="text-xs text-slate-300">
                    Instituto Tecnológico de Zacatepec • Departamento de Sistemas y Computación
                  </p>
                </div>
              </div>
              <p className="mt-4 max-w-md text-xs leading-relaxed text-slate-300">
                Calzada Tecnológico No. 27, Zacatepec de Hidalgo, Morelos, México. C.P. 62780. Plataforma académica de evaluación formativa, instrumentación por competencias y trazabilidad cognitiva.
              </p>
            </div>

            <div className="md:col-span-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Accesos del Sistema
              </h4>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <Link
                    href="/login"
                    className="text-slate-300 transition hover:text-white"
                  >
                    Portal Docente Titular
                  </Link>
                </li>
                <li>
                  <Link
                    href="/login"
                    className="text-slate-300 transition hover:text-white"
                  >
                    Portal del Estudiante
                  </Link>
                </li>
                <li>
                  <Link
                    href="/registro"
                    className="text-slate-300 transition hover:text-white"
                  >
                    Registro con Correo Institucional
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Normatividad y Documentación
              </h4>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <Link
                    href="/guia"
                    className="text-slate-300 transition hover:text-white"
                  >
                    Protocolo Académico de Evaluación e IA
                  </Link>
                </li>
                <li className="text-slate-400">
                  Lineamientos de Acreditación por Competencias (U1–U5)
                </li>
                <li className="text-slate-400">
                  Política de Supervisión Docente (Human-in-the-Loop)
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row">
            <p>
              &copy; {new Date().getFullYear()} Tecnológico Nacional de México / Instituto Tecnológico de Zacatepec • Class IA.
            </p>
            <p>
              Ingeniería en Sistemas Computacionales • Estándar Académico Institucional
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
