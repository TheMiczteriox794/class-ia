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
import { createSupabaseServerClient } from '@/lib/supabase/server';

const RequestBodySchema = z.object({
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
    // 1. Blindaje de seguridad para despliegue público: verificar sesión autenticada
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

    // 2. Llamada estructurada con fallback automático:
    // gemini-3.8-flash -> gemini-3.8-flash-lite -> gemini-3.5-flash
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
