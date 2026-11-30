import { SupabaseClient } from '@supabase/supabase-js';

export interface SubmissionFileAttachment {
  name: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
}

export interface MultimodalPdfPart {
  filename: string;
  data: Uint8Array;
  mediaType: 'application/pdf';
}

const CODE_AND_TEXT_EXTENSIONS = new Set([
  'py',
  'java',
  'cpp',
  'c',
  'h',
  'hpp',
  'js',
  'jsx',
  'ts',
  'tsx',
  'txt',
  'md',
  'json',
  'csv',
  'sql',
  'html',
  'css',
]);

function getExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

/**
 * Extrae el texto plano de un archivo Buffer según su extensión (.pdf, .docx o código/texto UTF-8)
 */
async function extractBufferText(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<string> {
  const ext = getExtension(filename);

  // 1. Código fuente y archivos de texto plano/CSV (lectura directa UTF-8)
  if (
    CODE_AND_TEXT_EXTENSIONS.has(ext) ||
    mimeType.startsWith('text/') ||
    mimeType === 'application/json' ||
    mimeType === 'text/csv'
  ) {
    return buffer.toString('utf-8');
  }

  // 2. Documentos PDF (extracción de texto de respaldo para embeddings pgvector)
  if (ext === 'pdf' || mimeType === 'application/pdf') {
    try {
      const pdfParseModule = (await import('pdf-parse')) as unknown as {
        default?: (buf: Buffer) => Promise<{ text: string }>;
      } & ((buf: Buffer) => Promise<{ text: string }>);
      const pdfParse =
        typeof pdfParseModule.default === 'function'
          ? pdfParseModule.default
          : pdfParseModule;
      const pdfData = await pdfParse(buffer);
      return (pdfData.text || '').trim();
    } catch {
      return `[Documento PDF adjunto: ${filename} — enviado como adjunto multimodal directo a Gemini]`;
    }
  }

  // 3. Documentos Word .docx (usando mammoth compatible con Node.js)
  if (
    ext === 'docx' ||
    mimeType ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ buffer });
    return (result.value || '').trim();
  }

  return `[Archivo adjunto ${filename} (${mimeType}): formato binario no textual]`;
}

/**
 * Descarga todos los archivos de file_attachments desde Supabase Storage (bucket 'submissions'),
 * extrae su contenido textual UTF-8 para código/texto/DOCX, y si es un PDF también devuelve
 * su Uint8Array en `multimodalPdfParts` para enviarlo directamente a Gemini 3.8 Flash.
 */
export async function buildFullSubmissionContent(params: {
  supabase: SupabaseClient;
  editorText: string | null | undefined;
  fileAttachments: SubmissionFileAttachment[] | null | undefined;
  storageBucket?: string;
}): Promise<{
  fullSubmissionContent: string;
  multimodalPdfParts: MultimodalPdfPart[];
  extractedFilesSummary: Array<{
    name: string;
    extractedChars: number;
    multimodalPdf?: boolean;
    status: 'ok' | 'error';
  }>;
}> {
  const {
    supabase,
    editorText,
    fileAttachments = [],
    storageBucket = 'submissions',
  } = params;

  const sections: string[] = [];
  const multimodalPdfParts: MultimodalPdfPart[] = [];
  const extractedFilesSummary: Array<{
    name: string;
    extractedChars: number;
    multimodalPdf?: boolean;
    status: 'ok' | 'error';
  }> = [];

  const cleanEditorText = (editorText || '').trim();
  if (cleanEditorText.length > 0) {
    sections.push(
      `=== [REDACCIÓN EN EDITOR INTEGRADO DEL ALUMNO] ===\n${cleanEditorText}`
    );
  }

  if (Array.isArray(fileAttachments) && fileAttachments.length > 0) {
    for (const attachment of fileAttachments) {
      try {
        const { data: fileBlob, error: downloadError } = await supabase.storage
          .from(storageBucket)
          .download(attachment.storage_path);

        if (downloadError || !fileBlob) {
          extractedFilesSummary.push({
            name: attachment.name,
            extractedChars: 0,
            status: 'error',
          });
          sections.push(
            `--- [ARCHIVO: ${attachment.name} - No se pudo descargar desde Storage] ---`
          );
          continue;
        }

        const arrayBuffer = await fileBlob.arrayBuffer();
        const uint8Array = new Uint8Array(arrayBuffer);
        const buffer = Buffer.from(arrayBuffer);
        const ext = getExtension(attachment.name);
        const isPdf =
          ext === 'pdf' ||
          (attachment.mime_type || '').toLowerCase() === 'application/pdf';

        if (isPdf) {
          multimodalPdfParts.push({
            filename: attachment.name,
            data: uint8Array,
            mediaType: 'application/pdf',
          });
        }

        const extractedText = await extractBufferText(
          buffer,
          attachment.name,
          attachment.mime_type || ''
        );

        extractedFilesSummary.push({
          name: attachment.name,
          extractedChars: extractedText.length,
          multimodalPdf: isPdf,
          status: 'ok',
        });

        sections.push(
          `--- [ARCHIVO ADJUNTO: ${attachment.name}] ---\n${extractedText}`
        );
      } catch (err) {
        console.error(`[EXTRACT_TEXT_ERROR] Archivo ${attachment.name}:`, err);
        extractedFilesSummary.push({
          name: attachment.name,
          extractedChars: 0,
          status: 'error',
        });
      }
    }
  }

  return {
    fullSubmissionContent: sections.join('\n\n').trim(),
    multimodalPdfParts,
    extractedFilesSummary,
  };
}
