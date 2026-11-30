'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BrainCircuit,
  BookOpen,
  GraduationCap,
  User,
  Mail,
  Lock,
  Building2,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export default function RegistroPage() {
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();

  const [role, setRole] = useState<'alumno' | 'docente'>('alumno');
  const [fullName, setFullName] = useState('');
  const [institution, setInstitution] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      // El trigger on_auth_user_created en PostgreSQL leerá full_name, role e institution
      // directamente desde options.data (raw_user_meta_data) para poblar public.profiles.
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            role,
            institution: institution.trim() || 'Universidad',
          },
        },
      });

      if (error) {
        throw error;
      }

      if (data.session) {
        router.push(role === 'docente' ? '/docente' : '/alumno');
        router.refresh();
      } else {
        setSuccessMsg(
          '¡Cuenta creada con éxito! Si tu proyecto de Supabase tiene confirmación por correo activa, revisa tu bandeja de entrada o inicia sesión ahora.'
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo completar el registro.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        {/* Cabecera */}
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
            <BrainCircuit className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white">
            Registro en Class IA
          </h1>
          <p className="mt-1 text-xs text-indigo-200 sm:text-sm">
            Selecciona tu perfil universitario para configurar tu espacio de trabajo
          </p>
        </div>

        {/* Tarjeta de Registro */}
        <div className="mt-6 rounded-2xl border border-white/10 bg-white p-6 shadow-2xl sm:p-8">
          {/* Selector Visual de Rol: Soy Alumno vs Soy Docente */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              1. Elige tu Rol en la Plataforma
            </label>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('alumno')}
                className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-3.5 text-center transition ${
                  role === 'alumno'
                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <GraduationCap
                  className={`h-6 w-6 ${
                    role === 'alumno' ? 'text-indigo-600' : 'text-slate-400'
                  }`}
                />
                <span className="text-xs font-extrabold">Soy Alumno</span>
                <span className="text-[10px] text-slate-500">
                  Unirme con código y entregar tareas
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRole('docente')}
                className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-3.5 text-center transition ${
                  role === 'docente'
                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <BookOpen
                  className={`h-6 w-6 ${
                    role === 'docente' ? 'text-indigo-600' : 'text-slate-400'
                  }`}
                />
                <span className="text-xs font-extrabold">Soy Docente</span>
                <span className="text-[10px] text-slate-500">
                  Crear materias, rúbricas IA y evaluar
                </span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSignUp} className="mt-5 space-y-4">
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
                  placeholder="Ej. Dra. Elena Martínez / Carlos Ruiz"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Universidad / Facultad
              </label>
              <div className="relative mt-1">
                <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="Ej. Facultad de Ingeniería"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Correo Electrónico *
              </label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@universidad.edu"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Contraseña (mínimo 6 caracteres) *
              </label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>
                    Registrarme como {role === 'docente' ? 'Docente' : 'Alumno'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 text-center">
            <p className="text-xs text-slate-600">
              ¿Ya tienes una cuenta registrada?{' '}
              <Link
                href="/login"
                className="font-bold text-indigo-600 hover:text-indigo-700"
              >
                Iniciar Sesión
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
