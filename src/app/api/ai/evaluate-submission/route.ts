import { NextRequest, NextResponse } from 'next/server';
import { embed } from 'ai';
import { google } from '@ai-sdk/google';
import { z } from 'zod';
import { AutomatedEvaluationSchema } from '@/lib/ai/schemas';
import {
  AUTOMATED_EVALUATION_SYSTEM_PROMPT,
  buildEvaluationUserPrompt,
} from '@/lib/ai/prompts';
import { generateObjectWithFallback } from '@/lib/ai/modelFallback';
import {
  createSupabaseServerClient,
  createSupabaseAdminClient,
} from '@/lib/supabase/server';
import {
  buildFullSubmissionContent,
  SubmissionFileAttachment,
} from '@/lib/files/extractText';

const EvaluateRequestSchema = z.object({
  submissionId: z.string().uuid(),
  forceReevaluate: z.boolean().optional().default(false),
});

export const maxDuration = 60;

/**
 * Pipeline Automatizado de Evaluación (Pasos A, B, C y D) Optimizado con Ejecución Paralela:
 * 1. Blindaje de sesión autenticada (401 Unauthorized si no hay sesión) + Guardia de ejecución única.
 * 2. Extractor unificado de archivos adjuntos (.pdf, .docx, .py, .java, .cpp, .js, .ts, .txt, .md) + texto del editor.
 * 3. Ejecución en paralelo (`Promise.allSettled`):
 *    - Rama 1 (Paso A): Embeddings con `gemini-embedding-001` (768 dims) limitando el texto a los primeros 4,000 caracteres.
 *    - Rama 2 (Pasos B, C y D): Evaluación estructurada con `gemini-3.8-flash` (y fallback a `gemini-3.8-flash-lite` / `gemini-3-flash-preview`).
 */
