import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { GeneratedQuizSchema } from '@/lib/ai/schemas';
import { generateObjectWithFallback } from '@/lib/ai/modelFallback';
import {
  createSupabaseServerClient,
  createSupabaseAdminClient,
} from '@/lib/supabase/server';

export const maxDuration = 60;

const GenerateQuizBodySchema = z.object({
  courseId: z.string().uuid().optional(),
  courseTitle: z.string().default('Asignatura Universitaria'),
  unitNumber: z.number().int().min(1).max(5),
  unitTitle: z.string().min(2),
  specificCompetency: z.string().default(''),
  syllabusTopics: z.string().default(''),
  questionCount: z.number().int().min(3).max(6).default(5),
});

const QUIZ_GENERATOR_SYSTEM_PROMPT = `Eres el "Diseñador de Evaluaciones Diagnósticas por Competencias" de Class IA (Estándar Tecnológico Nacional de México - TecNM / ITZ).
Tu misión es generar un quiz diagnóstico riguroso, formativo y de aplicación práctica a partir del temario y la competencia específica de una unidad académica.

REGLAS PEDAGÓGICAS:
1. Diseña preguntas que evalúen comprensión conceptual profunda, razonamiento lógico y análisis de casos o fragmentos de código (evita preguntas memorísticas triviales).
2. Cada pregunta debe tener exactamente 4 opciones plausibles y un único índice correcto (0 a 3).
3. Incluye una explicación formativa breve para que el alumno reciba retroalimentación inmediata al terminar su intento.`;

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

    const rawBody = await req.json();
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

    if (payload.courseId) {
      const { data: course } = await supabaseAdmin
        .from('courses')
        .select('teacher_id')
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
    }

    const { object: generatedQuiz, modelUsed } =
      await generateObjectWithFallback({
        schema: GeneratedQuizSchema,
        system: QUIZ_GENERATOR_SYSTEM_PROMPT,
        prompt: JSON.stringify(
          {
            course_title: payload.courseTitle,
            unit_number: payload.unitNumber,
            unit_title: payload.unitTitle,
            specific_competency:
              payload.specificCompetency ||
              'Aplicar los principios técnicos de la unidad en la resolución de problemas.',
            syllabus_topics:
              payload.syllabusTopics ||
              'Fundamentos, análisis de casos y validación práctica.',
            requested_questions_count: payload.questionCount,
          },
          null,
          2
        ),
        temperature: 0.25,
      });

    return NextResponse.json({
      success: true,
      modelUsed,
      data: generatedQuiz,
    });
  } catch (error) {
    console.error('[GENERATE_QUIZ_ERROR]:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `Error al generar quiz con Gemini: ${error.message}`
            : 'No se pudo generar la evaluación diagnóstica con IA.',
      },
      { status: 500 }
    );
  }
}
