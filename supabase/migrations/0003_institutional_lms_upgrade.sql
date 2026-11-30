-- ============================================================================
-- CLASS IA - Migración 0003: Actualización Institucional LMS (Estándar TecNM / ITZ)
-- 1. Control Escolar en profiles (student_id / Número de Control, department)
-- 2. Metadatos Oficiales en courses (course_code / Clave, group_name / Grupo)
-- 3. Ciclo de Vida y Recursos en assignments (strict_deadline, assignment_status, teacher_resources)
-- 4. Tablón Oficial de Anuncios (course_announcements) con Políticas RLS sin recursión
-- ============================================================================

-- 1. AMPLIAR TABLA public.profiles (Identidad Institucional TecNM / ITZ)
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS student_id TEXT,
    ADD COLUMN IF NOT EXISTS department TEXT DEFAULT 'Sistemas y Computación';

CREATE INDEX IF NOT EXISTS idx_profiles_student_id ON public.profiles(student_id);

-- Actualizar trigger handle_new_auth_user() para persistir student_id y department al registrarse
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role_text TEXT;
    v_role public.user_role;
    v_full_name TEXT;
    v_institution TEXT;
    v_student_id TEXT;
    v_department TEXT;
BEGIN
    v_role_text := lower(trim(coalesce(NEW.raw_user_meta_data->>'role', 'alumno')));
    IF v_role_text = 'docente' THEN
        v_role := 'docente'::public.user_role;
    ELSE
        v_role := 'alumno'::public.user_role;
    END IF;

    v_full_name := nullif(trim(coalesce(NEW.raw_user_meta_data->>'full_name', '')), '');
    IF v_full_name IS NULL THEN
        v_full_name := split_part(NEW.email, '@', 1);
    END IF;

    v_institution := nullif(trim(coalesce(NEW.raw_user_meta_data->>'institution', '')), '');
    IF v_institution IS NULL THEN
        v_institution := 'Tecnológico Nacional de México / ITZ';
    END IF;

    v_student_id := nullif(upper(trim(coalesce(NEW.raw_user_meta_data->>'student_id', ''))), '');
    v_department := nullif(trim(coalesce(NEW.raw_user_meta_data->>'department', '')), '');
    IF v_department IS NULL THEN
        v_department := 'Sistemas y Computación';
    END IF;

    INSERT INTO public.profiles (
        id,
        email,
        full_name,
        role,
        institution,
        student_id,
        department
    )
    VALUES (
        NEW.id,
        NEW.email,
        v_full_name,
        v_role,
        v_institution,
        v_student_id,
        v_department
    )
    ON CONFLICT (id) DO UPDATE
    SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        role = EXCLUDED.role,
        institution = EXCLUDED.institution,
        student_id = COALESCE(EXCLUDED.student_id, public.profiles.student_id),
        department = COALESCE(EXCLUDED.department, public.profiles.department),
        updated_at = NOW();

    RETURN NEW;
END;
$$;

-- ============================================================================
-- 2. AMPLIAR TABLA public.courses (Clave de Asignatura y Grupo Oficial)
-- ============================================================================
ALTER TABLE public.courses
    ADD COLUMN IF NOT EXISTS course_code TEXT NOT NULL DEFAULT 'SCD-1008',
    ADD COLUMN IF NOT EXISTS group_name TEXT NOT NULL DEFAULT '1SA';

-- ============================================================================
-- 3. AMPLIAR TABLA public.assignments (Ciclo de Vida y Materiales de Apoyo)
-- ============================================================================
ALTER TABLE public.assignments
    ADD COLUMN IF NOT EXISTS strict_deadline BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS assignment_status TEXT NOT NULL DEFAULT 'publicada'
        CHECK (assignment_status IN ('borrador', 'publicada', 'cerrada')),
    ADD COLUMN IF NOT EXISTS teacher_resources JSONB NOT NULL DEFAULT '[]'::jsonb;
-- Estructura esperada de teacher_resources:
-- [{"id": "res-1", "title": "Guía de Práctica PDF", "url": "https://...", "type": "link"}]

-- Actualizar trigger de bloqueo de entregas para respetar strict_deadline y assignment_status
CREATE OR REPLACE FUNCTION public.enforce_strict_assignment_deadline()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_due_at TIMESTAMPTZ;
    v_strict BOOLEAN;
    v_status TEXT;
    v_role public.user_role;
BEGIN
    SELECT public.get_current_user_role() INTO v_role;

    IF v_role = 'alumno' THEN
        SELECT a.due_at, a.strict_deadline, a.assignment_status
        INTO v_due_at, v_strict, v_status
        FROM public.assignments a
        WHERE a.id = NEW.assignment_id;

        IF v_status = 'cerrada' THEN
            RAISE EXCEPTION 'TAREA_CERRADA: Esta asignación ha sido cerrada oficialmente por el docente.'
                USING ERRCODE = 'P0001';
        END IF;

        IF COALESCE(v_strict, TRUE) = TRUE AND v_due_at IS NOT NULL AND NOW() > v_due_at THEN
            RAISE EXCEPTION 'BLOQUEO_ESTRICTO_CIERRE: La fecha y hora límite de entrega (%) ha expirado.', v_due_at
                USING ERRCODE = 'P0001';
        END IF;

        IF NEW.status = 'entregado' AND (OLD IS NULL OR OLD.status = 'borrador') THEN
            NEW.submitted_at := NOW();
        END IF;
    END IF;

    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

-- Actualizar política RLS de SUBMISSIONS para permitir entrega tardía cuando strict_deadline = FALSE y assignment_status = 'publicada'
DROP POLICY IF EXISTS "Alumno crea y edita su propia entrega antes del cierre" ON public.submissions;
CREATE POLICY "Alumno crea y edita su propia entrega antes del cierre"
ON public.submissions FOR ALL
TO authenticated
USING (student_id = auth.uid())
WITH CHECK (
    student_id = auth.uid() AND EXISTS (
        SELECT 1 FROM public.assignments a
        WHERE a.id = submissions.assignment_id
          AND a.assignment_status = 'publicada'
          AND (a.strict_deadline = FALSE OR NOW() <= a.due_at)
    )
);

-- ============================================================================
-- 4. TABLÓN DE ANUNCIOS DEL CURSO (public.course_announcements)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.course_announcements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
    content TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general'
        CHECK (category IN ('general', 'examen', 'material', 'sesion_sincrona', 'urgente')),
    attachment_url TEXT,
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_course_announcements_course_id
ON public.course_announcements(course_id, is_pinned DESC, created_at DESC);

ALTER TABLE public.course_announcements ENABLE ROW LEVEL SECURITY;

-- Políticas RLS sin recursión para course_announcements
DROP POLICY IF EXISTS "Docente administra anuncios de sus materias" ON public.course_announcements;
CREATE POLICY "Docente administra anuncios de sus materias"
ON public.course_announcements FOR ALL
TO authenticated
USING (
    author_id = auth.uid()
    OR EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = course_announcements.course_id
          AND c.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = course_announcements.course_id
          AND c.teacher_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "Alumno lee anuncios de sus materias inscritas" ON public.course_announcements;
CREATE POLICY "Alumno lee anuncios de sus materias inscritas"
ON public.course_announcements FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.course_enrollments ce
        WHERE ce.course_id = course_announcements.course_id
          AND ce.student_id = auth.uid()
    )
);
