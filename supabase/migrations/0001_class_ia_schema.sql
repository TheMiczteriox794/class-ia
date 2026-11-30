-- ============================================================================
-- CLASS IA - LMS Universitario con Evaluación Asistida por IA y Trazabilidad
-- Migración Inicial: Esquema SQL, pgvector, Triggers Zero-Trust y Políticas RLS
-- ============================================================================

-- 1. EXTENSIONES REQUERIDAS
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector"; -- pgvector para embeddings (Gemini text-embedding-004 = 768 dims)

-- 2. TIPOS ENUMERADOS (ENUMS)
DO $$ BEGIN
    CREATE TYPE public.user_role AS ENUM ('docente', 'alumno');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.integrity_risk_level AS ENUM ('bajo', 'medio', 'alto');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.submission_status AS ENUM (
        'borrador',
        'entregado',
        'evaluando_ia',
        'revision_docente',
        'publicado'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- 3. TABLAS PRINCIPALES
-- ============================================================================

-- 3.1 Perfiles de Usuario (Vinculados a Supabase Auth)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    role public.user_role NOT NULL DEFAULT 'alumno',
    institution TEXT DEFAULT 'Universidad',
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Función helper para consultar el rol del usuario autenticado en políticas RLS
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- 3.2 Materias / Cursos (Creados por el Docente con código único de 6 caracteres)
CREATE OR REPLACE FUNCTION public.generate_invite_code()
RETURNS CHAR(6)
LANGUAGE plpgsql
AS $$
DECLARE
    chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- Sin O, 0, I, 1 para evitar confusión visual
    result CHAR(6) := '';
    i INT;
BEGIN
    FOR i IN 1..6 LOOP
        result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
    END LOOP;
    RETURN result;
END;
$$;

CREATE TABLE IF NOT EXISTS public.courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
    description TEXT,
    academic_period TEXT NOT NULL DEFAULT '2026-2',
    invite_code CHAR(6) NOT NULL UNIQUE DEFAULT public.generate_invite_code(),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.3 Inscripciones de Alumnos (Unión mediante invite_code)
CREATE TABLE IF NOT EXISTS public.course_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_course_student UNIQUE (course_id, student_id)
);

-- 3.4 Unidades del Curso (Jerarquía estricta: Unidades 1, 2, 3, 4 y 5)
CREATE TABLE IF NOT EXISTS public.course_units (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    unit_number SMALLINT NOT NULL CHECK (unit_number BETWEEN 1 AND 5),
    title TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_course_unit_number UNIQUE (course_id, unit_number)
);

-- Trigger para inicializar automáticamente las Unidades 1 a 5 al crear una materia
CREATE OR REPLACE FUNCTION public.auto_create_course_units()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    u SMALLINT;
BEGIN
    FOR u IN 1..5 LOOP
        INSERT INTO public.course_units (course_id, unit_number, title)
        VALUES (NEW.id, u, 'Unidad ' || u);
    END LOOP;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_create_course_units ON public.courses;
CREATE TRIGGER trg_auto_create_course_units
AFTER INSERT ON public.courses
FOR EACH ROW
EXECUTE FUNCTION public.auto_create_course_units();

