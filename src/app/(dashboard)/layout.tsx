'use client';

import React, { useEffect, useState, useCallback } from 'react';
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
  Calendar,
  MessageSquare,
  Library,
  Award,
  HelpCircle,
  Search,
  X,
  ArrowRight,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { NotificationBell } from '@/components/shared/NotificationBell';

interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  role: 'docente' | 'alumno';
  institution?: string;
  student_id?: string | null;
}

interface QuickSearchEntry {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  category: 'Modulo' | 'Asignatura' | 'Tarea';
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

  // Estado del Buscador Rápido (Ctrl + K)
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchEntries, setSearchEntries] = useState<QuickSearchEntry[]>([]);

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
        .select('id, full_name, email, role, institution, student_id')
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
          institution:
            user.user_metadata?.institution ||
            'Tecnológico Nacional de México / ITZ',
          student_id: user.user_metadata?.student_id || null,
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
            label: 'Asignaturas',
            href: '/docente/cursos',
            exact: false,
            icon: BookOpen,
          },
          {
            label: 'Banco Rúbricas',
            href: '/docente/rubricas',
            exact: false,
            icon: Library,
          },
          {
            label: 'Calendario',
            href: '/calendario',
            exact: false,
            icon: Calendar,
          },
          {
            label: 'Mensajes',
            href: '/mensajes',
            exact: false,
            icon: MessageSquare,
          },
          {
            label: 'Protocolo IA',
            href: '/guia',
            exact: false,
            icon: HelpCircle,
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
            label: 'Kardex / Boleta',
            href: '/alumno/calificaciones',
            exact: false,
            icon: Award,
          },
          {
            label: 'Calendario',
            href: '/calendario',
            exact: false,
            icon: Calendar,
          },
          {
            label: 'Mensajes',
            href: '/mensajes',
            exact: false,
            icon: MessageSquare,
          },
          {
            label: 'Protocolo IA',
            href: '/guia',
            exact: false,
            icon: HelpCircle,
          },
          {
            label: 'Mi Perfil',
            href: '/perfil',
            exact: false,
            icon: UserCircle2,
          },
        ];

  // Cargar índice para Buscador Rápido (Ctrl + K)
  const loadQuickSearchIndex = useCallback(async () => {
    const baseModules: QuickSearchEntry[] = navItems.map((item) => ({
      id: `mod-${item.href}`,
      title: item.label,
      subtitle: 'Módulo del Sistema Class IA',
      href: item.href,
      category: 'Modulo',
    }));

    const { data: coursesData } = await supabase
      .from('courses')
      .select(
        `
        id,
        title,
        course_code,
        group_name,
        course_units (
          unit_number,
          assignments (
            id,
            title
          )
        )
      `
      )
      .limit(25);

    const dynamicEntries: QuickSearchEntry[] = [];
    (coursesData || []).forEach((c: Record<string, unknown>) => {
      const cId = String(c.id);
      const cTitle = String(c.title);
      const cCode = String(c.course_code || 'SCD-1008');

      dynamicEntries.push({
        id: `course-${cId}`,
        title: `${cCode} • ${cTitle}`,
        subtitle: `Grupo ${c.group_name || '1SA'}`,
        href:
          activeRole === 'docente'
            ? `/docente/cursos/${cId}`
            : `/alumno/cursos/${cId}`,
        category: 'Asignatura',
      });

      const units = Array.isArray(c.course_units) ? c.course_units : [];
      units.forEach((u: Record<string, unknown>) => {
        const assigns = Array.isArray(u.assignments) ? u.assignments : [];
        assigns.forEach((a: Record<string, unknown>) => {
          dynamicEntries.push({
            id: `task-${a.id}`,
            title: String(a.title),
            subtitle: `${cTitle} • Unidad ${u.unit_number}`,
            href:
              activeRole === 'docente'
                ? `/docente/cursos/${cId}/tareas/${a.id}`
                : `/alumno/cursos/${cId}/tareas/${a.id}`,
            category: 'Tarea',
          });
        });
      });
    });

    setSearchEntries([...dynamicEntries, ...baseModules]);
  }, [activeRole, navItems, supabase]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => {
          const next = !prev;
          if (next) loadQuickSearchIndex();
          return next;
        });
      } else if (e.key === 'Escape') {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [loadQuickSearchIndex]);

  const filteredSearchEntries = searchEntries.filter((entry) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.title.toLowerCase().includes(q) ||
      entry.subtitle.toLowerCase().includes(q) ||
      entry.category.toLowerCase().includes(q)
    );
  });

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
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-950 via-indigo-700 to-indigo-600 text-white shadow-sm">
              <BrainCircuit className="h-5 w-5" />
            </div>
            {!isSidebarCollapsed && (
              <div className="flex flex-col">
                <span className="text-base font-black tracking-tight text-slate-900">
                  Class IA
                </span>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600">
                  {activeRole === 'docente'
                    ? 'Docente • TecNM / ITZ'
                    : 'Alumno • TecNM / ITZ'}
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
        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = isRouteActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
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
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-extrabold uppercase text-indigo-700">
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
                        {profile?.student_id ? `${profile.student_id} • ` : ''}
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

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setIsSearchOpen(true);
              loadQuickSearchIndex();
            }}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600"
            aria-label="Buscador rápido"
          >
            <Search className="h-4 w-4" />
          </button>
          <NotificationBell />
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
          CONTENIDO PRINCIPAL (Con barra ejecutiva superior en escritorio)
      ==================================================================== */}
      <main className="flex-1 overflow-y-auto px-4 py-5 pb-24 sm:px-6 md:pb-8 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-5 hidden items-center justify-between border-b border-slate-200/80 pb-3.5 md:flex print:hidden">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
              <span>
                Tecnológico Nacional de México / ITZ • Plataforma Académica Class IA
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsSearchOpen(true);
                  loadQuickSearchIndex();
                }}
                className="inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-500 shadow-sm transition hover:border-indigo-300 hover:text-slate-800"
              >
                <Search className="h-3.5 w-3.5 text-indigo-600" />
                <span>Buscar materia, tarea o módulo...</span>
                <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                  Ctrl + K
                </kbd>
              </button>
              <NotificationBell />
            </div>
          </div>
          {children}
        </div>
      </main>

      {/* ====================================================================
          BARRA DE NAVEGACIÓN INFERIOR EN MÓVIL (PWA Bottom Navigation)
      ==================================================================== */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t border-slate-200 bg-white/95 px-1 backdrop-blur md:hidden">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const isActive = isRouteActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold transition ${
                isActive ? 'text-indigo-600' : 'text-slate-500'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* ====================================================================
          MODAL DE BUSCADOR RÁPIDO (Ctrl + K)
      ==================================================================== */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-20 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
              <Search className="h-4 w-4 text-indigo-600" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Escribe el nombre o clave de una asignatura, tarea o módulo..."
                className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto p-2">
              {filteredSearchEntries.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No se encontraron resultados para &ldquo;{searchQuery}&rdquo;
                </div>
              ) : (
                filteredSearchEntries.slice(0, 12).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      setIsSearchOpen(false);
                      setSearchQuery('');
                      router.push(entry.href);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition hover:bg-indigo-50/70"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-indigo-700">
                          {entry.category}
                        </span>
                        <span className="text-xs font-bold text-slate-900 sm:text-sm">
                          {entry.title}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {entry.subtitle}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
