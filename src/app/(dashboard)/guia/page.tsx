'use client';

import React, { useState } from 'react';
import {
  HelpCircle,
  ShieldCheck,
  Activity,
  Sparkles,
  RefreshCw,
  BookOpenCheck,
  Users,
  CheckCircle2,
} from 'lucide-react';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';

const PROTOCOL_PILLARS = [
  {
    id: 'human-in-the-loop',
    title: '1. Evaluación Asistida Human-in-the-Loop',
    icon: Sparkles,
    badge: 'El Docente Siempre Decide',
    summary:
      'Gemini 3.8 Flash analiza la entrega del estudiante contra cada criterio de la rúbrica oficial extrayendo citas textuales como evidencia, pero ninguna calificación es definitiva ni visible para el alumno hasta que el docente la revisa, ajusta y aprueba.',
    points: [
      'La IA actúa como copiloto formativo, nunca como juez automático inapelable.',
      'El docente puede modificar individualmente el puntaje (0–100) y la retroalimentación de cualquier criterio antes de publicar.',
      'El acta oficial puede imprimirse o exportarse como PDF con folio de entrega y firmas.',
    ],
  },
  {
    id: 'telemetria',
    title: '2. Telemetría Forense de Trazabilidad Cognitiva',
    icon: Activity,
    badge: 'Transparencia No Punitiva',
    summary:
      'El editor integrado registra métricas de construcción progresiva para respaldar la autoría intelectual del estudiante sin bloquear jamás su entrega.',
    points: [
      'Tiempo activo de edición y pulsaciones reales frente a tiempo fuera de ventana o cambios de pestaña.',
      'Proporción de escritura manual (typed_ratio) frente a pegado acumulado para detectar tanto pegados masivos (>250 chars) como pegado fraccionado.',
      'Snapshots automáticos de evolución (Inicio → Desarrollo → Borrador → Entrega Final) que conforman una línea de tiempo auditable.',
    ],
  },
  {
    id: 'defensa-oral',
    title: '3. Defensa Oral Generativa y Similitud Vectorial',
    icon: ShieldCheck,
    badge: 'Verificación de Autoría en Aula',
    summary:
      'Cuando se detecta inserción masiva sin edición (<45s con >1,000 caracteres) o alta similitud semántica en pgvector entre compañeros, la calificación queda condicionada a defensa oral.',
    points: [
      'El sistema genera automáticamente 3 preguntas técnicas personalizadas sobre fragmentos exactos del trabajo del alumno.',
      'El alumno puede consultar sus 3 preguntas asignadas en su boleta para prepararse antes de la sesión presencial.',
      'El docente marca en vivo cada pregunta defendida con éxito (X / 3) y aplica el ajuste directo a la calificación.',
    ],
  },
  {
    id: 'segunda-oportunidad',
    title: '4. Modelo por Competencias TecNM y Segundas Oportunidades',
    icon: RefreshCw,
    badge: 'Acreditación Mínima: 70.0',
    summary:
      'Alineado al lineamiento académico del Tecnológico Nacional de México (TecNM / ITZ), toda unidad requiere un puntaje mínimo de 70/100 para acreditar la competencia.',
    points: [
      'Si un alumno obtiene menos de 70/100 en primera oportunidad, el docente puede habilitar el botón "Autorizar Segunda Oportunidad (Re-entrega)".',
      'El sistema conserva el Intento #1 como historial auditable y desbloquea el editor para el envío y evaluación del Intento #2.',
      'La Sábana de Calificaciones pondera automáticamente las Unidades 1 a 5 según el Encuadre Didáctico y exporta a Excel (CSV UTF-8 BOM).',
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: '¿Se bloquea mi entrega si pego un fragmento de código desde mi IDE local?',
    a: 'No. Class IA nunca bloquea tu entrega por pegar texto o código. El sistema registra el evento en la telemetría para transparencia y genera 3 preguntas de defensa oral sobre tu código; si comprendes lo que implementaste y lo defiendes en clase, obtendrás el 100% de tu calificación.',
  },
  {
    q: '¿Cómo funciona la detección de similitud entre compañeros?',
    a: 'Al entregar, el texto del editor y el contenido extraído de tus archivos adjuntos (.py, .java, .cpp, .pdf, .docx, .sql) se convierten en un vector semántico de 768 dimensiones mediante gemini-embedding-001 y se comparan en PostgreSQL (pgvector) contra las demás entregas de la misma tarea.',
  },
  {
    q: '¿Qué pasa si pierdo conexión a internet mientras redacto en el editor?',
    a: 'El editor guarda automáticamente un respaldo en el almacenamiento local de tu navegador cada 5 segundos (incluyendo tu texto y tu tiempo activo acumulado). Al recargar o recuperar conexión, tu avance se restaura intacto.',
  },
];

export default function GuiaProtocoloAcademicoPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Class IA', href: '/' },
          { label: 'Centro de Ayuda y Protocolo Académico TecNM / ITZ' },
        ]}
      />

      {/* Cabecera */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-indigo-950 via-indigo-900 to-slate-900 p-6 text-white shadow-md">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-indigo-200">
          <BookOpenCheck className="h-3.5 w-3.5" />
          Normativa de Integridad Cognitiva • TecNM / ITZ
        </span>
        <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
          Guía Institucional y Protocolo de Evaluación Asistida por IA
        </h1>
        <p className="mt-2 max-w-3xl text-xs leading-relaxed text-indigo-100 sm:text-sm">
          Conoce cómo <strong>Class IA</strong> combina evaluación formativa por competencias, trazabilidad cognitiva transparente y defensa oral presencial para garantizar justicia académica.
        </p>
      </div>

      {/* Los 4 Pilares del Protocolo */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {PROTOCOL_PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-indigo-50 px-3 py-0.5 text-[11px] font-extrabold text-indigo-700">
                    {pillar.badge}
                  </span>
                </div>

                <h2 className="mt-3 text-base font-bold text-slate-900">
                  {pillar.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {pillar.summary}
                </p>

                <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                  {pillar.points.map((pt, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-700"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      {/* Preguntas Frecuentes (FAQ) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <HelpCircle className="h-5 w-5 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">
            Preguntas Frecuentes de Docentes y Estudiantes
          </h2>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="py-3">
                <button
                  type="button"
                  onClick={() =>
                    setOpenFaq((prev) => (prev === idx ? null : idx))
                  }
                  className="flex w-full items-center justify-between text-left text-xs font-bold text-slate-900 sm:text-sm"
                >
                  <span>{item.q}</span>
                  <span className="ml-2 text-indigo-600">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>
                {isOpen && (
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
