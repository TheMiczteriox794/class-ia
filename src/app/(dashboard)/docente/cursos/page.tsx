'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  Copy,
  Check,
  BookOpen,
  ArrowRight,
  Loader2,
  Calendar,
  KeyRound,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface CourseRow {
  id: string;
  title: string;
  description: string | null;
  academic_period: string;
  invite_code: string;
  is_active: boolean;
  created_at: string;
}

export default function DocenteCursosPage() {
  const supabase = createSupabaseBrowserClient();

  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [academicPeriod, setAcademicPeriod] = useState('2026-2');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('teacher_id', user.id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setCourses(data as CourseRow[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsCreating(true);
    setErrorMsg(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error('Debes iniciar sesión como docente para crear una materia.');
      }

      // Al insertar en courses, PostgreSQL genera automáticamente el invite_code de 6 caracteres
      // y el trigger trg_auto_create_course_units crea las Unidades 1, 2, 3, 4 y 5.
      const { data, error } = await supabase
        .from('courses')
        .insert({
          teacher_id: user.id,
          title: title.trim(),
          description: description.trim() || null,
          academic_period: academicPeriod.trim() || '2026-2',
        })
        .select()
        .single();

      if (error) throw error;

      if (data) {
        setCourses((prev) => [data as CourseRow, ...prev]);
        setTitle('');
        setDescription('');
        setShowCreateForm(false);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo crear la materia.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopyInviteCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <BookOpen className="h-3.5 w-3.5" />
            Gestión Académica Docente
          </span>
          <h1 className="mt-1.5 text-2xl font-bold text-slate-900">
            Mis Materias y Unidades
          </h1>
          <p className="text-sm text-slate-500">
            Crea una materia para generar automáticamente su código de invitación de 6 caracteres y sus Unidades 1 a 5.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Nueva Materia
        </button>
      </div>

      {/* Formulario Desplegable para Crear Materia */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateCourse}
          className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-md"
        >
          <h2 className="text-base font-bold text-slate-900">
            Crear Nueva Materia Universitaria
          </h2>
          <p className="text-xs text-slate-500">
            Se estructurará automáticamente en 5 Unidades con un código único de acceso para tus alumnos.
          </p>

          {errorMsg && (
            <div className="mt-3 rounded-lg bg-rose-50 p-3 text-xs font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Nombre de la Materia *
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Fundamentos de Programación"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Periodo Académico
              </label>
              <input
                type="text"
                value={academicPeriod}
                onChange={(e) => setAcademicPeriod(e.target.value)}
                placeholder="Ej. 2026-2"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700">
                Descripción / Objetivo General
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Breve síntesis del programa de la asignatura..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {isCreating && <Loader2 className="h-4 w-4 animate-spin" />}
              Crear Materia y Generar Código
            </button>
          </div>
        </form>
      )}

      {/* Listado de Materias */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-slate-200/60"
            />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-bold text-slate-800">
            Aún no has creado ninguna materia
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Haz clic en &ldquo;Nueva Materia&rdquo; para comenzar a diseñar tus Unidades 1 a 5 y rúbricas con IA.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <div
              key={course.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    <Calendar className="h-3 w-3" />
                    {course.academic_period}
                  </span>

                  {/* Botón de Copiar invite_code de 6 caracteres con 1 clic */}
                  <button
                    type="button"
                    onClick={() => handleCopyInviteCode(course.invite_code)}
                    title="Copiar código de invitación de 6 caracteres"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-indigo-700 hover:bg-indigo-100"
                  >
                    <KeyRound className="h-3 w-3" />
                    {course.invite_code}
                    {copiedCode === course.invite_code ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-indigo-500" />
                    )}
                  </button>
                </div>

                <h2 className="mt-3 text-lg font-bold text-slate-900">
                  {course.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                  {course.description ||
                    'Curso estructurado en 5 unidades con evaluación asistida por IA y trazabilidad cognitiva.'}
                </p>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4">
                <Link
                  href={`/docente/cursos/${course.id}`}
                  className="inline-flex w-full items-center justify-between rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-600"
                >
                  <span>Gestionar Unidades (1–5) y Tareas</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
