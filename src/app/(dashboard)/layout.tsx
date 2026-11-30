'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  GraduationCap,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  LogOut,
  LayoutDashboard,
  UserCircle2,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { NotificationBell } from '@/components/shared/NotificationBell';

interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  role: 'docente' | 'alumno';
  institution?: string;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      setLoadingProfile(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setLoadingProfile(false);
        return;
      }

      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, email, role, institution')
        .eq('id', user.id)
        .maybeSingle();

      if (data) {
        setProfile(data as UserProfile);
      } else {
        setProfile({
          id: user.id,
          full_name:
            user.user_metadata?.full_name ||
            user.email?.split('@')[0] ||
            'Usuario',
          email: user.email || '',
          role: user.user_metadata?.role === 'docente' ? 'docente' : 'alumno',
          institution: user.user_metadata?.institution || 'Universidad',
        });
      }
      setLoadingProfile(false);
    }
    loadProfile();
  }, [supabase, pathname]);

  const activeRole: 'docente' | 'alumno' =
    profile?.role || (pathname.startsWith('/docente') ? 'docente' : 'alumno');

  const navItems =
    activeRole === 'docente'
      ? [
          {
            label: 'Resumen',
            href: '/docente',
            exact: true,
            icon: LayoutDashboard,
          },
          {
            label: 'Mis Materias',
            href: '/docente/cursos',
            exact: false,
            icon: BookOpen,
          },
          {
            label: 'Mi Perfil',
            href: '/perfil',
            exact: false,
            icon: UserCircle2,
          },
        ]
      : [
          {
            label: 'Inicio',
            href: '/alumno',
            exact: true,
            icon: LayoutDashboard,
          },
          {
            label: 'Mis Clases',
            href: '/alumno/cursos',
            exact: false,
            icon: GraduationCap,
          },
          {
            label: 'Mi Perfil',
            href: '/perfil',
            exact: false,
            icon: UserCircle2,
          },
        ];

  const isRouteActive = (href: string, exact: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 md:flex-row">
      {/* ====================================================================
          SIDEBAR COLAPSABLE EN ESCRITORIO (md y superior)
      ==================================================================== */}
      <aside
        className={`hidden flex-col border-r border-slate-200 bg-white transition-all duration-200 md:flex ${
          isSidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {/* Logo + Botón de Colapso */}
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
          <Link
            href={activeRole === 'docente' ? '/docente' : '/alumno'}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <BrainCircuit className="h-5 w-5" />
            </div>
            {!isSidebarCollapsed && (
              <div className="flex flex-col">
                <span className="text-base font-bold tracking-tight text-slate-900">
                  Class IA
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
                  {activeRole === 'docente' ? 'Portal Docente' : 'Portal Alumno'}
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setIsSidebarCollapsed((prev) => !prev)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            title={isSidebarCollapsed ? 'Expandir menú' : 'Colapsar menú'}
          >
            {isSidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Enlaces de Navegación Dinámicos según Rol */}
        <nav className="flex-1 space-y-1.5 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = isRouteActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {!isSidebarCollapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Tarjeta Inferior de Perfil y Cierre de Sesión */}
        <div className="border-t border-slate-100 p-3">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50 p-2.5">
            <Link
              href="/perfil"
              className="flex flex-1 items-center gap-2.5 overflow-hidden"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold uppercase text-indigo-700">
                {profile?.full_name?.slice(0, 2) || 'IA'}
              </div>
              {!isSidebarCollapsed && (
                <div className="truncate">
                  {loadingProfile ? (
                    <div className="space-y-1">
                      <div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
                      <div className="h-2.5 w-16 animate-pulse rounded bg-slate-200" />
                    </div>
                  ) : (
                    <>
                      <p className="truncate text-xs font-bold text-slate-800">
                        {profile?.full_name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {profile?.institution || 'Universidad'} •{' '}
                        <span className="font-semibold capitalize text-indigo-600">
                          {activeRole}
                        </span>
                      </p>
                    </>
                  )}
                </div>
              )}
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              title="Cerrar sesión"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ====================================================================
          CABECERA SUPERIOR MÓVIL (Mobile-First PWA)
      ==================================================================== */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:hidden">
        <Link
          href={activeRole === 'docente' ? '/docente' : '/alumno'}
          className="flex items-center gap-2"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <BrainCircuit className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold text-slate-900">Class IA</span>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
            {activeRole}
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <NotificationBell />
          <Link
            href="/perfil"
            className="truncate text-xs font-semibold text-slate-700 hover:text-indigo-600"
          >
            {profile?.full_name?.split(' ')[0] || ''}
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
            aria-label="Cerrar sesión"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* ====================================================================
          CONTENIDO PRINCIPAL (Con barra superior de notificaciones en escritorio)
      ==================================================================== */}
      <main className="flex-1 overflow-y-auto px-4 py-5 pb-24 sm:px-6 md:pb-8 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-4 hidden items-center justify-between border-b border-slate-200/80 pb-3 md:flex print:hidden">
            <div className="text-xs font-semibold text-slate-500">
              Tecnológico Nacional de México • Sistema Institucional Class IA
            </div>
            <div className="flex items-center gap-3">
              <NotificationBell />
            </div>
          </div>
          {children}
        </div>
      </main>

      {/* ====================================================================
          BARRA DE NAVEGACIÓN INFERIOR EN MÓVIL (PWA Bottom Navigation)
      ==================================================================== */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t border-slate-200 bg-white/95 px-2 backdrop-blur md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = isRouteActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl px-4 py-1.5 text-xs font-bold transition ${
                isActive ? 'text-indigo-600' : 'text-slate-500'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
