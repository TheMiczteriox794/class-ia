'use client';

import React, { useState } from 'react';
import { Copy, Check, Code2 } from 'lucide-react';

interface AcademicMarkdownViewerProps {
  content: string;
}

interface ParsedBlock {
  type:
    | 'heading'
    | 'code'
    | 'table'
    | 'ul'
    | 'ol'
    | 'blockquote'
    | 'hr'
    | 'paragraph';
  level?: number;
  language?: string;
  text?: string;
  items?: string[];
  headers?: string[];
  rows?: string[][];
}

/**
 * Renderiza formato inline de Markdown (**negrita**, *cursiva*, `código`, [enlace](url))
 * de forma segura como nodos React sin usar dangerouslySetInnerHTML.
 */
function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex =
    /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\((https?:\/\/[^\s)]+)\))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    keyCounter += 1;

    if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={`inline-code-${keyCounter}`}
          className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-800 ring-1 ring-indigo-200/60"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong
          key={`inline-bold-${keyCounter}`}
          className="font-bold text-slate-900"
        >
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={`inline-em-${keyCounter}`} className="italic text-slate-800">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(token);
      if (linkMatch) {
        tokens.push(
          <a
            key={`inline-link-${keyCounter}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-indigo-600 underline hover:text-indigo-800"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        tokens.push(token);
      }
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

/**
 * Normaliza saltos de línea y asegura que los delimitadores de código ```lenguaje
 * tengan su propio salto de línea para que nunca se colapsen en una sola línea.
 */
function normalizeMarkdownInput(raw: string): string {
  let normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Si el texto contiene secuencias literales "\n" escapadas y muy pocos saltos reales, restaurarlas
  if (!normalized.includes('\n') && normalized.includes('\\n')) {
    normalized = normalized.replace(/\\n/g, '\n');
  }

  // Asegurar que cualquier apertura ```python o cierre ``` en medio de una línea salte de línea correctamente
  normalized = normalized.replace(
    /([^\n])(```[a-zA-Z0-9_-]*)/g,
    '$1\n$2'
  );
  normalized = normalized.replace(
    /(```[a-zA-Z0-9_-]+)[ \t]+([^\n`]+)/g,
    '$1\n$2'
  );

  return normalized;
}

/**
 * Parser estructurado de Markdown GFM (Encabezados #, Bloques ```python, Tablas |a|b|, Listas y Citas)
 * preservando estrictamente la indentación de espacios/tabs en bloques de código y saltos de línea en párrafos.
 */
function parseMarkdownBlocks(markdown: string): ParsedBlock[] {
  const normalized = normalizeMarkdownInput(markdown);
  const lines = normalized.split('\n');
  const blocks: ParsedBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // 1. Bloques de código cercados (```python ... ```)
    if (trimmed.startsWith('```')) {
      const fenceHeader = trimmed.slice(3).trim();
      const firstSpaceIdx = fenceHeader.search(/\s/);
      let language = 'code';
      const codeLines: string[] = [];

      if (firstSpaceIdx === -1) {
        language = fenceHeader || 'code';
      } else {
        language = fenceHeader.slice(0, firstSpaceIdx) || 'code';
        // Si había código en la misma línea después del identificador del lenguaje, conservarlo
        const remainder = fenceHeader.slice(firstSpaceIdx + 1);
        if (remainder.trim()) {
          codeLines.push(remainder);
        }
      }

      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        // IMPORTANTE: Empujar lines[i] intacto sin .trim() para preservar la indentación Python/C++/JS
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // Saltar cierre ```

      blocks.push({
        type: 'code',
        language,
        text: codeLines.join('\n'),
      });
      continue;
    }

    // 2. Línea divisoria horizontal (--- o ***)
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // 3. Encabezados (#, ##, ###, ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2],
      });
      i += 1;
      continue;
    }

    // 4. Tablas Markdown GFM (| Col 1 | Col 2 |)
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      const parseRow = (rawRow: string) =>
        rawRow
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headers = parseRow(lines[i]);
      const rows: string[][] = [];
      i += 2;

      while (
        i < lines.length &&
        lines[i].trim().includes('|') &&
        lines[i].trim().length > 0
      ) {
        rows.push(parseRow(lines[i]));
        i += 1;
      }

      blocks.push({
        type: 'table',
        headers,
        rows,
      });
      continue;
    }

    // 5. Listas con viñetas (- o *)
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // 6. Listas numeradas (1. , 2. )
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // 7. Citas académicas (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({
        type: 'blockquote',
        text: quoteLines.join('\n'),
      });
      continue;
    }

    // 8. Párrafo normal (preserva saltos de línea simples \n e indentación)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim().length > 0 &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('>')
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push({
      type: 'paragraph',
      text: paraLines.join('\n'),
    });
  }

  return blocks;
}

