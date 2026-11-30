export const maxDuration = 60;

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { GeneratedQuizSchema } from '@/lib/ai/schemas';
import { generateObjectWithFallback } from '@/lib/ai/modelFallback';
import {
  createSupabaseServerClient,
  createSupabaseAdminClient,
} from '@/lib/supabase/server';

const GenerateQuizBodySchema = z.object({
  courseId: z.string().uuid().optional(),
  courseTitle: z.string().optional().default('Asignatura Universitaria'),
  unitNumber: z.coerce.number().int().min(1).max(5).default(1),
  unitTitle: z.string().optional().default(''),
  specificCompetency: z.string().optional().default(''),
  syllabusTopics: z.string().optional().default(''),
  questionCount: z.coerce.number().int().min(3).max(6).default(5),
});

const QUIZ_GENERATOR_SYSTEM_PROMPT = `Eres el "Diseñador de Evaluaciones Diagnósticas por Competencias" de Class IA (Estándar Tecnológico Nacional de México - TecNM / ITZ).
Tu misión es generar un quiz diagnóstico riguroso, formativo y de aplicación práctica a partir del temario o del contexto de la unidad y nombre de la asignatura.

REGLAS PEDAGÓGICAS:
1. Diseña preguntas que evalúen comprensión conceptual profunda, razonamiento lógico y análisis de casos o fragmentos de código (evita preguntas memorísticas triviales).
2. Cada pregunta debe tener exactamente 4 opciones plausibles y un único índice correcto (0 a 3).
3. Incluye una explicación formativa breve para que el alumno reciba retroalimentación inmediata al terminar su intento.
4. Si el temario específico aún no fue capturado, infiere los temas fundamentales a partir del título de la unidad y el nombre de la asignatura universitaria.`;

export async function POST(req: NextRequest) {
  try {
    // 1. Validar sesión autenticada
    const supabaseAuth = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabaseAuth.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          error:
            'No autorizado (401). Debes iniciar sesión como docente para generar quizzes con IA.',
        },
        { status: 401 }
      );
    }

    let rawBody: unknown = {};
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        {
          error: 'El cuerpo de la solicitud no contiene un JSON válido.',
        },
        { status: 400 }
      );
    }

    const parsed = GenerateQuizBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Datos inválidos para generar la evaluación diagnóstica.',
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    const supabaseAdmin = createSupabaseAdminClient();

    // 2. Verificación estricta Anti-IDOR en base de datos
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    const userRole = profile?.role || user.user_metadata?.role;
    if (userRole !== 'docente') {
      return NextResponse.json(
        {
          error:
            'Acceso denegado (403 Forbidden): Solo los docentes pueden generar evaluaciones diagnósticas.',
        },
        { status: 403 }
      );
    }

    let dbCourseTitle = payload.courseTitle?.trim() || '';
    let dbUnitTitle = payload.unitTitle?.trim() || '';
    let dbSpecificCompetency = payload.specificCompetency?.trim() || '';
    let dbSyllabusTopics = payload.syllabusTopics?.trim() || '';

    if (payload.courseId) {
      const { data: course } = await supabaseAdmin
        .from('courses')
        .select('teacher_id, title, description')
        .eq('id', payload.courseId)
        .maybeSingle();

      if (!course || course.teacher_id !== user.id) {
        return NextResponse.json(
          {
            error:
              'Acceso denegado (403 Forbidden): El curso especificado no pertenece a tu cuenta docente.',
          },
          { status: 403 }
        );
      }

      if (!dbCourseTitle && course.title) {
        dbCourseTitle = course.title;
      }

      // Consultar la unidad en base de datos por si tiene temario o título guardado
      const { data: unitRow } = await supabaseAdmin
        .from('course_units')
        .select('title, description, specific_competency, syllabus_topics')
        .eq('course_id', payload.courseId)
        .eq('unit_number', payload.unitNumber)
        .maybeSingle();

      if (unitRow) {
        if (!dbUnitTitle && unitRow.title) {
          dbUnitTitle = unitRow.title;
        }
        if (!dbSpecificCompetency && unitRow.specific_competency) {
          dbSpecificCompetency = unitRow.specific_competency;
        }
        if (!dbSyllabusTopics && unitRow.syllabus_topics) {
          dbSyllabusTopics = unitRow.syllabus_topics;
        }
      }
    }

    const effectiveCourseTitle = dbCourseTitle || 'Asignatura Universitaria';
    const effectiveUnitTitle =
      dbUnitTitle || `Unidad ${payload.unitNumber} de ${effectiveCourseTitle}`;
    const effectiveCompetency =
      dbSpecificCompetency ||
      `Comprender y aplicar los fundamentos teóricos y prácticos de ${effectiveUnitTitle} en la asignatura ${effectiveCourseTitle}.`;

    // Si la unidad aún no tiene temario capturado en course_units.syllabus_topics,
    // usar automáticamente el título de la unidad y el nombre de la asignatura como contexto
    const effectiveSyllabusContext =
      dbSyllabusTopics ||
      `Contexto automático por asignatura y unidad: Temas esenciales correspondientes a "${effectiveUnitTitle}" (Unidad ${payload.unitNumber}) de la materia "${effectiveCourseTitle}".`;

    const { object: generatedQuiz, modelUsed } =
      await generateObjectWithFallback({
        schema: GeneratedQuizSchema,
        system: QUIZ_GENERATOR_SYSTEM_PROMPT,
        prompt: JSON.stringify(
          {
            course_title: effectiveCourseTitle,
            unit_number: payload.unitNumber,
            unit_title: effectiveUnitTitle,
            specific_competency: effectiveCompetency,
            syllabus_topics: effectiveSyllabusContext,
            requested_questions_count: payload.questionCount,
          },
          null,
          2
        ),
        temperature: 0.25,
      });

    // Normalizar que cada pregunta tenga siempre exactamente 4 opciones e ID válido
    const normalizedQuestions = (generatedQuiz.questions || []).map(
      (q, index) => {
        const opts = Array.isArray(q.options) ? q.options.slice(0, 4) : [];
        while (opts.length < 4) {
          opts.push(`Opción ${opts.length + 1}`);
        }
        const safeCorrectIndex =
          typeof q.correct_option_index === 'number' &&
          q.correct_option_index >= 0 &&
          q.correct_option_index <= 3
            ? q.correct_option_index
            : 0;

        return {
          id: q.id || `q-${index + 1}`,
          question: q.question,
          code_snippet: q.code_snippet || '',
          options: opts,
          correct_option_index: safeCorrectIndex,
          explanation: q.explanation || '',
        };
      }
    );

    return NextResponse.json({
      success: true,
      modelUsed,
      data: {
        quiz_title:
          generatedQuiz.quiz_title ||
          `Evaluación Diagnóstica • ${effectiveUnitTitle}`,
        quiz_description:
          generatedQuiz.quiz_description ||
          `Evaluación diagnóstica de la Unidad ${payload.unitNumber} (${effectiveCourseTitle}).`,
        questions: normalizedQuestions,
      },
    });
  } catch (error) {
    console.error('[GENERATE_QUIZ_ERROR]:', error);
    const message =
      error instanceof Error
        ? `Error al generar quiz con Gemini: ${error.message}`
        : 'No se pudo generar la evaluación diagnóstica con IA.';

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
