-- ============================================================================
-- CLASS IA - Migración 0005: Interfaces Estructurales de LMS Completo (TecNM / ITZ)
-- 1. Mensajería Académica Docente-Alumno (public.course_messages + Notificaciones)
-- 2. Banco Reutilizable de Rúbricas (public.rubric_templates)
-- ============================================================================

-- ============================================================================
-- 1. MENSAJERÍA ACADÉMICA DOCENTE-ALUMNO (public.course_messages)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.course_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    assignment_id UUID REFERENCES public.assignments(id) ON DELETE SET NULL,
    subject TEXT,
    content TEXT NOT NULL CHECK (char_length(trim(content)) >= 1),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_course_messages_course_participants
ON public.course_messages(course_id, sender_id, recipient_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_course_messages_recipient_unread
ON public.course_messages(recipient_id, is_read, created_at DESC);

ALTER TABLE public.course_messages ENABLE ROW LEVEL SECURITY;

-- Políticas RLS sin recursión para course_messages
DROP POLICY IF EXISTS "Participantes leen sus mensajes del curso" ON public.course_messages;
CREATE POLICY "Participantes leen sus mensajes del curso"
ON public.course_messages FOR SELECT
TO authenticated
USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
);

DROP POLICY IF EXISTS "Docente o alumno inscrito envía mensajes en el curso" ON public.course_messages;
CREATE POLICY "Docente o alumno inscrito envía mensajes en el curso"
ON public.course_messages FOR INSERT
TO authenticated
WITH CHECK (
    sender_id = auth.uid()
    AND (
        EXISTS (
            SELECT 1 FROM public.courses c
            WHERE c.id = course_messages.course_id
              AND c.teacher_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.course_enrollments ce
            WHERE ce.course_id = course_messages.course_id
              AND ce.student_id = auth.uid()
        )
    )
);

DROP POLICY IF EXISTS "Destinatario marca mensajes como leídos" ON public.course_messages;
CREATE POLICY "Destinatario marca mensajes como leídos"
ON public.course_messages FOR UPDATE
TO authenticated
USING (recipient_id = auth.uid() OR sender_id = auth.uid())
WITH CHECK (recipient_id = auth.uid() OR sender_id = auth.uid());

-- Trigger para emitir notificación automática al recibir un mensaje académico
CREATE OR REPLACE FUNCTION public.notify_on_course_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_sender_name TEXT;
    v_course_title TEXT;
BEGIN
    SELECT full_name INTO v_sender_name FROM public.profiles WHERE id = NEW.sender_id;
    SELECT title INTO v_course_title FROM public.courses WHERE id = NEW.course_id;

    INSERT INTO public.notifications (user_id, title, message, notification_type, link_url)
    VALUES (
        NEW.recipient_id,
        'Mensaje de ' || COALESCE(v_sender_name, 'Usuario') || ' (' || COALESCE(v_course_title, 'Curso') || ')',
        left(NEW.content, 140),
        'general',
        '/mensajes?courseId=' || NEW.course_id
    );

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_on_course_message ON public.course_messages;
CREATE TRIGGER trg_notify_on_course_message
AFTER INSERT ON public.course_messages
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_course_message();

-- ============================================================================
-- 2. BANCO REUTILIZABLE DE RÚBRICAS (public.rubric_templates)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.rubric_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
    category TEXT NOT NULL DEFAULT 'Ingeniería y Programación',
    description TEXT,
    criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Estructura: [{"title": "...", "description": "...", "weight_percentage": 40, "cognitive_traceability_hint": "..."}]
    is_shared_institutional BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rubric_templates_teacher
ON public.rubric_templates(teacher_id, created_at DESC);

ALTER TABLE public.rubric_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Docente administra su banco de rúbricas" ON public.rubric_templates;
CREATE POLICY "Docente administra su banco de rúbricas"
ON public.rubric_templates FOR ALL
TO authenticated
USING (
    teacher_id = auth.uid()
    OR is_shared_institutional = TRUE
)
WITH CHECK (teacher_id = auth.uid());
