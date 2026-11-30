-- ============================================================================
-- CLASS IA - Migración 0004: Funcionalidades Enterprise LMS (Modelo TecNM / ITZ)
-- 1. Encuadre e Instrumentación Didáctica por Competencias en course_units
-- 2. Sistema de Segundas Oportunidades e Historial de Intentos en submissions
-- 3. Evaluaciones Diagnósticas / Quizzes Rápidos con IA (course_quizzes y quiz_attempts)
-- 4. Centro de Notificaciones en Tiempo Real (notifications + Triggers automáticos)
-- ============================================================================

-- ============================================================================
-- 1. ENCUADRE E INSTRUMENTACIÓN DIDÁCTICA EN public.course_units
-- ============================================================================
ALTER TABLE public.course_units
    ADD COLUMN IF NOT EXISTS specific_competency TEXT DEFAULT 'Desarrolla soluciones aplicando los fundamentos teóricos y prácticos de la unidad.',
    ADD COLUMN IF NOT EXISTS weight_percentage INTEGER NOT NULL DEFAULT 20
        CHECK (weight_percentage >= 1 AND weight_percentage <= 100),
    ADD COLUMN IF NOT EXISTS syllabus_topics TEXT DEFAULT E'1. Fundamentos teóricos de la unidad\n2. Análisis y diseño de soluciones\n3. Implementación práctica y validación';

-- ============================================================================
-- 2. SISTEMA DE SEGUNDAS OPORTUNIDADES EN public.submissions
-- ============================================================================
ALTER TABLE public.submissions
    ADD COLUMN IF NOT EXISTS attempt_number INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS allow_resubmission BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS previous_attempts_history JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Actualizar trigger de bloqueo de fecha límite para permitir re-entrega cuando allow_resubmission = TRUE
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
    v_allow_resub BOOLEAN;
BEGIN
    SELECT public.get_current_user_role() INTO v_role;

    IF v_role = 'alumno' THEN
        SELECT a.due_at, a.strict_deadline, a.assignment_status
        INTO v_due_at, v_strict, v_status
        FROM public.assignments a
        WHERE a.id = NEW.assignment_id;

        v_allow_resub := COALESCE(OLD.allow_resubmission, FALSE) OR COALESCE(NEW.allow_resubmission, FALSE);

        IF v_status = 'cerrada' AND NOT v_allow_resub THEN
            RAISE EXCEPTION 'TAREA_CERRADA: Esta asignación ha sido cerrada oficialmente por el docente.'
                USING ERRCODE = 'P0001';
        END IF;

        IF COALESCE(v_strict, TRUE) = TRUE AND v_due_at IS NOT NULL AND NOW() > v_due_at AND NOT v_allow_resub THEN
            RAISE EXCEPTION 'BLOQUEO_ESTRICTO_CIERRE: La fecha y hora límite de entrega (%) ha expirado.', v_due_at
                USING ERRCODE = 'P0001';
        END IF;

        IF NEW.status = 'entregado' AND (OLD IS NULL OR OLD.status = 'borrador' OR OLD.allow_resubmission = TRUE) THEN
            NEW.submitted_at := NOW();
        END IF;
    END IF;

    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

-- Actualizar política RLS en submissions para contemplar allow_resubmission = TRUE
DROP POLICY IF EXISTS "Alumno crea y edita su propia entrega antes del cierre" ON public.submissions;
CREATE POLICY "Alumno crea y edita su propia entrega antes del cierre"
ON public.submissions FOR ALL
TO authenticated
USING (student_id = auth.uid())
WITH CHECK (
    student_id = auth.uid() AND (
        allow_resubmission = TRUE
        OR attempt_number > 1
        OR EXISTS (
            SELECT 1 FROM public.assignments a
            WHERE a.id = submissions.assignment_id
              AND a.assignment_status = 'publicada'
              AND (a.strict_deadline = FALSE OR NOW() <= a.due_at)
        )
    )
);

-- ============================================================================
-- 3. EVALUACIONES DIAGNÓSTICAS / QUIZZES RÁPIDOS CON IA
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.course_quizzes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    unit_id UUID NOT NULL REFERENCES public.course_units(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
    description TEXT,
    time_limit_minutes INTEGER NOT NULL DEFAULT 15 CHECK (time_limit_minutes BETWEEN 3 AND 180),
    questions JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Estructura: [{"id": "q1", "question": "...", "code_snippet": "...", "options": ["A","B","C","D"], "correct_option_index": 0, "explanation": "..."}]
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.quiz_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id UUID NOT NULL REFERENCES public.course_quizzes(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    answers JSONB NOT NULL DEFAULT '[]'::jsonb,
    score NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 100),
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_quiz_student_attempt UNIQUE (quiz_id, student_id)
);

ALTER TABLE public.course_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

