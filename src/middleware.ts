import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options: CookieOptions;
        }>
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isTeacherRoute = pathname.startsWith('/docente');
  const isStudentRoute = pathname.startsWith('/alumno');
  const isSharedDashboardRoute =
    pathname.startsWith('/perfil') ||
    pathname.startsWith('/calendario') ||
    pathname.startsWith('/mensajes') ||
    pathname.startsWith('/guia');
  const isProtectedRoute =
    isTeacherRoute || isStudentRoute || isSharedDashboardRoute;
  const isAuthPage =
    pathname.startsWith('/login') || pathname.startsWith('/registro');
  const isVerifyPage = pathname.startsWith('/verificar-correo');

  // 1. Si no hay sesión activa y visita una ruta protegida -> /login
  if (!user && isProtectedRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('redirectTo', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 2. Si hay sesión pero el correo NO ha sido confirmado (y no es cuenta demo) -> /verificar-correo
  if (user && isProtectedRoute && !isVerifyPage) {
    const isDemoAccount = (user.email || '').startsWith('demo.tecnm.');
    if (!user.email_confirmed_at && !isDemoAccount) {
      const verifyUrl = request.nextUrl.clone();
      verifyUrl.pathname = '/verificar-correo';
      if (user.email) {
        verifyUrl.searchParams.set('email', user.email);
      }
      return NextResponse.redirect(verifyUrl);
    }
  }

  // 3. Si hay sesión activa y confirmada, resolver el rol desde profiles o user_metadata
  if (user && (isAuthPage || isProtectedRoute)) {
    let role: 'docente' | 'alumno' =
      user.user_metadata?.role === 'docente' ? 'docente' : 'alumno';

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.role === 'docente' || profile?.role === 'alumno') {
      role = profile.role;
    }

    const targetDashboard = role === 'docente' ? '/docente' : '/alumno';

    // Redirigir desde '/login' o '/registro' al dashboard principal según el rol
    if (isAuthPage && user.email_confirmed_at) {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = targetDashboard;
      return NextResponse.redirect(dashUrl);
    }

    // Rutas compartidas (/perfil, /calendario, /mensajes, /guia) son accesibles para ambos roles
    if (isSharedDashboardRoute) {
      return supabaseResponse;
    }

    // Evitar que un alumno acceda a /docente/* o un docente a /alumno/*
    if (role === 'alumno' && isTeacherRoute) {
      const studentUrl = request.nextUrl.clone();
      studentUrl.pathname = '/alumno';
      return NextResponse.redirect(studentUrl);
    }

    if (role === 'docente' && isStudentRoute) {
      const teacherUrl = request.nextUrl.clone();
      teacherUrl.pathname = '/docente';
      return NextResponse.redirect(teacherUrl);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/',
    '/login',
    '/registro',
    '/verificar-correo/:path*',
    '/perfil/:path*',
    '/calendario/:path*',
    '/mensajes/:path*',
    '/guia/:path*',
    '/docente/:path*',
    '/alumno/:path*',
  ],
};
