-- ============================================================================
-- CLASS IA - Migración 0002: Trigger de Perfiles Auth, RPC de Inscripción
-- y Bucket Privado de Storage ('submissions') con Políticas RLS
-- ============================================================================

-- 1. FUNCIÓN RPC: join_course_by_code(p_invite_code TEXT)
-- Valida el código de 6 caracteres (case-insensitive), verifica que el curso esté
-- activo y registra al alumno en course_enrollments devolviendo el course_id
-- (o lanza un error claro si el código no existe o si ya está inscrito).
CREATE OR REPLACE FUNCTION public.join_course_by_code(p_invite_code TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_role public.user_role;
    v_clean_code TEXT;
    v_course_id UUID;
    v_already_enrolled BOOLEAN;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión para inscribirte a una materia.';
    END IF;

    SELECT role INTO v_role
    FROM public.profiles
    WHERE id = v_user_id;

    IF v_role IS DISTINCT FROM 'alumno' THEN
        RAISE EXCEPTION 'Solo las cuentas con rol de alumno pueden unirse a materias mediante código de invitación.';
    END IF;

    v_clean_code := upper(trim(coalesce(p_invite_code, '')));
    IF char_length(v_clean_code) <> 6 THEN
        RAISE EXCEPTION 'El código de invitación debe tener exactamente 6 caracteres.';
    END IF;

    SELECT c.id INTO v_course_id
    FROM public.courses c
    WHERE upper(c.invite_code) = v_clean_code
      AND c.is_active = TRUE;

    IF v_course_id IS NULL THEN
        RAISE EXCEPTION 'No existe ninguna materia activa con el código de invitación "%". Verifica el código con tu docente.', v_clean_code;
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM public.course_enrollments ce
        WHERE ce.course_id = v_course_id
          AND ce.student_id = v_user_id
    ) INTO v_already_enrolled;

    IF v_already_enrolled THEN
        RAISE EXCEPTION 'Ya te encuentras inscrito en esta materia.';
    END IF;

    INSERT INTO public.course_enrollments (course_id, student_id)
    VALUES (v_course_id, v_user_id);

    RETURN v_course_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.join_course_by_code(TEXT) TO authenticated;

-- ============================================================================
-- 2. TRIGGER on_auth_user_created SOBRE auth.users
-- Inserta automáticamente el perfil en public.profiles leyendo full_name,
-- role ('docente' | 'alumno') e institution desde raw_user_meta_data.
-- ============================================================================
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
        v_institution := 'Universidad';
    END IF;

    INSERT INTO public.profiles (id, email, full_name, role, institution)
    VALUES (
        NEW.id,
        NEW.email,
        v_full_name,
        v_role,
        v_institution
    )
    ON CONFLICT (id) DO UPDATE
    SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        role = EXCLUDED.role,
        institution = EXCLUDED.institution,
        updated_at = NOW();

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_auth_user();

-- ============================================================================
-- 3. BUCKET PRIVADO 'submissions' EN SUPABASE STORAGE Y POLÍTICAS RLS
-- Estructura de rutas: {user_id}/{assignment_id}/{timestamp}_{filename}
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'submissions',
    'submissions',
    FALSE,
    20971520, -- Límite de 20 MB por archivo
    ARRAY[
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain',
        'text/markdown',
        'text/x-python',
        'text/x-java-source',
        'text/x-c',
        'text/x-c++',
        'application/javascript',
        'application/typescript',
        'application/json',
        'application/octet-stream'
    ]
)
ON CONFLICT (id) DO UPDATE
SET
    public = FALSE,
    file_size_limit = EXCLUDED.file_size_limit;

-- 3.1 Alumno: Puede subir, actualizar, leer y eliminar archivos dentro de su propia carpeta ({user_id}/*)
DROP POLICY IF EXISTS "Alumno sube archivos a su carpeta personal" ON storage.objects;
CREATE POLICY "Alumno sube archivos a su carpeta personal"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'submissions'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Alumno actualiza archivos de su carpeta personal" ON storage.objects;
CREATE POLICY "Alumno actualiza archivos de su carpeta personal"
ON storage.objects FOR UPDATE
TO authenticated
USING (
    bucket_id = 'submissions'
    AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
    bucket_id = 'submissions'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Alumno lee sus propios archivos de entrega" ON storage.objects;
CREATE POLICY "Alumno lee sus propios archivos de entrega"
ON storage.objects FOR SELECT
TO authenticated
USING (
    bucket_id = 'submissions'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Alumno elimina sus propios archivos antes del cierre" ON storage.objects;
CREATE POLICY "Alumno elimina sus propios archivos antes del cierre"
ON storage.objects FOR DELETE
TO authenticated
USING (
    bucket_id = 'submissions'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- 3.2 Docente: Puede leer todos los archivos de las tareas que pertenecen a sus cursos
-- Ruta: {student_user_id}/{assignment_id}/{filename}
DROP POLICY IF EXISTS "Docente lee archivos de entregas de sus cursos" ON storage.objects;
CREATE POLICY "Docente lee archivos de entregas de sus cursos"
ON storage.objects FOR SELECT
TO authenticated
USING (
    bucket_id = 'submissions'
    AND EXISTS (
        SELECT 1
        FROM public.assignments a
        JOIN public.course_units cu ON cu.id = a.unit_id
        JOIN public.courses c ON c.id = cu.course_id
        WHERE a.id::text = (storage.foldername(storage.objects.name))[2]
          AND c.teacher_id = auth.uid()
    )
);