-- Políticas RLS sin recursión para course_quizzes
DROP POLICY IF EXISTS "Docente administra quizzes de sus materias" ON public.course_quizzes;
CREATE POLICY "Docente administra quizzes de sus materias"
ON public.course_quizzes FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = course_quizzes.course_id
          AND c.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = course_quizzes.course_id
          AND c.teacher_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "Alumno lee quizzes publicados de sus materias" ON public.course_quizzes;
CREATE POLICY "Alumno lee quizzes publicados de sus materias"
ON public.course_quizzes FOR SELECT
TO authenticated
USING (
    is_published = TRUE AND EXISTS (
        SELECT 1 FROM public.course_enrollments ce
        WHERE ce.course_id = course_quizzes.course_id
          AND ce.student_id = auth.uid()
    )
);

-- Políticas RLS sin recursión para quiz_attempts
DROP POLICY IF EXISTS "Alumno registra y consulta sus propios intentos de quiz" ON public.quiz_attempts;
CREATE POLICY "Alumno registra y consulta sus propios intentos de quiz"
ON public.quiz_attempts FOR ALL
TO authenticated
USING (student_id = auth.uid())
WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "Docente consulta intentos de quiz de sus cursos" ON public.quiz_attempts;
CREATE POLICY "Docente consulta intentos de quiz de sus cursos"
ON public.quiz_attempts FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.course_quizzes cq
        JOIN public.courses c ON c.id = cq.course_id
        WHERE cq.id = quiz_attempts.quiz_id
          AND c.teacher_id = auth.uid()
    )
);

-- ============================================================================
-- 4. CENTRO DE NOTIFICACIONES EN TIEMPO REAL (public.notifications)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    notification_type TEXT NOT NULL DEFAULT 'general'
        CHECK (notification_type IN (
            'anuncio',
            'tarea',
            'calificacion',
            'segunda_oportunidad',
            'entrega_alumno',
            'alerta_integridad',
            'quiz',
            'general'
        )),
    link_url TEXT,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
