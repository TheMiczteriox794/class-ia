'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  GraduationCap,
  Landmark,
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
  department?: string | null;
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
        .select(
          'id, full_name, email, role, institution, department, student_id'
        )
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
          department:
            user.user_metadata?.department || 'Sistemas y Computación',
          student_id: user.user_metadata?.student_id || null,
        });
      }
      setLoadingProfile(false);
    }
    loadProfile();
  }, [supabase, pathname]);

  const activeRole: 'docente' | 'alumno' =
    profile?.role || (pathname.startsWith('/docente') ? 'docente' : 'alumno');

  const navItems = useMemo(
    () =>
      activeRole === 'docente'
        ? [
            {
              label: 'Panel General',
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
              label: 'Banco de Rúbricas',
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
              label: 'Mensajería',
              href: '/mensajes',
              exact: false,
              icon: MessageSquare,
            },
            {
              label: 'Protocolo Académico',
              href: '/guia',
              exact: false,
              icon: HelpCircle,
            },
            {
              label: 'Expediente / Perfil',
              href: '/perfil',
              exact: false,
              icon: UserCircle2,
            },
          ]
        : [
            {
              label: 'Panel General',
              href: '/alumno',
              exact: true,
              icon: LayoutDashboard,
            },
            {
              label: 'Mis Asignaturas',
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
              label: 'Mensajería',
              href: '/mensajes',
              exact: false,
              icon: MessageSquare,
            },
            {
              label: 'Protocolo Académico',
              href: '/guia',
              exact: false,
              icon: HelpCircle,
            },
            {
              label: 'Expediente / Perfil',
              href: '/perfil',
              exact: false,
              icon: UserCircle2,
            },
          ],
    [activeRole]
  );

  // Construir breadcrumbs jerárquicos limpios a partir de la ruta activa
  const breadcrumbs = useMemo(() => {
    const segments = pathname.split('/').filter(Boolean);
    const labelMap: Record<string, string> = {
      docente: 'Portal Docente',
      alumno: 'Portal Estudiantil',
      cursos: 'Asignaturas',
      tareas: 'Evaluaciones',
      revision: 'Dictamen Académico',
      rubricas: 'Banco de Rúbricas',
      calificaciones: 'Kardex Oficial',
      calendario: 'Calendario Académico',
      mensajes: 'Mensajería Institucional',
      perfil: 'Expediente Personal',
      guia: 'Protocolo Académico',
      entregas: 'Entrega de Evaluación',
    };

    const items: Array<{ label: string; href: string }> = [];
    let currentPath = '';

    segments.forEach((seg) => {
      currentPath += `/${seg}`;
      const isUuid = seg.length > 20 || /^[0-9a-f-]{16,}$/i.test(seg);
      items.push({
        label: isUuid
          ? `Folio #${seg.slice(0, 6).toUpperCase()}`
          : labelMap[seg] || seg,
        href: currentPath,
      });
    });

    return items;
  }, [pathname]);

  // Cargar índice para Buscador Rápido (Ctrl + K)
  const loadQuickSearchIndex = useCallback(async () => {
    const baseModules: QuickSearchEntry[] = navItems.map((item) => ({
      id: `mod-${item.href}`,
      title: item.label,
      subtitle: 'Módulo del Campus Virtual Class IA',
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
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] md:flex-row">
      {/* ====================================================================
          SIDEBAR LATERAL INSTITUCIONAL ESTILO CANVAS LMS (AZUL MARINO #0F294A)
      ==================================================================== */}
      <aside
        className={`hidden flex-col border-r border-slate-800 bg-[#0F294A] text-white transition-all duration-200 md:flex ${
          isSidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {/* Emblema Oficial Superior */}
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <Link
            href={activeRole === 'docente' ? '/docente' : '/alumno'}
            className="flex items-center gap-3 overflow-hidden"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-[#1B396A] text-white">
              <Landmark className="h-5 w-5" />
            </div>
            {!isSidebarCollapsed && (
              <div className="flex flex-col">
                <span className="text-sm font-extrabold tracking-tight text-white">
                  TecNM • ITZ
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-300">
                  Campus Virtual Class IA
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setIsSidebarCollapsed((prev) => !prev)}
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            title={isSidebarCollapsed ? 'Expandir menú' : 'Colapsar menú'}
          >
            {isSidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Navegación Lateral con Indicador Activo Sobrio (border-l-4) */}
        <nav className="flex-1 space-y-1 px-2 py-4">
          {!isSidebarCollapsed && (
            <div className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              {activeRole === 'docente'
                ? 'GESTIÓN DOCENTE'
                : 'PORTAL ESTUDIANTIL'}
            </div>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = isRouteActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-r-lg px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
                  isActive
                    ? 'border-l-4 border-[#D97706] bg-white/10 font-bold text-white'
                    : 'border-l-4 border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!isSidebarCollapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Tarjeta Inferior de Identidad Universitaria (Nombre, Rol y No. Control / Depto) */}
        <div className="border-t border-white/10 p-3">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#1B396A]/60 p-2.5">
            <Link
              href="/perfil"
              className="flex flex-1 items-center gap-2.5 overflow-hidden"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-white/15 font-mono text-xs font-bold uppercase text-white">
                {profile?.full_name?.slice(0, 2) || 'IT'}
              </div>
              {!isSidebarCollapsed && (
                <div className="truncate">
                  {loadingProfile ? (
                    <div className="space-y-1">
                      <div className="h-3 w-24 animate-pulse rounded bg-white/20" />
                      <div className="h-2.5 w-16 animate-pulse rounded bg-white/10" />
                    </div>
                  ) : (
                    <>
                      <p className="truncate text-xs font-bold text-white">
                        {profile?.full_name}
                      </p>
                      <p className="truncate text-[11px] text-slate-300">
                        {activeRole === 'docente'
                          ? 'Docente Titular'
                          : 'Estudiante'}
                        {profile?.student_id
                          ? ` • ${profile.student_id}`
                          : profile?.department
                          ? ` • ${profile.department}`
                          : ' • Sistemas'}
                      </p>
                    </>
                  )}
                </div>
              )}
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              title="Cerrar sesión institucional"
              className="rounded p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ====================================================================
          CABECERA SUPERIOR MÓVIL (AZUL MARINO INSTITUCIONAL)
      ==================================================================== */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-800 bg-[#0F294A] px-4 text-white md:hidden">
        <Link
          href={activeRole === 'docente' ? '/docente' : '/alumno'}
          className="flex items-center gap-2.5"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded bg-white/10 text-white">
            <Landmark className="h-4 w-4" />
          </div>
          <div>
            <span className="block text-xs font-extrabold tracking-tight text-white">
              TecNM • ITZ | Class IA
            </span>
            <span className="block text-[10px] font-medium uppercase text-slate-300">
              {activeRole === 'docente'
                ? 'Docente Titular'
                : 'Portal Estudiantil'}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setIsSearchOpen(true);
              loadQuickSearchIndex();
            }}
            className="rounded-lg border border-white/15 bg-white/10 p-2 text-white"
            aria-label="Buscador rápido"
          >
            <Search className="h-4 w-4" />
          </button>
          <NotificationBell />
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="Cerrar sesión"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* ====================================================================
          ÁREA PRINCIPAL DEL CAMPUS (CON BARRA SUPERIOR BLANCA Y BREADCRUMBS)
      ==================================================================== */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Barra Superior Blanca con Breadcrumbs Jerárquicos y Notificaciones */}
        <header className="hidden h-16 items-center justify-between border-b border-slate-200 bg-white px-6 md:flex print:hidden">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-[#0F294A]">TecNM / ITZ</span>
            {breadcrumbs.map((bc, idx) => (
              <React.Fragment key={bc.href}>
                <span className="text-slate-300">/</span>
                <Link
                  href={bc.href}
                  className={`transition ${
                    idx === breadcrumbs.length - 1
                      ? 'font-bold text-[#0F172A]'
                      : 'font-medium text-[#475569] hover:text-[#0F294A]'
                  }`}
                >
                  {bc.label}
                </Link>
              </React.Fragment>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-[#475569] lg:inline-block">
              Periodo Escolar 2026-2
            </span>

            <button
              type="button"
              onClick={() => {
                setIsSearchOpen(true);
                loadQuickSearchIndex();
              }}
              className="inline-flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-[#475569] transition hover:border-slate-300 hover:bg-white hover:text-[#0F172A]"
            >
              <Search className="h-3.5 w-3.5 text-[#1B396A]" />
              <span>Buscar asignatura, evaluación o módulo...</span>
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                Ctrl+K
              </kbd>
            </button>

            <NotificationBell />
          </div>
        </header>

        {/* Contenedor de Vistas Internas */}
        <main className="flex-1 overflow-y-auto px-4 py-6 pb-24 sm:px-6 md:pb-10 lg:px-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      {/* ====================================================================
          BARRA DE NAVEGACIÓN INFERIOR EN MÓVIL (PWA Bottom Navigation)
      ==================================================================== */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t border-slate-200 bg-white px-1 md:hidden">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const isActive = isRouteActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                isActive ? 'text-[#0F294A]' : 'text-slate-500'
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
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4 pt-20 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
              <Search className="h-4 w-4 text-[#0F294A]" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar clave de asignatura (ej. SCD-1008), evaluación o módulo..."
                className="flex-1 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto p-2">
              {filteredSearchEntries.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No se encontraron registros para &ldquo;{searchQuery}&rdquo;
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
                    className="flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-left transition hover:bg-slate-50"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-[#0F294A]">
                          {entry.category}
                        </span>
                        <span className="text-xs font-bold text-[#0F172A] sm:text-sm">
                          {entry.title}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#475569]">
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
