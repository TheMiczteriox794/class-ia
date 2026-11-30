'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  User,
  Building2,
  Mail,
  ShieldCheck,
  Save,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Hash,
  Layers,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

const TECNM_DEPARTMENTS = [
  'Sistemas y Computación',
  'Ingeniería Industrial',
  'Eléctrica y Electrónica',
  'Ciencias Económico-Administrativas',
  'Ciencias Básicas',
  'Química y Bioquímica',
  'Metal-Mecánica',
  'Ciencias de la Tierra',
];

export default function PerfilPage() {
  const supabase = createSupabaseBrowserClient();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [role, setRole] = useState<'docente' | 'alumno'>('alumno');
  const [fullName, setFullName] = useState<string>('');
  const [studentId, setStudentId] = useState<string>('');
  const [department, setDepartment] = useState<string>(
    'Sistemas y Computación'
  );
  const [institution, setInstitution] = useState<string>(
    'Tecnológico Nacional de México / ITZ'
  );
  const [createdAt, setCreatedAt] = useState<string>('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadUserProfile = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    setUserId(user.id);
    setEmail(user.email || '');

    const { data: profile, error } = await supabase
      .from('profiles')
      .select(
        'id, email, full_name, role, institution, student_id, department, created_at'
      )
      .eq('id', user.id)
      .maybeSingle();

    if (!error && profile) {
      setFullName(profile.full_name || '');
      setInstitution(
        profile.institution || 'Tecnológico Nacional de México / ITZ'
      );
      setStudentId(profile.student_id || user.user_metadata?.student_id || '');
      setDepartment(
        profile.department ||
          user.user_metadata?.department ||
          'Sistemas y Computación'
      );
      setRole(profile.role);
      setCreatedAt(profile.created_at);
    } else {
      setFullName(user.user_metadata?.full_name || '');
      setInstitution(
        user.user_metadata?.institution ||
          'Tecnológico Nacional de México / ITZ'
      );
      setStudentId(user.user_metadata?.student_id || '');
      setDepartment(
        user.user_metadata?.department || 'Sistemas y Computación'
      );
      setRole(user.user_metadata?.role === 'docente' ? 'docente' : 'alumno');
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadUserProfile();
  }, [loadUserProfile]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !fullName.trim()) return;

    setSaving(true);
    setFeedback(null);

    try {
      const cleanStudentId = studentId.trim().toUpperCase() || null;
      const cleanDept = department.trim() || 'Sistemas y Computación';
      const cleanInst =
        institution.trim() || 'Tecnológico Nacional de México / ITZ';

      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          student_id: cleanStudentId,
          department: cleanDept,
          institution: cleanInst,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (profileError) throw profileError;

      await supabase.auth.updateUser({
        data: {
          full_name: fullName.trim(),
          student_id: cleanStudentId,
          department: cleanDept,
          institution: cleanInst,
        },
      });

      setFeedback({
        type: 'success',
        text: 'Expediente institucional actualizado correctamente.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo actualizar la información del perfil.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-96 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Cabecera Institucional */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-extrabold uppercase text-white shadow-sm">
              {fullName ? fullName.slice(0, 2) : 'IA'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold uppercase text-indigo-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Rol: {role}
                </span>
                {studentId && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-extrabold text-slate-800">
                    No. Control: {studentId}
                  </span>
                )}
              </div>
              <h1 className="mt-1 text-xl font-bold text-slate-900">
                {fullName || 'Perfil Institucional'}
              </h1>
              <p className="text-xs text-slate-500">
                {department} • {institution}
              </p>
            </div>
          </div>

          {createdAt && (
            <span className="text-xs text-slate-400">
              Alta: {new Date(createdAt).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>

      {/* Formulario de Edición de Control Escolar */}
      <form
        onSubmit={handleUpdateProfile}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Expediente de Control Escolar (Estándar TecNM / ITZ)
          </h2>
          <p className="text-xs text-slate-500">
            Tu Número de Control, Nombre y Departamento Académico se incluyen en las sábanas de calificaciones y actas de revisión.
          </p>
        </div>

        {feedback && (
          <div
            className={`flex items-center gap-2 rounded-xl border p-3.5 text-xs font-bold ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Correo Institucional (Vinculado a Supabase Auth)
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                disabled
                value={email}
                className="w-full rounded-xl border border-slate-200 bg-slate-100 py-2.5 pl-10 pr-4 text-sm text-slate-500"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Nombre Completo (Apellido Paterno, Materno y Nombres) *
            </label>
            <div className="relative mt-1">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                minLength={3}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ej. Hernández López Juan Carlos"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {role === 'alumno'
                ? 'Número de Control (Matrícula) *'
                : 'Clave Docente / No. de Plaza'}
            </label>
            <div className="relative mt-1">
              <Hash className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required={role === 'alumno'}
                value={studentId}
                onChange={(e) => setStudentId(e.target.value.toUpperCase())}
                placeholder={
                  role === 'alumno' ? 'Ej. 26090142' : 'Ej. DOC-ITZ-04'
                }
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 font-mono text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Departamento Académico *
            </label>
            <div className="relative mt-1">
              <Layers className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                {TECNM_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Institución / Campus *
            </label>
            <div className="relative mt-1">
              <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                minLength={2}
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Tecnológico Nacional de México / Instituto Tecnológico de Zacatepec"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 sm:text-sm"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Guardar Expediente Institucional
          </button>
        </div>
      </form>
    </div>
  );
}
