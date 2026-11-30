import { generateObject, type CoreMessage } from 'ai';
import { google } from '@ai-sdk/google';
import { z } from 'zod';
import type { MultimodalPdfPart } from '@/lib/files/extractText';

/**
 * Cadena de modelos Gemini en orden de prioridad:
 * 1. gemini-3.8-flash (Principal)
 * 2. gemini-3.8-flash-lite (Primer respaldo rápido ante 503 / high demand)
 * 3. gemini-3.5-flash (Segundo respaldo)
 * 4. gemini-2.5-flash (Respaldo final de alta disponibilidad)
 */
export const GEMINI_FALLBACK_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.8-flash-lite',
  'gemini-3.5-flash',
  'gemini-2.5-flash',
] as const;

export function isRetryableModelError(error: unknown): boolean {
  if (!error) return false;
  const message =
    error instanceof Error
      ? `${error.name} ${error.message} ${JSON.stringify(error)}`
      : String(error);

  const normalized = message.toLowerCase();
  return (
    normalized.includes('503') ||
    normalized.includes('429') ||
    normalized.includes('404') ||
    normalized.includes('high demand') ||
    normalized.includes('overloaded') ||
    normalized.includes('unavailable') ||
    normalized.includes('resource_exhausted') ||
    normalized.includes('quota') ||
    normalized.includes('rate limit') ||
    normalized.includes('not found') ||
    normalized.includes('temporarily')
  );
}

/**
 * Ejecuta generateObject intentando primero con `gemini-3.8-flash` (maxRetries: 1)
 * y haciendo fallback automático a `gemini-3.8-flash-lite` y `gemini-3.5-flash`
 * si Google reporta saturación temporal (503 / 429 / high demand).
 * Soporta además archivos PDF multimodales (`Uint8Array` con `application/pdf`).
 */
export async function generateObjectWithFallback<T extends z.ZodTypeAny>(params: {
  schema: T;
  system: string;
  prompt: string;
  temperature?: number;
  pdfFiles?: MultimodalPdfPart[];
}): Promise<{
  object: z.infer<T>;
  modelUsed: string;
}> {
  let lastError: unknown = null;
  const hasPdfFiles = Array.isArray(params.pdfFiles) && params.pdfFiles.length > 0;

  const multimodalMessages: CoreMessage[] | undefined = hasPdfFiles
    ? [
        {
          role: 'user',
          content: [
            { type: 'text', text: params.prompt },
            ...(params.pdfFiles || []).map((pdf) => ({
              type: 'file' as const,
              data: pdf.data,
              mimeType: pdf.mediaType,
            })),
          ],
        },
      ]
    : undefined;

  for (let i = 0; i < GEMINI_FALLBACK_MODELS.length; i++) {
    const modelId = GEMINI_FALLBACK_MODELS[i];
    try {
      const result = multimodalMessages
        ? await generateObject({
            model: google(modelId),
            schema: params.schema,
            system: params.system,
            messages: multimodalMessages,
            temperature: params.temperature ?? 0.2,
            maxRetries: 1,
          })
        : await generateObject({
            model: google(modelId),
            schema: params.schema,
            system: params.system,
            prompt: params.prompt,
            temperature: params.temperature ?? 0.2,
            maxRetries: 1,
          });

      if (i > 0) {
        console.info(
          `[AI_FALLBACK_SUCCESS]: Respuesta completada usando modelo de respaldo "${modelId}".`
        );
      }

      return {
        object: result.object as z.infer<T>,
        modelUsed: modelId,
      };
    } catch (err) {
      lastError = err;
      const shouldFallback =
        i < GEMINI_FALLBACK_MODELS.length - 1 && isRetryableModelError(err);

      console.warn(
        `[AI_FALLBACK_WARN]: Falló "${modelId}" (${
          err instanceof Error ? err.message : String(err)
        }). ${
          shouldFallback
            ? `Reintentando con "${GEMINI_FALLBACK_MODELS[i + 1]}"...`
            : 'No quedan más modelos de respaldo.'
        }`
      );

      if (!shouldFallback) {
        throw err;
      }
    }
  }

  throw lastError || new Error('Todos los modelos de Gemini fallaron.');
}
