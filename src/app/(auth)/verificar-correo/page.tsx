'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  MailCheck,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  LogOut,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

function VerificarCorreoContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();

  const [email, setEmail] = useState<string>(
    searchParams.get('email') || ''
  );
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  useEffect(() => {
    async function loadCurrentAuthEmail() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user?.email && !email) {
        setEmail(user.email);
      }
      if (user?.email_confirmed_at) {
        const role =
          user.user_metadata?.role === 'docente' ? 'docente' : 'alumno';
        router.push(role === 'docente' ? '/docente' : '/alumno');
      }
    }
    loadCurrentAuthEmail();
  }, [email, router, supabase]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleResendVerificationEmail = async () => {
    if (!email.trim() || cooldown > 0) return;
    setResending(true);
    setFeedback(null);

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
      });

      if (error) throw error;

      setCooldown(45);
      setFeedback({
        type: 'success',
        text: `Hemos reenviado el enlace de activación a ${email}. Revisa tu bandeja de entrada y la carpeta de Spam o Correo no deseado.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo reenviar el correo de verificación.',
      });
    } finally {
      setResending(false);
    }
  };

  const handleCheckVerificationStatus = async () => {
    setChecking(true);
    setFeedback(null);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user?.email_confirmed_at) {
        const role =
          user.user_metadata?.role === 'docente' ? 'docente' : 'alumno';
        router.push(role === 'docente' ? '/docente' : '/alumno');
        router.refresh();
        return;
      }

      setFeedback({
        type: 'info',
        text: 'Tu cuenta aún aparece pendiente de confirmación. Haz clic en el enlace enviado a tu correo y luego vuelve a pulsar este botón (o inicia sesión nuevamente).',
      });
    } finally {
      setChecking(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-3xl border border-white/10 bg-white p-6 shadow-2xl sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <MailCheck className="h-8 w-8" />
          </div>

          <div className="mt-4 text-center">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Dominio DNS MX Verificado
            </span>
            <h1 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
              Confirma tu Correo Electrónico
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Para proteger la integridad académica de <strong>Class IA</strong>
              , hemos enviado un enlace de verificación real a:
            </p>
            {email && (
              <p className="mt-2 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-2 font-mono text-xs font-extrabold text-indigo-950 sm:text-sm">
                {email}
              </p>
            )}
          </div>

          {feedback && (
            <div
              className={`mt-4 flex items-start gap-2 rounded-xl border p-3.5 text-xs font-semibold ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : feedback.type === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-indigo-200 bg-indigo-50 text-indigo-900'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              disabled={checking}
              onClick={handleCheckVerificationStatus}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 sm:text-sm"
            >
              {checking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>Ya confirmé mi correo • Entrar al Portal</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            <button
              type="button"
              disabled={resending || cooldown > 0 || !email}
              onClick={handleResendVerificationEmail}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:text-sm"
            >
              {resending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 text-indigo-600" />
              )}
              <span>
                {cooldown > 0
                  ? `Reenviar correo disponible en ${cooldown}s`
                  : 'Reenviar correo de verificación'}
              </span>
            </button>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
            <Link
              href="/login"
              className="font-bold text-indigo-600 hover:text-indigo-700"
            >
              &larr; Ir a Iniciar Sesión
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-rose-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              Usar otro correo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VerificarCorreoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-400" />
        </div>
      }
    >
      <VerificarCorreoContent />
    </Suspense>
  );
}