-- 3.5 Asignaciones / Tareas (Dentro de cada Unidad)
CREATE TABLE IF NOT EXISTS public.assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id UUID NOT NULL REFERENCES public.course_units(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
    description TEXT NOT NULL,
    due_at TIMESTAMPTZ NOT NULL, -- Fecha y hora estricta de cierre
    sync_session_url TEXT,       -- Enlace opcional para sesión síncrona externa (Meet/Zoom/Teams)
    max_score NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    allow_file_upload BOOLEAN NOT NULL DEFAULT TRUE,
    allow_integrated_editor BOOLEAN NOT NULL DEFAULT TRUE,
    rubric_ai_audit JSONB DEFAULT '{}'::jsonb, -- Última retroalimentación crítica del Copiloto IA
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.6 Criterios de Rúbrica (Vinculados a cada Asignación)
CREATE TABLE IF NOT EXISTS public.rubric_criteria (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
    position SMALLINT NOT NULL DEFAULT 1,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    weight_percentage NUMERIC(5,2) NOT NULL CHECK (weight_percentage > 0 AND weight_percentage <= 100),
    cognitive_traceability_hint TEXT, -- Qué evidencia específica o personal busca este criterio
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.7 Entregas de Alumnos y Telemetría de Trazabilidad Cognitiva
CREATE TABLE IF NOT EXISTS public.submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status public.submission_status NOT NULL DEFAULT 'borrador',
    content_text TEXT DEFAULT '', -- Redacción del editor integrado + texto extraído de archivos
    file_attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Estructura esperada de file_attachments:
    -- [{"name": "algoritmo.py", "storage_path": "submissions/...", "mime_type": "text/x-python", "size_bytes": 4120}]
    telemetry JSONB NOT NULL DEFAULT '{
        "active_editing_seconds": 0,
        "keystroke_count": 0,
        "paste_events_count": 0,
        "massive_paste_alerts": [],
        "focus_loss_count": 0,
        "snapshots_count": 0
    }'::jsonb,
    -- Embedding vectorial (768 dimensiones para Gemini text-embedding-004)
    content_embedding vector(768),
    submitted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_assignment_student UNIQUE (assignment_id, student_id)
);

-- Índice HNSW para búsqueda vectorial ultrarrápida de similitud coseno entre entregas
CREATE INDEX IF NOT EXISTS idx_submissions_embedding_hnsw
ON public.submissions
USING hnsw (content_embedding vector_cosine_ops);

-- 3.8 Matriz de Similitud Interna entre Compañeros (Paso A del Pipeline)
CREATE TABLE IF NOT EXISTS public.submission_similarity_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
    submission_a_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
    submission_b_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
    similarity_percentage NUMERIC(5,2) NOT NULL CHECK (similarity_percentage BETWEEN 0 AND 100),
    flagged_for_collusion BOOLEAN NOT NULL DEFAULT FALSE,
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_different_submissions CHECK (submission_a_id <> submission_b_id),
    CONSTRAINT uq_submission_pair UNIQUE (submission_a_id, submission_b_id)
);

-- 3.9 Evaluaciones Asistidas por IA + Revisión Docente (Human-in-the-Loop)
CREATE TABLE IF NOT EXISTS public.ai_evaluations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL UNIQUE REFERENCES public.submissions(id) ON DELETE CASCADE,

    -- Paso A: Resumen de Similitud Interna
    max_peer_similarity_pct NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    most_similar_submission_id UUID REFERENCES public.submissions(id) ON DELETE SET NULL,

    -- Paso B: Auditoría de Integridad y Fuentes
    integrity_risk public.integrity_risk_level NOT NULL DEFAULT 'bajo',
    integrity_justification TEXT NOT NULL,
    stylistic_audit JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- {"coherence_score": 85, "technical_depth": "alta", "telemetry_consistency": "...", "observed_signals": [...]}

    -- Paso C: Evaluación por Rúbrica (IA vs Docente)
    ai_suggested_score NUMERIC(5,2) NOT NULL CHECK (ai_suggested_score BETWEEN 0 AND 100),
    criterion_evaluations JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- [{"criterion_id": "...", "title": "...", "weight_percentage": 30, "ai_score": 85, "teacher_score": 85, "ai_feedback": "...", "teacher_comment": "...", "evidence_quote": "..."}]

    -- Paso D: Generador de Defensa Oral (3 preguntas técnicas personalizadas)
    oral_defense_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- [{"index": 1, "question": "...", "reference_excerpt": "...", "expected_mastery_indicator": "..."}]

    -- Panel de Revisión Docente (Human-in-the-Loop)
    final_score NUMERIC(5,2) CHECK (final_score BETWEEN 0 AND 100),
    teacher_general_feedback TEXT,
    reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    is_published_to_student BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. REGLAS DE NEGOCIO EN BASE DE DATOS (TRIGGERS Y FUNCIONES RPC)
-- ============================================================================

-- 4.1 Bloqueo Automático Estricto al llegar la Fecha y Hora de Cierre
CREATE OR REPLACE FUNCTION public.enforce_strict_assignment_deadline()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_due_at TIMESTAMPTZ;
    v_role public.user_role;
