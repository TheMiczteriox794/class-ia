'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck2,
  HelpCircle,
  Megaphone,
  ArrowRight,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';

interface CalendarEventItem {
  id: string;
  title: string;
  dateIso: string;
  courseId: string;
  courseTitle: string;
  courseCode: string;
  unitNumber?: number;
  eventType: 'tarea' | 'quiz' | 'anuncio';
  href: string;
  statusLabel?: string;
}

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export default function CalendarioAcademicoPage() {
  const supabase = createSupabaseBrowserClient();

  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<'docente' | 'alumno'>('alumno');
  const [events, setEvents] = useState<CalendarEventItem[]>([]);

  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(
    () => new Date()
  );
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const loadAcademicCalendar = useCallback(async () => {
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
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    const userRole: 'docente' | 'alumno' =
      prof?.role === 'docente' || user.user_metadata?.role === 'docente'
        ? 'docente'
        : 'alumno';
    setRole(userRole);

    const { data: coursesData } = await supabase
      .from('courses')
      .select(
        `
        id,
        title,
        course_code,
        course_units (
          id,
          unit_number,
          assignments (
            id,
            title,
            due_at,
            is_published,
            assignment_status
          )
        ),
        course_quizzes (
          id,
          title,
          created_at,
          is_published
        ),
        course_announcements (
          id,
          title,
          category,
          is_pinned,
          created_at
        )
      `
      )
      .order('created_at', { ascending: false });

    if (coursesData) {
      const collected: CalendarEventItem[] = [];

      coursesData.forEach((c: Record<string, unknown>) => {
        const cId = String(c.id);
        const cTitle = String(c.title);
        const cCode = String(c.course_code || 'SCD-1008');

        // 1. Tareas por Unidad
        const units = Array.isArray(c.course_units) ? c.course_units : [];
        units.forEach((u: Record<string, unknown>) => {
          const uNum = Number(u.unit_number);
          const assigns = Array.isArray(u.assignments) ? u.assignments : [];
          assigns.forEach((a: Record<string, unknown>) => {
            if (userRole === 'alumno' && !a.is_published) return;
            collected.push({
              id: `assign-${a.id}`,
              title: String(a.title),
              dateIso: String(a.due_at),
              courseId: cId,
              courseTitle: cTitle,
              courseCode: cCode,
              unitNumber: uNum,
              eventType: 'tarea',
              statusLabel: String(a.assignment_status || 'publicada'),
              href:
                userRole === 'docente'
                  ? `/docente/cursos/${cId}/tareas/${a.id}`
                  : `/alumno/cursos/${cId}/tareas/${a.id}`,
            });
          });
        });

        // 2. Quizzes Diagnósticos
        const quizzes = Array.isArray(c.course_quizzes)
          ? c.course_quizzes
          : [];
        quizzes.forEach((q: Record<string, unknown>) => {
          if (userRole === 'alumno' && !q.is_published) return;
          collected.push({
            id: `quiz-${q.id}`,
            title: String(q.title),
            dateIso: String(q.created_at),
            courseId: cId,
            courseTitle: cTitle,
            courseCode: cCode,
            eventType: 'quiz',
            href:
              userRole === 'docente'
                ? `/docente/cursos/${cId}`
                : `/alumno/cursos/${cId}`,
          });
        });

        // 3. Anuncios Fijados o de Examen
        const anns = Array.isArray(c.course_announcements)
          ? c.course_announcements
          : [];
        anns.forEach((ann: Record<string, unknown>) => {
          if (!ann.is_pinned && ann.category !== 'examen') return;
          collected.push({
            id: `ann-${ann.id}`,
            title: String(ann.title),
            dateIso: String(ann.created_at),
            courseId: cId,
            courseTitle: cTitle,
            courseCode: cCode,
            eventType: 'anuncio',
            href:
              userRole === 'docente'
                ? `/docente/cursos/${cId}`
                : `/alumno/cursos/${cId}`,
          });
        });
      });

      collected.sort(
        (a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime()
      );
      setEvents(collected);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadAcademicCalendar();
  }, [loadAcademicCalendar]);

  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();

  // Construir celdas del mes
  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{
      dayNumber: number | null;
      dateKey: string | null;
      dayEvents: CalendarEventItem[];
    }> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dayNumber: null, dateKey: null, dayEvents: [] });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(
        d
      ).padStart(2, '0')}`;
      const dayEvents = events.filter((ev) => {
        const dt = new Date(ev.dateIso);
        const evKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
          2,
          '0'
        )}-${String(dt.getDate()).padStart(2, '0')}`;
        return evKey === dateKey;
      });
      cells.push({ dayNumber: d, dateKey, dayEvents });
    }

    return cells;
  }, [events, month, year]);

  const filteredEvents = useMemo(() => {
    if (!selectedDayKey) return events;
    return events.filter((ev) => {
      const dt = new Date(ev.dateIso);
      const evKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(dt.getDate()).padStart(2, '0')}`;
      return evKey === selectedDayKey;
    });
  }, [events, selectedDayKey]);

  const handlePrevMonth = () => {
    setSelectedDayKey(null);
    setCurrentMonthDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setSelectedDayKey(null);
    setCurrentMonthDate(new Date(year, month + 1, 1));
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200/70 lg:col-span-7" />
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200/70 lg:col-span-5" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          {
            label: role === 'docente' ? 'Portal Docente' : 'Portal Alumno',
            href: role === 'docente' ? '/docente' : '/alumno',
          },
          { label: 'Calendario Académico Unificado' },
        ]}
      />

      {/* Cabecera */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
            <CalendarIcon className="h-3.5 w-3.5" />
            Agenda Semestral TecNM / ITZ
          </span>
          <h1 className="mt-1.5 text-2xl font-bold text-slate-900">
            Calendario Académico Unificado
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Concentra todas las fechas límite de entregas, evaluaciones diagnósticas y avisos oficiales de tus asignaturas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[140px] text-center text-sm font-extrabold text-slate-900">
            {MONTH_NAMES[month]} {year}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Grilla Mensual + Lista de Eventos */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Calendario Mensual Interactivo */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1.5">
                {w}
              </div>
            ))}
          </div>

          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) => {
              if (!cell.dayNumber || !cell.dateKey) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="h-20 rounded-xl bg-slate-50/50 sm:h-24"
                  />
                );
              }

              const isSelected = selectedDayKey === cell.dateKey;
              const hasEvents = cell.dayEvents.length > 0;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() =>
                    setSelectedDayKey((prev) =>
                      prev === cell.dateKey ? null : cell.dateKey
                    )
                  }
                  className={`flex h-20 flex-col justify-between rounded-xl border p-2 text-left transition sm:h-24 ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20'
                      : hasEvents
                      ? 'border-indigo-200 bg-white hover:border-indigo-400'
                      : 'border-slate-100 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-extrabold ${
                        isSelected
                          ? 'text-indigo-700'
                          : hasEvents
                          ? 'text-slate-900'
                          : 'text-slate-500'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {hasEvents && (
                      <span className="rounded-full bg-indigo-600 px-1.5 py-0.2 text-[10px] font-extrabold text-white">
                        {cell.dayEvents.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 overflow-hidden">
                    {cell.dayEvents.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className={`truncate rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          ev.eventType === 'tarea'
                            ? 'bg-indigo-100 text-indigo-900'
                            : ev.eventType === 'quiz'
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {ev.title}
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Lista Cronológica de Eventos y Entregas */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {selectedDayKey
                  ? `Eventos del ${selectedDayKey}`
                  : 'Todos los Eventos Académicos'}
              </h2>
              <p className="text-xs text-slate-500">
                Haz clic en cualquier actividad para abrir su espacio de trabajo.
              </p>
            </div>
            {selectedDayKey && (
              <button
                type="button"
                onClick={() => setSelectedDayKey(null)}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                Ver todos
              </button>
            )}
          </div>

          {filteredEvents.length === 0 ? (
            <div className="py-12 text-center">
              <Clock className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-xs font-bold text-slate-600">
                No hay actividades programadas para la selección actual
              </p>
            </div>
          ) : (
            <div className="mt-4 max-h-[520px] space-y-3 overflow-y-auto pr-1">
              {filteredEvents.map((ev) => (
                <Link
                  key={ev.id}
                  href={ev.href}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 transition hover:border-indigo-300 hover:bg-white"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-indigo-950 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                        {ev.courseCode}
                      </span>
                      {ev.unitNumber && (
                        <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                          Unidad {ev.unitNumber}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          ev.eventType === 'tarea'
                            ? 'bg-indigo-100 text-indigo-800'
                            : ev.eventType === 'quiz'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {ev.eventType === 'tarea' ? (
                          <FileCheck2 className="h-3 w-3" />
                        ) : ev.eventType === 'quiz' ? (
                          <HelpCircle className="h-3 w-3" />
                        ) : (
                          <Megaphone className="h-3 w-3" />
                        )}
                        {ev.eventType}
                      </span>
                    </div>

                    <p className="text-xs font-bold text-slate-900 sm:text-sm">
                      {ev.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {ev.courseTitle} •{' '}
                      {new Date(ev.dateIso).toLocaleString()}
                    </p>
                  </div>

                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
