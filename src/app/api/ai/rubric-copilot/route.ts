import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  RubricCopilotResponseSchema,
  RubricCriterionInputSchema,
} from '@/lib/ai/schemas';
import {
  RUBRIC_COPILOT_SYSTEM_PROMPT,
  buildRubricCopilotUserPrompt,
} from '@/lib/ai/prompts';
import { generateObjectWithFallback } from '@/lib/ai/modelFallback';
import {
  createSupabaseServerClient,
  createSupabaseAdminClient,
} from '@/lib/supabase/server';

export const maxDuration = 60;

const RequestBodySchema = z.object({
  courseId: z.string().uuid().optional(),
  courseTitle: z.string().default('Materia Universitaria'),
  unitNumber: z.number().int().min(1).max(5).default(1),
  assignmentTitle: z.string().min(3),
  assignmentDescription: z.string().min(10),
  mode: z.enum(['generate', 'audit', 'harden_anti_ai']).default('audit'),
  currentCriteria: z.array(RubricCriterionInputSchema).default([]),
  teacherInstruction: z.string().optional(),
});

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
            'No autorizado (401). Debes iniciar sesión para utilizar el Copiloto de Rúbricas con IA.',
        },
        { status: 401 }
      );
    }

    const rawBody = await req.json();
    const parsed = RequestBodySchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Datos de entrada inválidos para el Copiloto de Rúbricas.',
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    const supabaseAdmin = createSupabaseAdminClient();

    // 2. Autorización estricta Anti-IDOR en Base de Datos:
    // Verificar que el usuario tenga rol 'docente' y que, si envía courseId, sea el teacher_id titular.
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
            'Acceso denegado (403 Forbidden): Solo los usuarios con rol Docente pueden utilizar el Copiloto de Rúbricas.',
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

      if (course && course.teacher_id !== user.id) {
        return NextResponse.json(
          {
            error:
              'Acceso denegado (403 Forbidden): No eres el docente titular de esta asignatura.',
          },
          { status: 403 }
        );
      }
    }

    // 3. Llamada estructurada con fallback automático:
    // gemini-3.8-flash -> gemini-3.8-flash-lite -> gemini-3-flash-preview
    const { object: copilotAudit, modelUsed } =
      await generateObjectWithFallback({
        schema: RubricCopilotResponseSchema,
        system: RUBRIC_COPILOT_SYSTEM_PROMPT,
        prompt: buildRubricCopilotUserPrompt(payload),
        temperature: 0.2,
      });

    return NextResponse.json({
      success: true,
      modelUsed,
      data: copilotAudit,
    });
  } catch (error) {
    console.error('[RUBRIC_COPILOT_ERROR]:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `Error del Copiloto IA: ${error.message}`
            : 'No se pudo procesar el análisis del Copiloto de Rúbricas con IA.',
      },
      { status: 500 }
    );
  }
}