BEGIN
    SELECT public.get_current_user_role() INTO v_role;

    -- El bloqueo aplica estrictamente cuando el alumno crea o modifica su entrega
    IF v_role = 'alumno' THEN
        SELECT a.due_at INTO v_due_at
        FROM public.assignments a
        WHERE a.id = NEW.assignment_id;

        IF v_due_at IS NOT NULL AND NOW() > v_due_at THEN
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

DROP TRIGGER IF EXISTS trg_enforce_strict_deadline ON public.submissions;
CREATE TRIGGER trg_enforce_strict_deadline
BEFORE INSERT OR UPDATE ON public.submissions
FOR EACH ROW
EXECUTE FUNCTION public.enforce_strict_assignment_deadline();

-- 4.2 Función RPC para Paso A: Comparar Similitud Interna entre Compañeros (pgvector)
CREATE OR REPLACE FUNCTION public.match_peer_submissions(
    p_assignment_id UUID,
    p_submission_id UUID,
    p_query_embedding vector(768),
    p_similarity_threshold NUMERIC DEFAULT 0.65
)
RETURNS TABLE (
    peer_submission_id UUID,
    peer_student_id UUID,
    peer_student_name TEXT,
    similarity_percentage NUMERIC(5,2)
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        s.id AS peer_submission_id,
        s.student_id AS peer_student_id,
        p.full_name AS peer_student_name,
        ROUND(((1 - (s.content_embedding <=> p_query_embedding)) * 100)::numeric, 2) AS similarity_percentage
    FROM public.submissions s
    JOIN public.profiles p ON p.id = s.student_id
    WHERE s.assignment_id = p_assignment_id
      AND s.id <> p_submission_id
      AND s.content_embedding IS NOT NULL
      AND (1 - (s.content_embedding <=> p_query_embedding)) >= p_similarity_threshold
    ORDER BY s.content_embedding <=> p_query_embedding ASC
    LIMIT 10;
$$;

-- 4.3 Función RPC para que un Alumno se una a una Materia mediante el código de 6 caracteres
CREATE OR REPLACE FUNCTION public.join_course_by_code(p_invite_code TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_course_id UUID;
BEGIN
    IF public.get_current_user_role() <> 'alumno' THEN
        RAISE EXCEPTION 'Solo las cuentas con rol alumno pueden inscribirse mediante código.';
    END IF;

    SELECT id INTO v_course_id
    FROM public.courses
    WHERE upper(invite_code) = upper(trim(p_invite_code))
      AND is_active = TRUE;

    IF v_course_id IS NULL THEN
        RAISE EXCEPTION 'Código de invitación inválido o curso inactivo.';
    END IF;

    INSERT INTO public.course_enrollments (course_id, student_id)
    VALUES (v_course_id, auth.uid())
    ON CONFLICT (course_id, student_id) DO NOTHING;

    RETURN v_course_id;
END;
$$;

-- ============================================================================
-- 5. SEGURIDAD A NIVEL DE FILA (ROW LEVEL SECURITY - RLS)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rubric_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_similarity_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_evaluations ENABLE ROW LEVEL SECURITY;

-- 5.1 Políticas para PROFILES
CREATE POLICY "Perfiles visibles para usuarios autenticados"
ON public.profiles FOR SELECT
TO authenticated
USING (TRUE);

CREATE POLICY "Usuario actualiza su propio perfil"
ON public.profiles FOR UPDATE
TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- 5.2 Políticas para COURSES
CREATE POLICY "Docente gestiona sus propios cursos"
ON public.courses FOR ALL
TO authenticated
USING (teacher_id = auth.uid() AND public.get_current_user_role() = 'docente')
WITH CHECK (teacher_id = auth.uid() AND public.get_current_user_role() = 'docente');

CREATE POLICY "Alumno visualiza cursos donde está inscrito"
ON public.courses FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.course_enrollments ce
        WHERE ce.course_id = courses.id
          AND ce.student_id = auth.uid()
    )
);

-- 5.3 Políticas para COURSE_ENROLLMENTS
CREATE POLICY "Alumno ve sus propias inscripciones"
ON public.course_enrollments FOR SELECT
TO authenticated
USING (student_id = auth.uid());

CREATE POLICY "Docente ve y administra alumnos de sus cursos"
ON public.course_enrollments FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = course_enrollments.course_id
          AND c.teacher_id = auth.uid()
    )
);

