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
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export default function PerfilPage() {
  const supabase = createSupabaseBrowserClient();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [role, setRole] = useState<'docente' | 'alumno'>('alumno');
  const [fullName, setFullName] = useState<string>('');
  const [institution, setInstitution] = useState<string>('');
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
      .select('id, email, full_name, role, institution, created_at')
      .eq('id', user.id)
      .maybeSingle();

    if (!error && profile) {
      setFullName(profile.full_name || '');
      setInstitution(profile.institution || 'Universidad');
      setRole(profile.role);
      setCreatedAt(profile.created_at);
    } else {
      setFullName(user.user_metadata?.full_name || '');
      setInstitution(user.user_metadata?.institution || 'Universidad');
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
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          institution: institution.trim() || 'Universidad',
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (profileError) throw profileError;

      await supabase.auth.updateUser({
        data: {
          full_name: fullName.trim(),
          institution: institution.trim() || 'Universidad',
        },
      });

      setFeedback({
        type: 'success',
        text: 'Tu perfil universitario se actualizó correctamente.',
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
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-80 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Cabecera */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-extrabold uppercase text-white shadow-sm">
              {fullName ? fullName.slice(0, 2) : 'IA'}
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold uppercase text-indigo-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Rol: {role}
              </span>
              <h1 className="mt-1 text-xl font-bold text-slate-900">
                {fullName || 'Perfil Universitario'}
              </h1>
              <p className="text-xs text-slate-500">{email}</p>
            </div>
          </div>

          {createdAt && (
            <span className="text-xs text-slate-400">
              Miembro desde {new Date(createdAt).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>

      {/* Formulario de Edición */}
      <form
        onSubmit={handleUpdateProfile}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Datos Institucionales
          </h2>
          <p className="text-xs text-slate-500">
            Este nombre e institución aparecerán en tus materias, entregas y reportes de evaluación.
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

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Correo Electrónico (Vinculado a Supabase Auth)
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

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nombre Completo *
            </label>
            <div className="relative mt-1">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                minLength={3}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ej. Dra. Elena Martínez"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Universidad / Facultad *
            </label>
            <div className="relative mt-1">
              <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                minLength={2}
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Ej. Facultad de Ingeniería y Ciencias"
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
            Guardar Cambios
          </button>
        </div>
      </form>
    </div>
  );
}
