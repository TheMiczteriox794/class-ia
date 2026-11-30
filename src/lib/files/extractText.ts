import { SupabaseClient } from '@supabase/supabase-js';
import zlib from 'node:zlib';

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
 * Extractor nativo de respaldo para archivos .docx (ZIP con word/document.xml)
 * usando zlib de Node.js, por si mammoth falla o recibe un .docx con estructura no estándar.
 */
function extractDocxXmlFallback(zipBuffer: Buffer): string {
  try {
    let offset = 0;
    while (offset + 30 <= zipBuffer.length) {
      // Firma Local File Header ZIP: 0x04034b50
      if (zipBuffer.readUInt32LE(offset) !== 0x04034b50) {
        offset += 1;
        continue;
      }

      const compressionMethod = zipBuffer.readUInt16LE(offset + 8);
      const compressedSize = zipBuffer.readUInt32LE(offset + 18);
      const fileNameLength = zipBuffer.readUInt16LE(offset + 26);
      const extraFieldLength = zipBuffer.readUInt16LE(offset + 28);

      const nameStart = offset + 30;
      const entryName = zipBuffer
        .subarray(nameStart, nameStart + fileNameLength)
        .toString('utf-8');
      const dataStart = nameStart + fileNameLength + extraFieldLength;
      const dataEnd = dataStart + compressedSize;

      if (entryName === 'word/document.xml' && dataEnd <= zipBuffer.length) {
        const compressedData = zipBuffer.subarray(dataStart, dataEnd);
        const xmlBuffer =
          compressionMethod === 8
            ? zlib.inflateRawSync(compressedData)
            : compressedData;
        const xmlString = xmlBuffer.toString('utf-8');

        return xmlString
          .replace(/<\/w:p>/g, '\n')
          .replace(/<w:tab\/>/g, '\t')
          .replace(/<w:br[^/>]*\/>/g, '\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, "'")
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      }

      offset = dataEnd > offset ? dataEnd : offset + 30;
    }
  } catch (err) {
    console.warn('[DOCX_XML_FALLBACK_WARN]:', err);
  }
  return '';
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

  // 2. Documentos Word .docx (mammoth primario + extractor nativo ZIP/XML word/document.xml de respaldo)
  if (
    ext === 'docx' ||
    mimeType ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    try {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer });
      const text = (result.value || '').trim();
      if (text.length > 0) {
        return text;
      }
    } catch (mammothErr) {
      console.warn(
        `[MAMMOTH_WARN] Usando extractor XML nativo para ${filename}:`,
        mammothErr
      );
    }

    const fallbackXmlText = extractDocxXmlFallback(buffer);
    if (fallbackXmlText.length > 0) {
      return fallbackXmlText;
    }
    return `[Documento Word adjunto: ${filename}]`;
  }

  // 3. Documentos PDF (extracción de texto + adjunto multimodal directo a Gemini)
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

  return `[Archivo adjunto ${filename} (${mimeType}): formato binario no textual]`;
}

/**
 * Descarga todos los archivos de file_attachments desde Supabase Storage (bucket 'submissions'),
 * extrae su contenido textual UTF-8 para .docx / código / texto / .pdf, y si es un PDF también devuelve
 * su Uint8Array en `multimodalPdfParts` para enviarlo directamente a Gemini 3.8 Flash.
 */
export async function buildFullSubmissionContent(params: {
  supabase: SupabaseClient;
  editorText: string | null | undefined;
  fileAttachments: SubmissionFileAttachment[] | null | undefined;
  storageBucket?: string;
}): Promise<{
  fullSubmissionContent: string;
  extractedAttachmentsOnlyText: string;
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
  const attachmentTextSections: string[] = [];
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

        const formattedBlock = `--- [CONTENIDO EXTRAÍDO DEL ARCHIVO ADJUNTO: ${attachment.name}] ---\n${extractedText}`;
        sections.push(formattedBlock);
        attachmentTextSections.push(formattedBlock);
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
    extractedAttachmentsOnlyText: attachmentTextSections.join('\n\n').trim(),
    multimodalPdfParts,
    extractedFilesSummary,
  };
}