export async function POST(req: NextRequest) {
  try {
    // ========================================================================
    // 1. BLINDAJE DE SEGURIDAD: VALIDAR SESIÓN AUTENTICADA AL INICIO
    // ========================================================================
    const supabaseAuth = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabaseAuth.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          error:
            'No autorizado (401). Debes iniciar sesión para evaluar una entrega.',
        },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = EvaluateRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Se requiere un submissionId válido (UUID).' },
        { status: 400 }
      );
    }

    const { submissionId, forceReevaluate } = parsed.data;
    const supabaseAdmin = createSupabaseAdminClient();

    // ========================================================================
    // 2. OBTENER ENTREGA, ASIGNACIÓN, CURSO, RÚBRICA Y EVALUACIÓN PREVIA
    // ========================================================================
    const { data: submission, error: subError } = await supabaseAdmin
      .from('submissions')
      .select(
        `
        id,
        assignment_id,
        student_id,
        status,
        attempt_number,
        allow_resubmission,
        content_text,
        file_attachments,
        telemetry,
        ai_evaluations!submission_id (
          id,
          created_at
        ),
        assignments (
          id,
          title,
          description,
          course_units (
            id,
            unit_number,
            courses (
              id,
              title,
              teacher_id
            )
          ),
          rubric_criteria (
            id,
            title,
            description,
            weight_percentage,
            cognitive_traceability_hint,
            position
          )
        )
      `
      )
      .eq('id', submissionId)
      .single();

    if (subError || !submission) {
      return NextResponse.json(
        {
          error:
            subError?.message || 'Entrega no encontrada en la base de datos.',
        },
        { status: 404 }
      );
    }

    const assignment = Array.isArray(submission.assignments)
      ? submission.assignments[0]
      : submission.assignments;

    const courseUnit = Array.isArray(assignment?.course_units)
      ? assignment.course_units[0]
      : assignment?.course_units;

    const course = Array.isArray(courseUnit?.courses)
      ? courseUnit.courses[0]
      : courseUnit?.courses;

    const courseTeacherId: string | undefined = course?.teacher_id;
    const isCourseTeacher = Boolean(
      courseTeacherId && user.id === courseTeacherId
    );
    const isSubmissionOwner = user.id === submission.student_id;

    if (!isCourseTeacher && !isSubmissionOwner) {
      return NextResponse.json(
        {
          error:
            'Acceso denegado: no eres el autor de esta entrega ni el docente titular de la materia.',
        },
        { status: 403 }
      );
    }

    // ========================================================================
    // 3. GUARDIA DE EJECUCIÓN ÚNICA (Permite Segunda Oportunidad autorizada)
    // ========================================================================
    const existingEvaluation = Array.isArray(submission.ai_evaluations)
      ? submission.ai_evaluations[0]
      : submission.ai_evaluations;

    const isSecondOpportunityFreshDelivery =
      Number(submission.attempt_number || 1) > 1 &&
      submission.status === 'entregado';

    const alreadyEvaluated =
      !isSecondOpportunityFreshDelivery &&
      !submission.allow_resubmission &&
      (Boolean(existingEvaluation?.id) ||
        submission.status === 'revision_docente' ||
        submission.status === 'publicado');

    if (alreadyEvaluated && !isCourseTeacher) {
      return NextResponse.json(
        {
          error:
            'GUARDIA_EJECUCION_UNICA: Esta entrega ya fue procesada por el motor de IA. Solo el docente titular puede solicitar una re-evaluación o habilitar una segunda oportunidad.',
          alreadyEvaluated: true,
        },
        { status: 409 }
      );
    }

    if (alreadyEvaluated && isCourseTeacher && !forceReevaluate) {
      // El docente titular puede re-evaluar desde su panel
    }

    await supabaseAdmin
      .from('submissions')
      .update({ status: 'evaluando_ia' })
      .eq('id', submissionId);

    // ========================================================================
    // 4. EXTRACTOR UNIFICADO DE ARCHIVOS ADJUNTOS (UTF-8 + PDF MULTIMODAL)
    // ========================================================================
    const attachments = (submission.file_attachments ||
      []) as SubmissionFileAttachment[];

    const {
      fullSubmissionContent,
      extractedAttachmentsOnlyText,
      multimodalPdfParts,
      extractedFilesSummary,
    } = await buildFullSubmissionContent({
      supabase: supabaseAdmin,
      editorText: submission.content_text,
      fileAttachments: attachments,
      storageBucket: 'submissions',
    });

    // Si el alumno subió un archivo (.docx / .pdf / .py) y dejó vacío el editor integrado,
    // sincronizar el texto extraído en submissions.content_text para que el docente pueda
    // visualizarlo directamente en el panel Human-in-the-Loop.
    if (
      (!submission.content_text || submission.content_text.trim().length < 15) &&
      extractedAttachmentsOnlyText.length > 0
    ) {
      await supabaseAdmin
        .from('submissions')
        .update({ content_text: extractedAttachmentsOnlyText })
        .eq('id', submission.id);
    }

    if (fullSubmissionContent.length < 20 && multimodalPdfParts.length === 0) {
      return NextResponse.json(
        {
          error:
            'El contenido combinado del editor y los archivos adjuntos es demasiado corto para ser evaluado.',
        },
        { status: 422 }
      );
    }

    const criteria = (assignment?.rubric_criteria || []).sort(
      (a: { position: number }, b: { position: number }) =>
        a.position - b.position
    );

    const telemetry = submission.telemetry || {
      active_editing_seconds: 0,
      keystroke_count: 0,
      paste_events_count: 0,
      massive_paste_alerts: [],
    };

    // ========================================================================
    // 5. EJECUCIÓN EN PARALELO CON Promise.allSettled:
    //    - Tarea A: Embeddings (primeros 4,000 caracteres) + Similitud en pgvector
    //    - Tarea B/C/D: Evaluación Estructurada por Rúbrica y Defensa Oral con Gemini
    // ========================================================================
    const runEmbeddingAndSimilarity = async () => {
      const { embedding: rawEmbedding } = await embed({
        model: google.textEmbeddingModel('gemini-embedding-001', {
          outputDimensionality: 768,
        }),
        // Limitado a los primeros 4,000 caracteres para reducir latencia sin perder señal semántica
        value: fullSubmissionContent.slice(0, 4000),
        maxRetries: 1,
        ...({
          providerOptions: {
            google: {
              outputDimensionality: 768,
            },
          },
        } as Record<string, unknown>),
      });

      const embedding = rawEmbedding.slice(0, 768);

      await supabaseAdmin
        .from('submissions')
        .update({ content_embedding: embedding })
        .eq('id', submissionId);

      const { data: peerMatches } = await supabaseAdmin.rpc(
        'match_peer_submissions',
        {
          p_assignment_id: submission.assignment_id,
          p_submission_id: submission.id,
          p_query_embedding: embedding,
          p_similarity_threshold: 0.45,
        }
      );

      const matchesCount = peerMatches?.length || 0;
      const topPeerMatch =
        peerMatches && peerMatches.length > 0 ? peerMatches[0] : null;
      const maxPct = topPeerMatch
        ? Number(topPeerMatch.similarity_percentage)
        : 0;

      if (peerMatches && peerMatches.length > 0) {
        const matchRows = peerMatches.flatMap(
          (m: {
            peer_submission_id: string;
            similarity_percentage: number;
          }) => {
            const pct = Number(m.similarity_percentage);
            const flagged = pct >= 80;
            return [
              {
                assignment_id: submission.assignment_id,
                submission_a_id: submission.id,
                submission_b_id: m.peer_submission_id,
                similarity_percentage: pct,
                flagged_for_collusion: flagged,
                detected_at: new Date().toISOString(),
              },
              {
                assignment_id: submission.assignment_id,
                submission_a_id: m.peer_submission_id,
                submission_b_id: submission.id,
                similarity_percentage: pct,
                flagged_for_collusion: flagged,
                detected_at: new Date().toISOString(),
              },
            ];
          }
        );

        await supabaseAdmin
          .from('submission_similarity_matches')
          .upsert(matchRows, { onConflict: 'submission_a_id,submission_b_id' });
      }

      return {
        maxSimilarityPct: maxPct,
        topMatch: topPeerMatch as {
          peer_submission_id: string;
          similarity_percentage: number;
        } | null,
        peerMatchesCount: matchesCount,
      };
    };

    const runStructuredEvaluation = async () => {
      return generateObjectWithFallback({
        schema: AutomatedEvaluationSchema,
        system: AUTOMATED_EVALUATION_SYSTEM_PROMPT,
        prompt: buildEvaluationUserPrompt({
          assignmentTitle: assignment.title,
          assignmentDescription: assignment.description,
          rubricCriteria: criteria,
          submissionText:
            fullSubmissionContent ||
            '[El alumno entregó documento(s) PDF adjunto(s) evaluados de forma multimodal]',
          telemetry,
          peerSimilaritySummary: {
            max_similarity_percentage: 0,
            matches_count: 0,
          },
        }),
        temperature: 0.15,
        pdfFiles: multimodalPdfParts,
      });
    };

    const [embeddingSettled, evaluationSettled] = await Promise.allSettled([
      runEmbeddingAndSimilarity(),
      runStructuredEvaluation(),
    ]);

    // Si la evaluación principal (Pasos B, C y D) falló en todos los modelos del fallback, propagar el error
    if (evaluationSettled.status === 'rejected') {
      throw evaluationSettled.reason;
    }

    const { object: aiEvaluation, modelUsed } = evaluationSettled.value;

    let maxSimilarityPct = 0;
    let topMatch: {
      peer_submission_id: string;
      similarity_percentage: number;
    } | null = null;
    let embeddingWarning: string | null = null;

    if (embeddingSettled.status === 'fulfilled') {
      maxSimilarityPct = embeddingSettled.value.maxSimilarityPct;
      topMatch = embeddingSettled.value.topMatch;
    } else {
      embeddingWarning =
        embeddingSettled.reason instanceof Error
          ? embeddingSettled.reason.message
          : 'Servicio de embeddings temporalmente ocupado.';
      console.warn(
        '[STEP_A_EMBEDDING_FALLBACK]: El servicio de embeddings estuvo saturado; evaluación completada en paralelo:',
        embeddingWarning
      );
    }

    // ========================================================================
    // 6. ACOPLAMIENTO DETERMINISTA DE TELEMETRÍA (MASIVO Y PEGADO FRACCIONADO)
    // ========================================================================
    const alertsPastedChars = Array.isArray(telemetry.massive_paste_alerts)
      ? telemetry.massive_paste_alerts.reduce(
          (acc: number, item: { char_count?: number }) =>
            acc + (Number(item?.char_count) || 0),
          0
        )
      : 0;

    const totalPastedChars = Math.max(
      Number(telemetry.total_pasted_chars || 0),
      alertsPastedChars
    );
    const typedRatio =
      typeof telemetry.typed_ratio === 'number' ? telemetry.typed_ratio : 100;

    const isSingleMassivePasteDelegation =
      Number(telemetry.active_editing_seconds || 0) < 45 &&
      Number(telemetry.paste_events_count || 0) >= 1 &&
      (totalPastedChars > 1000 || fullSubmissionContent.length > 1000);

    const isFractionalPasteEvasion =
      totalPastedChars >= 600 &&
      typedRatio < 35 &&
      Number(telemetry.paste_events_count || 0) >= 2;

    const isExternalDocumentWithoutEditorProcess =
      Number(telemetry.active_editing_seconds || 0) < 45 &&
      attachments.length >= 1 &&
      (submission.content_text || '').trim().length < 150;

    const isTelemetryFlaggedForOralDefense =
      isSingleMassivePasteDelegation ||
      isFractionalPasteEvasion ||
      isExternalDocumentWithoutEditorProcess;

    const requiresOralDefense =
      Boolean(aiEvaluation.step_b_integrity_audit.requires_oral_defense) ||
      isTelemetryFlaggedForOralDefense ||
      maxSimilarityPct >= 80 ||
      aiEvaluation.step_b_integrity_audit.risk_level === 'alto';

    const effectiveRiskLevel =
      (isTelemetryFlaggedForOralDefense || maxSimilarityPct >= 80) &&
      aiEvaluation.step_b_integrity_audit.risk_level === 'bajo'
        ? 'alto'
        : aiEvaluation.step_b_integrity_audit.risk_level;

    const { data: savedEval, error: saveError } = await supabaseAdmin
      .from('ai_evaluations')
      .upsert(
        {
          submission_id: submission.id,
          max_peer_similarity_pct: maxSimilarityPct,
          most_similar_submission_id: topMatch?.peer_submission_id || null,
          integrity_risk: effectiveRiskLevel,
          integrity_justification:
            aiEvaluation.step_b_integrity_audit.justification,
          stylistic_audit: {
            coherence_score:
              aiEvaluation.step_b_integrity_audit.stylistic_coherence_score,
            technical_depth:
              aiEvaluation.step_b_integrity_audit.technical_depth_assessment,
            telemetry_correlation:
              aiEvaluation.step_b_integrity_audit.telemetry_correlation,
            observed_signals:
              aiEvaluation.step_b_integrity_audit.observed_signals,
            requires_oral_defense: requiresOralDefense,
            telemetry_penalty_applied:
              Boolean(
                aiEvaluation.step_b_integrity_audit.telemetry_penalty_applied
              ) || isTelemetryFlaggedForOralDefense,
            total_pasted_chars: totalPastedChars,
            extracted_files: extractedFilesSummary,
            model_used: modelUsed,
            embedding_warning: embeddingWarning,
          },
          ai_suggested_score:
            aiEvaluation.step_c_rubric_evaluation.weighted_total_score,
          final_score:
            aiEvaluation.step_c_rubric_evaluation.weighted_total_score,
          criterion_evaluations:
            aiEvaluation.step_c_rubric_evaluation.criteria_breakdown.map(
              (c) => ({
                ...c,
                teacher_score: c.score_0_to_100,
                teacher_comment: c.detailed_feedback,
              })
            ),
          oral_defense_questions: aiEvaluation.step_d_oral_defense.map((q) => ({
            ...q,
            defended: false,
            defended_successfully: false,
          })),
          teacher_general_feedback:
            aiEvaluation.step_c_rubric_evaluation.general_pedagogical_summary,
          is_published_to_student: false,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'submission_id' }
      )
      .select()
      .single();

    if (saveError) {
      throw saveError;
    }

    await supabaseAdmin
      .from('submissions')
      .update({ status: 'revision_docente' })
      .eq('id', submission.id);

    return NextResponse.json({
      success: true,
      modelUsed,
      embeddingWarning,
      extracted_files: extractedFilesSummary,
      step_a_similarity: {
        max_peer_similarity_pct: maxSimilarityPct,
        most_similar_peer: topMatch,
        flagged_for_collusion: maxSimilarityPct >= 80,
      },
      evaluation: savedEval,
    });
  } catch (error) {
    console.error('[EVALUATE_SUBMISSION_PIPELINE_ERROR]:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `Error ejecutando el pipeline de evaluación IA: ${error.message}`
            : 'Error ejecutando el pipeline de evaluación asistida por IA.',
      },
      { status: 500 }
    );
  }
}
