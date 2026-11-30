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
  Hash,
  Users,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface CourseRow {
  id: string;
  title: string;
  description: string | null;
  academic_period: string;
  course_code?: string;
  group_name?: string;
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
  const [courseCode, setCourseCode] = useState('SCD-1008');
  const [groupName, setGroupName] = useState('1SA');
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
        throw new Error(
          'Debes iniciar sesión como docente para crear una materia.'
        );
      }

      const { data, error } = await supabase
        .from('courses')
        .insert({
          teacher_id: user.id,
          title: title.trim(),
          course_code: courseCode.trim().toUpperCase() || 'SCD-1008',
          group_name: groupName.trim().toUpperCase() || '1SA',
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
      {/* Cabecera Institucional */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1B396A]">
            <BookOpen className="h-3.5 w-3.5" />
            Catálogo Docente de Asignaturas • TecNM / ITZ
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#0F172A]">
            Asignaturas, Grupos e Instrumentación (U1–U5)
          </h1>
          <p className="mt-0.5 text-xs text-[#475569] sm:text-sm">
            Registra la clave oficial de asignatura, grupo y estructura automáticamente sus Unidades 1 a 5 y sábana de calificaciones.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#1B396A] sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          Dar de Alta Asignatura
        </button>
      </div>

      {/* Formulario Desplegable para Crear Materia */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateCourse}
          className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-md"
        >
          <h2 className="text-base font-bold text-slate-900">
            Alta de Asignatura y Grupo Oficial (TecNM / ITZ)
          </h2>
          <p className="text-xs text-slate-500">
            Se estructurará automáticamente en 5 Unidades con tablón de anuncios, padrón de control escolar y libro de calificaciones CSV.
          </p>

          {errorMsg && (
            <div className="mt-3 rounded-lg bg-rose-50 p-3 text-xs font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Nombre de la Asignatura *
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
                Clave de Asignatura *
              </label>
              <div className="relative mt-1">
                <Hash className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value.toUpperCase())}
                  placeholder="SCD-1008"
                  className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 font-mono text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Grupo y Periodo *
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value.toUpperCase())}
                  placeholder="1SA"
                  title="Grupo (ej. 1SA)"
                  className="w-20 rounded-xl border border-slate-200 px-2.5 py-2 text-center font-mono text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={academicPeriod}
                  onChange={(e) => setAcademicPeriod(e.target.value)}
                  placeholder="2026-2"
                  title="Periodo escolar"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-700">
                Competencia General de la Asignatura
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe la competencia específica que el estudiante desarrollará durante las 5 unidades..."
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
              Registrar Asignatura y Generar Código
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
              className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-slate-200/60"
            />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-bold text-slate-800">
            Aún no has dado de alta ninguna asignatura
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Haz clic en &ldquo;Nueva Asignatura&rdquo; para configurar tus Unidades 1 a 5, padrón de grupo y rúbricas con IA.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <div
              key={course.id}
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition hover:border-[#1B396A]"
            >
              <div>
                {/* Franja Superior Sólida en Azul Institucional (#0F294A) */}
                <div className="bg-[#0F294A] px-5 py-3.5 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold tracking-wider text-white">
                        {course.course_code || 'SCD-1008'}
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-slate-100">
                        <Users className="h-3 w-3" />
                        Gpo {course.group_name || '1SA'}
                      </span>
                    </div>

                    {/* Botón de Copiar invite_code de 6 caracteres con 1 clic */}
                    <button
                      type="button"
                      onClick={() => handleCopyInviteCode(course.invite_code)}
                      title="Copiar código de invitación de 6 caracteres"
                      className="inline-flex items-center gap-1 rounded border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-white hover:bg-white/20"
                    >
                      <KeyRound className="h-3 w-3 text-slate-200" />
                      {course.invite_code}
                      {copiedCode === course.invite_code ? (
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-slate-200" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="p-5 pb-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                    <Calendar className="h-3 w-3 text-[#1B396A]" />
                    <span>Periodo {course.academic_period}</span>
                  </div>
                  <h2 className="mt-1 text-base font-bold text-[#0F172A]">
                    {course.title}
                  </h2>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#475569]">
                    {course.description ||
                      'Asignatura estructurada en 5 unidades con evaluación por rúbrica y sábana oficial de calificaciones.'}
                  </p>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569]">
                      <span>Progreso Curricular</span>
                      <span>Unidades 1 – 5 Activas</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-[#1B396A]"
                        style={{ width: '100%' }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
                <Link
                  href={`/docente/cursos/${course.id}`}
                  className="inline-flex w-full items-center justify-between rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1B396A]"
                >
                  <span>Unidades, Grupo, Avisos y Sábana</span>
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