-- 5.4 Políticas para COURSE_UNITS
CREATE POLICY "Docente gestiona unidades de sus cursos"
ON public.course_units FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = course_units.course_id
          AND c.teacher_id = auth.uid()
    )
);

CREATE POLICY "Alumno ve unidades de sus cursos inscritos"
ON public.course_units FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.course_enrollments ce
        WHERE ce.course_id = course_units.course_id
          AND ce.student_id = auth.uid()
    )
);

-- 5.5 Políticas para ASSIGNMENTS
CREATE POLICY "Docente gestiona tareas de sus cursos"
ON public.assignments FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.course_units cu
        JOIN public.courses c ON c.id = cu.course_id
        WHERE cu.id = assignments.unit_id
          AND c.teacher_id = auth.uid()
    )
);

CREATE POLICY "Alumno ve tareas publicadas de sus cursos"
ON public.assignments FOR SELECT
TO authenticated
USING (
    is_published = TRUE AND EXISTS (
        SELECT 1 FROM public.course_units cu
        JOIN public.course_enrollments ce ON ce.course_id = cu.course_id
        WHERE cu.id = assignments.unit_id
          AND ce.student_id = auth.uid()
    )
);

-- 5.6 Políticas para RUBRIC_CRITERIA
CREATE POLICY "Docente gestiona criterios de rúbrica de sus tareas"
ON public.rubric_criteria FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.assignments a
        JOIN public.course_units cu ON cu.id = a.unit_id
        JOIN public.courses c ON c.id = cu.course_id
        WHERE a.id = rubric_criteria.assignment_id
          AND c.teacher_id = auth.uid()
    )
);

CREATE POLICY "Alumno consulta criterios de rúbrica de tareas publicadas"
ON public.rubric_criteria FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.assignments a
        JOIN public.course_units cu ON cu.id = a.unit_id
        JOIN public.course_enrollments ce ON ce.course_id = cu.course_id
        WHERE a.id = rubric_criteria.assignment_id
          AND a.is_published = TRUE
          AND ce.student_id = auth.uid()
    )
);

-- 5.7 Políticas para SUBMISSIONS
CREATE POLICY "Alumno crea y edita su propia entrega antes del cierre"
ON public.submissions FOR ALL
TO authenticated
USING (student_id = auth.uid())
WITH CHECK (
    student_id = auth.uid() AND EXISTS (
        SELECT 1 FROM public.assignments a
        WHERE a.id = submissions.assignment_id
          AND NOW() <= a.due_at
    )
);

CREATE POLICY "Docente visualiza y actualiza estado de entregas de sus cursos"
ON public.submissions FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.assignments a
        JOIN public.course_units cu ON cu.id = a.unit_id
        JOIN public.courses c ON c.id = cu.course_id
        WHERE a.id = submissions.assignment_id
          AND c.teacher_id = auth.uid()
    )
);

-- 5.8 Políticas para SUBMISSION_SIMILARITY_MATCHES (Solo visible para el Docente)
CREATE POLICY "Docente visualiza matriz de similitud de sus tareas"
ON public.submission_similarity_matches FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.assignments a
        JOIN public.course_units cu ON cu.id = a.unit_id
        JOIN public.courses c ON c.id = cu.course_id
        WHERE a.id = submission_similarity_matches.assignment_id
          AND c.teacher_id = auth.uid()
    )
);

-- 5.9 Políticas para AI_EVALUATIONS (Human-in-the-Loop)
CREATE POLICY "Docente gestiona evaluaciones IA y publica calificación final"
ON public.ai_evaluations FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.submissions s
        JOIN public.assignments a ON a.id = s.assignment_id
        JOIN public.course_units cu ON cu.id = a.unit_id
        JOIN public.courses c ON c.id = cu.course_id
        WHERE s.id = ai_evaluations.submission_id
          AND c.teacher_id = auth.uid()
    )
);

CREATE POLICY "Alumno ve su evaluación únicamente cuando el docente la publica"
ON public.ai_evaluations FOR SELECT
TO authenticated
USING (
    is_published_to_student = TRUE AND EXISTS (
        SELECT 1 FROM public.submissions s
        WHERE s.id = ai_evaluations.submission_id
          AND s.student_id = auth.uid()
    )
);