export function AcademicMarkdownViewer({
  content,
}: AcademicMarkdownViewerProps) {
  const [copiedBlockIdx, setCopiedBlockIdx] = useState<number | null>(null);

  if (!content || !content.trim()) {
    return (
      <p className="text-xs italic text-slate-400">
        (Sin texto redactado en el editor integrado; revisar archivos adjuntos)
      </p>
    );
  }

  const blocks = parseMarkdownBlocks(content);

  const handleCopyCode = async (code: string, idx: number) => {
    await navigator.clipboard.writeText(code);
    setCopiedBlockIdx(idx);
    setTimeout(() => setCopiedBlockIdx(null), 2000);
  };

  return (
    <div className="space-y-4 text-xs leading-relaxed text-slate-800 sm:text-sm">
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'heading': {
            if (block.level === 1) {
              return (
                <h1
                  key={idx}
                  className="border-b border-slate-200 pb-1.5 text-base font-extrabold text-slate-900 sm:text-lg"
                >
                  {renderInlineMarkdown(block.text || '')}
                </h1>
              );
            }
            if (block.level === 2) {
              return (
                <h2
                  key={idx}
                  className="pt-1 text-sm font-bold text-indigo-950 sm:text-base"
                >
                  {renderInlineMarkdown(block.text || '')}
                </h2>
              );
            }
            return (
              <h3
                key={idx}
                className="text-xs font-bold uppercase tracking-wider text-slate-700 sm:text-sm"
              >
                {renderInlineMarkdown(block.text || '')}
              </h3>
            );
          }

          case 'code': {
            return (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3.5 py-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-mono font-bold uppercase text-indigo-300">
                    <Code2 className="h-3.5 w-3.5" />
                    {block.language || 'código'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(block.text || '', idx)}
                    className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:bg-slate-700 hover:text-white print:hidden"
                  >
                    {copiedBlockIdx === idx ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copiar
                      </>
                    )}
                  </button>
                </div>
                <pre className="whitespace-pre overflow-x-auto p-4 font-mono text-xs leading-relaxed text-emerald-300">
                  <code className="block whitespace-pre font-mono">
                    {block.text || ''}
                  </code>
                </pre>
              </div>
            );
          }

          case 'table':
            return (
              <div
                key={idx}
                className="overflow-x-auto rounded-xl border border-slate-200"
              >
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100 text-[11px] font-bold uppercase text-slate-700">
                      {block.headers?.map((h, hIdx) => (
                        <th key={hIdx} className="px-3 py-2">
                          {renderInlineMarkdown(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {block.rows?.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-2 text-slate-700">
                            {renderInlineMarkdown(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'ul':
            return (
              <ul
                key={idx}
                className="list-inside list-disc space-y-1 pl-2 text-slate-700"
              >
                {block.items?.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInlineMarkdown(item)}</li>
                ))}
              </ul>
            );

          case 'ol':
            return (
              <ol
                key={idx}
                className="list-inside list-decimal space-y-1 pl-2 text-slate-700"
              >
                {block.items?.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInlineMarkdown(item)}</li>
                ))}
              </ol>
            );

          case 'blockquote':
            return (
              <blockquote
                key={idx}
                className="whitespace-pre-line rounded-r-xl border-l-4 border-indigo-500 bg-indigo-50/50 px-4 py-2.5 italic text-slate-700"
              >
                {renderInlineMarkdown(block.text || '')}
              </blockquote>
            );

          case 'hr':
            return <hr key={idx} className="border-slate-200" />;

          default: {
            const paraLines = (block.text || '').split('\n');
            return (
              <div
                key={idx}
                className="whitespace-pre-line break-words text-slate-700"
              >
                {paraLines.map((lineStr, lIdx) => (
                  <React.Fragment key={lIdx}>
                    {renderInlineMarkdown(lineStr)}
                    {lIdx < paraLines.length - 1 && <br />}
                  </React.Fragment>
                ))}
              </div>
            );
          }
        }
      })}
    </div>
  );
}
