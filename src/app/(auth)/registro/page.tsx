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
  Hash,
  Layers,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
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

export default function RegistroPage() {
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();

  const [role, setRole] = useState<'alumno' | 'docente'>('alumno');
  const [fullName, setFullName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [department, setDepartment] = useState('Sistemas y Computación');
  const [institution, setInstitution] = useState(
    'Tecnológico Nacional de México / ITZ'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailDomainBadge, setEmailDomainBadge] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setEmailDomainBadge(null);

    try {
      if (role === 'alumno' && !studentId.trim()) {
        throw new Error(
          'El Número de Control (ej. 26090142) es obligatorio para el registro de alumnos.'
        );
      }

      // 1. Validación estricta de correo (Anti-Disposable + Verificación DNS MX en tiempo real)
      const emailCheckResp = await fetch('/api/auth/validate-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      const emailCheckData = await emailCheckResp.json();
      if (!emailCheckResp.ok || !emailCheckData.valid) {
        throw new Error(
          emailCheckData.error ||
            'El correo ingresado no es válido o pertenece a un dominio temporal.'
        );
      }

      setEmailDomainBadge(emailCheckData.categoryLabel || 'Dominio MX Verificado');

      const cleanStudentId = studentId.trim().toUpperCase() || null;

      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            role,
            student_id: cleanStudentId,
            department: department.trim() || 'Sistemas y Computación',
            institution:
              institution.trim() || 'Tecnológico Nacional de México / ITZ',
          },
        },
      });

      if (error) {
        throw error;
      }

      if (data.user && data.session && data.user.email_confirmed_at) {
        await supabase
          .from('profiles')
          .update({
            full_name: fullName.trim(),
            student_id: cleanStudentId,
            department: department.trim() || 'Sistemas y Computación',
            institution:
              institution.trim() || 'Tecnológico Nacional de México / ITZ',
          })
          .eq('id', data.user.id);

        router.push(role === 'docente' ? '/docente' : '/alumno');
        router.refresh();
      } else {
        router.push(
          `/verificar-correo?email=${encodeURIComponent(
            email.trim().toLowerCase()
          )}`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo completar el registro.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-lg">
        {/* Cabecera Institucional */}
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
            <BrainCircuit className="h-7 w-7" />
          </div>
          <span className="mt-3 inline-block rounded-full bg-indigo-500/20 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-200">
            Estándar Académico TecNM / ITZ
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white">
            Registro Institucional en Class IA
          </h1>
          <p className="mt-1 text-xs text-indigo-200 sm:text-sm">
            Configura tu expediente académico para evaluación asistida por IA y trazabilidad cognitiva
          </p>
        </div>

        {/* Tarjeta de Registro */}
        <div className="mt-6 rounded-2xl border border-white/10 bg-white p-6 shadow-2xl sm:p-8">
          {/* Selector Visual de Rol */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              1. Elige tu Perfil Institucional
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
                  Con Número de Control oficial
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
                  Catedrático / Evaluador Titular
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                    ? 'Número de Control *'
                    : 'Clave Docente / No. Plaza (Opcional)'}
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
                  Campus / Institución
                </label>
                <div className="relative mt-1">
                  <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="Tecnológico Nacional de México / ITZ"
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Correo Institucional o Personal Verificado *
                  </label>
                  {emailDomainBadge && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                      {emailDomainBadge}
                    </span>
                  )}
                </div>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      role === 'alumno'
                        ? 'l26090142@zacatepec.tecnm.mx'
                        : 'docente@zacatepec.tecnm.mx'
                    }
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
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
                    Completar Registro como{' '}
                    {role === 'docente' ? 'Docente' : 'Alumno'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 text-center">
            <p className="text-xs text-slate-600">
              ¿Ya tienes una cuenta institucional?{' '}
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