ON public.notifications(user_id, is_read, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuario consulta y actualiza sus propias notificaciones" ON public.notifications;
CREATE POLICY "Usuario consulta y actualiza sus propias notificaciones"
ON public.notifications FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Usuarios autenticados pueden emitir notificaciones" ON public.notifications;
CREATE POLICY "Usuarios autenticados pueden emitir notificaciones"
ON public.notifications FOR INSERT
TO authenticated
WITH CHECK (TRUE);

-- 4.1 Trigger: Notificar a los alumnos cuando el docente publica un anuncio
CREATE OR REPLACE FUNCTION public.notify_students_on_announcement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_course_title TEXT;
BEGIN
    SELECT title INTO v_course_title FROM public.courses WHERE id = NEW.course_id;

    INSERT INTO public.notifications (user_id, title, message, notification_type, link_url)
    SELECT
        ce.student_id,
        'Nuevo aviso en ' || COALESCE(v_course_title, 'tu asignatura'),
        NEW.title,
        'anuncio',
        '/alumno/cursos/' || NEW.course_id
    FROM public.course_enrollments ce
    WHERE ce.course_id = NEW.course_id;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_on_announcement ON public.course_announcements;
CREATE TRIGGER trg_notify_on_announcement
AFTER INSERT ON public.course_announcements
FOR EACH ROW
EXECUTE FUNCTION public.notify_students_on_announcement();

-- 4.2 Trigger: Notificar a los alumnos cuando el docente publica una nueva tarea
CREATE OR REPLACE FUNCTION public.notify_students_on_new_assignment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_course_id UUID;
    v_course_title TEXT;
    v_unit_number SMALLINT;
BEGIN
    IF NEW.is_published = TRUE THEN
        SELECT cu.course_id, cu.unit_number, c.title
        INTO v_course_id, v_unit_number, v_course_title
        FROM public.course_units cu
        JOIN public.courses c ON c.id = cu.course_id
        WHERE cu.id = NEW.unit_id;

        IF v_course_id IS NOT NULL THEN
            INSERT INTO public.notifications (user_id, title, message, notification_type, link_url)
            SELECT
                ce.student_id,
                'Nueva tarea en ' || COALESCE(v_course_title, 'Materia') || ' (U' || v_unit_number || ')',
                NEW.title || ' • Fecha límite: ' || to_char(NEW.due_at, 'DD/MM/YYYY HH24:MI'),
                'tarea',
                '/alumno/cursos/' || v_course_id || '/tareas/' || NEW.id
            FROM public.course_enrollments ce
            WHERE ce.course_id = v_course_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_on_new_assignment ON public.assignments;
CREATE TRIGGER trg_notify_on_new_assignment
AFTER INSERT ON public.assignments
FOR EACH ROW
EXECUTE FUNCTION public.notify_students_on_new_assignment();

-- 4.3 Trigger: Notificar al docente cuando un alumno entrega una tarea y al alumno cuando se habilita 2da oportunidad
CREATE OR REPLACE FUNCTION public.notify_on_submission_events()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_course_id UUID;
    v_teacher_id UUID;
    v_assign_title TEXT;
    v_student_name TEXT;
BEGIN
    SELECT a.title, cu.course_id, c.teacher_id
    INTO v_assign_title, v_course_id, v_teacher_id
    FROM public.assignments a
    JOIN public.course_units cu ON cu.id = a.unit_id
    JOIN public.courses c ON c.id = cu.course_id
    WHERE a.id = NEW.assignment_id;

    -- Caso A: Alumno envía entrega (Intento 1 o 2da oportunidad)
    IF NEW.status = 'entregado' AND (OLD IS NULL OR OLD.status <> 'entregado') THEN
        SELECT full_name INTO v_student_name FROM public.profiles WHERE id = NEW.student_id;

        IF v_teacher_id IS NOT NULL THEN
            INSERT INTO public.notifications (user_id, title, message, notification_type, link_url)
            VALUES (
                v_teacher_id,
                'Nueva entrega recibida (Intento #' || COALESCE(NEW.attempt_number, 1) || ')',
                COALESCE(v_student_name, 'Un alumno') || ' entregó "' || COALESCE(v_assign_title, 'Tarea') || '"',
                'entrega_alumno',
                '/docente/cursos/' || v_course_id || '/tareas/' || NEW.assignment_id || '/revision/' || NEW.id
            );
        END IF;
    END IF;

    -- Caso B: Docente habilita Segunda Oportunidad (allow_resubmission pasa a TRUE)
    IF NEW.allow_resubmission = TRUE AND (OLD IS NULL OR OLD.allow_resubmission = FALSE) THEN
        INSERT INTO public.notifications (user_id, title, message, notification_type, link_url)
        VALUES (
            NEW.student_id,
            'Segunda Oportunidad Autorizada por tu Docente',
            'Puedes enviar un segundo intento mejorado en "' || COALESCE(v_assign_title, 'Tarea') || '".',
            'segunda_oportunidad',
            '/alumno/cursos/' || v_course_id || '/tareas/' || NEW.assignment_id
        );
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_on_submission_events ON public.submissions;
CREATE TRIGGER trg_notify_on_submission_events
AFTER INSERT OR UPDATE ON public.submissions
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_submission_events();

-- 4.4 Trigger: Notificar al alumno al publicarse su calificación y al docente si hay alerta alta de integridad
CREATE OR REPLACE FUNCTION public.notify_on_evaluation_events()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_student_id UUID;
    v_assignment_id UUID;
    v_assign_title TEXT;
    v_course_id UUID;
    v_teacher_id UUID;
    v_student_name TEXT;
BEGIN
    SELECT s.student_id, s.assignment_id, a.title, cu.course_id, c.teacher_id
    INTO v_student_id, v_assignment_id, v_assign_title, v_course_id, v_teacher_id
    FROM public.submissions s
    JOIN public.assignments a ON a.id = s.assignment_id
    JOIN public.course_units cu ON cu.id = a.unit_id
    JOIN public.courses c ON c.id = cu.course_id
    WHERE s.id = NEW.submission_id;

    -- Caso A: Calificación publicada al alumno
    IF NEW.is_published_to_student = TRUE AND (OLD IS NULL OR OLD.is_published_to_student = FALSE OR OLD.final_score IS DISTINCT FROM NEW.final_score) THEN
        INSERT INTO public.notifications (user_id, title, message, notification_type, link_url)
        VALUES (
            v_student_id,
            'Calificación Oficial Publicada: ' || COALESCE(NEW.final_score, 0) || '/100',
            'Tu docente publicó la evaluación y preguntas de defensa oral en "' || COALESCE(v_assign_title, 'Tarea') || '".',
            'calificacion',
            '/alumno/cursos/' || v_course_id || '/tareas/' || v_assignment_id
        );
    END IF;

    -- Caso B: Alerta alta de integridad o colusión detectada al evaluar con IA
    IF (TG_OP = 'INSERT' OR (OLD IS NOT NULL AND OLD.integrity_risk <> 'alto')) AND (NEW.integrity_risk = 'alto' OR NEW.max_peer_similarity_pct >= 80) THEN
        SELECT full_name INTO v_student_name FROM public.profiles WHERE id = v_student_id;

        IF v_teacher_id IS NOT NULL THEN
            INSERT INTO public.notifications (user_id, title, message, notification_type, link_url)
            VALUES (
                v_teacher_id,
                'Alerta de Integridad Cognitiva (' || upper(NEW.integrity_risk::text) || ')',
                'La entrega de ' || COALESCE(v_student_name, 'Alumno') || ' en "' || COALESCE(v_assign_title, 'Tarea') || '" requiere defensa oral.',
                'alerta_integridad',
                '/docente/cursos/' || v_course_id || '/tareas/' || v_assignment_id || '/revision/' || NEW.submission_id
            );
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_on_evaluation_events ON public.ai_evaluations;
CREATE TRIGGER trg_notify_on_evaluation_events
AFTER INSERT OR UPDATE ON public.ai_evaluations
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_evaluation_events();
