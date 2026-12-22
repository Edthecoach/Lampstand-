import { jsPDF } from 'jspdf';
import { getScriptureRepository } from '../../core/scripture';
import {
  formatVerseRef,
  type Highlight,
  type HighlightColor,
  type Note,
  type TranslationId,
  type Verse,
} from '../../core/types/models';
import { parseRichBlocks, type InlineToken } from './richText';

export interface ExportOptions {
  title: string;
  translationId: TranslationId;
  includeScripture: boolean;
  subtitle?: string;
}

const COLOR_LABELS: Record<HighlightColor, string> = {
  amber: 'Gold',
  sage: 'Sage',
  sky: 'Sky',
  rose: 'Rose',
  lavender: 'Violet',
};

const COLOR_RGB: Record<HighlightColor, [number, number, number]> = {
  amber: [217, 155, 38],
  sage: [79, 140, 100],
  sky: [61, 126, 176],
  rose: [189, 93, 109],
  lavender: [124, 98, 181],
};

function flattenInlineTokens(tokens: InlineToken[]): string {
  return tokens
    .map((t) => {
      if (t.type === 'text' || t.type === 'code') return t.text;
      return flattenInlineTokens(t.children);
    })
    .join('');
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function slugDate(): string {
  return new Date().toISOString().slice(0, 10);
}

async function resolvePassageText(
  translationId: TranslationId,
  noteOrHighlight: { verseRef: Note['verseRef'] }
): Promise<{ refLabel: string; verses: Verse[] }> {
  const repo = getScriptureRepository();
  const book = repo.getBook(noteOrHighlight.verseRef.bookId);
  const refLabel = formatVerseRef(noteOrHighlight.verseRef, book?.name);
  const verses = await repo.getVerseRange(
    { ...noteOrHighlight.verseRef, translationId },
    translationId
  );
  return { refLabel, verses };
}

export async function buildNotesMarkdown(notes: Note[], options: ExportOptions): Promise<string> {
  const repo = getScriptureRepository();
  const tr = repo.getTranslation(options.translationId);
  const lines: string[] = [];

  lines.push(`# ${options.title}`);
  lines.push('');
  lines.push(
    `Exported from Lampstand on ${formatDate(new Date().toISOString())} · Translation: ${
      tr ? `${tr.name} (${tr.abbreviation}, ${tr.license})` : options.translationId
    }`
  );
  if (options.subtitle) {
    lines.push(options.subtitle);
  }
  lines.push('');
  lines.push('---');
  lines.push('');

  for (const note of notes) {
    const { refLabel, verses } = await resolvePassageText(options.translationId, note);
    const heading = note.title ? `${note.title} — ${refLabel}` : refLabel;
    lines.push(`## ${heading}`);
    lines.push('');

    const metaParts = [`**Passage:** ${refLabel} (${options.translationId})`];
    if (note.tags.length > 0) {
      metaParts.push(`**Tags:** ${note.tags.map((t) => `#${t}`).join(', ')}`);
    }
    metaParts.push(`**Updated:** ${formatDate(note.updatedAt)}`);
    lines.push(metaParts.join(' · '));
    lines.push('');

    if (options.includeScripture && verses.length > 0) {
      const passageQuote = verses.map((v) => `**${v.verse}** ${v.text}`).join(' ');
      lines.push(`> ${passageQuote}`);
      lines.push('');
    }

    lines.push(note.body.trim());
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  if (tr?.attribution) {
    lines.push(`*${tr.attribution}*`);
    lines.push('');
  }

  return lines.join('\n');
}

export async function buildHighlightsMarkdown(
  highlights: Highlight[],
  options: ExportOptions
): Promise<string> {
  const repo = getScriptureRepository();
  const tr = repo.getTranslation(options.translationId);
  const lines: string[] = [];

  lines.push(`# ${options.title}`);
  lines.push('');
  lines.push(
    `Exported from Lampstand on ${formatDate(new Date().toISOString())} · Translation: ${
      tr ? `${tr.name} (${tr.abbreviation}, ${tr.license})` : options.translationId
    }`
  );
  lines.push('');
  lines.push('---');
  lines.push('');

  for (const hl of highlights) {
    const { refLabel, verses } = await resolvePassageText(options.translationId, hl);
    lines.push(`### ${refLabel} (${COLOR_LABELS[hl.color]})`);
    lines.push('');
    if (verses.length > 0) {
      const passageQuote = verses.map((v) => `**${v.verse}** ${v.text}`).join(' ');
      lines.push(`> ${passageQuote}`);
      lines.push('');
    }
    if (hl.label) {
      lines.push(`*Label:* ${hl.label}`);
      lines.push('');
    }
  }

  if (tr?.attribution) {
    lines.push('---');
    lines.push('');
    lines.push(`*${tr.attribution}*`);
    lines.push('');
  }

  return lines.join('\n');
}

export function downloadMarkdownFile(markdown: string, filenameBase = 'lampstand-notes'): void {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${filenameBase}-${slugDate()}.md`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportNotesToPdf(
  notes: Note[],
  options: ExportOptions,
  filenameBase = 'lampstand-notes'
): Promise<void> {
  const repo = getScriptureRepository();
  const tr = repo.getTranslation(options.translationId);

  const doc = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 56;
  const marginTop = 58;
  const marginBottom = 56;
  const contentWidth = pageWidth - marginX * 2;
  let y = marginTop;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  // Document Header
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(26, 25, 23);
  doc.text(options.title, marginX, y);
  y += 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(110, 105, 98);
  const metaHeader = `Exported ${formatDate(new Date().toISOString())} · ${
    tr ? `${tr.name} (${tr.abbreviation})` : options.translationId
  }${options.subtitle ? ` · ${options.subtitle}` : ''}`;
  const headerLines = doc.splitTextToSize(metaHeader, contentWidth);
  doc.text(headerLines, marginX, y);
  y += headerLines.length * 13 + 8;

  doc.setDrawColor(218, 212, 200);
  doc.setLineWidth(0.75);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 22;

  for (let nIdx = 0; nIdx < notes.length; nIdx += 1) {
    const note = notes[nIdx];
    const { refLabel, verses } = await resolvePassageText(options.translationId, note);

    ensureSpace(88);

    // Reference + Date + Tags
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(29, 77, 60);
    const metaLine = [
      `${refLabel} (${options.translationId})`,
      formatDate(note.updatedAt),
      ...(note.tags.length > 0 ? [note.tags.map((t) => `#${t}`).join('  ')] : []),
    ].join('  ·  ');
    const metaWrapped = doc.splitTextToSize(metaLine, contentWidth);
    doc.text(metaWrapped, marginX, y);
    y += metaWrapped.length * 13 + 3;

    // Optional Title
    if (note.title) {
      doc.setFont('times', 'bold');
      doc.setFontSize(14.5);
      doc.setTextColor(26, 25, 23);
      const titleLines = doc.splitTextToSize(note.title, contentWidth);
      ensureSpace(titleLines.length * 19 + 8);
      doc.text(titleLines, marginX, y);
      y += titleLines.length * 19 + 4;
    }

    // Verbatim Scripture Excerpt
    if (options.includeScripture && verses.length > 0) {
      const passageText = verses.map((v) => `${v.verse} ${v.text}`).join(' ');
      doc.setFont('times', 'italic');
      doc.setFontSize(10.5);
      const quoteLines = doc.splitTextToSize(passageText, contentWidth - 24);
      const boxHeight = quoteLines.length * 14.5 + 16;
      ensureSpace(boxHeight + 8);

      doc.setFillColor(246, 244, 239);
      doc.setDrawColor(225, 220, 210);
      doc.roundedRect(marginX, y - 4, contentWidth, boxHeight, 5, 5, 'FD');

      doc.setTextColor(58, 53, 47);
      doc.text(quoteLines, marginX + 12, y + 10);
      y += boxHeight + 10;
    }

    // Rich-text body blocks
    const blocks = parseRichBlocks(note.body);
    for (const block of blocks) {
      if (block.type === 'heading') {
        const text = flattenInlineTokens(block.tokens);
        doc.setFont('times', 'bold');
        doc.setFontSize(block.level === 1 ? 13 : 11.5);
        doc.setTextColor(26, 25, 23);
        const lines = doc.splitTextToSize(text, contentWidth);
        ensureSpace(lines.length * 16 + 8);
        doc.text(lines, marginX, y);
        y += lines.length * 16 + 4;
      } else if (block.type === 'paragraph') {
        const text = flattenInlineTokens(block.tokens);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(45, 42, 38);
        const lines = doc.splitTextToSize(text, contentWidth);
        ensureSpace(lines.length * 15 + 8);
        doc.text(lines, marginX, y);
        y += lines.length * 15 + 6;
      } else if (block.type === 'blockquote') {
        const text = block.lines.map(flattenInlineTokens).join(' ');
        doc.setFont('times', 'italic');
        doc.setFontSize(10.5);
        doc.setTextColor(72, 67, 60);
        const lines = doc.splitTextToSize(`“${text}”`, contentWidth - 20);
        ensureSpace(lines.length * 15 + 8);
        doc.text(lines, marginX + 12, y);
        y += lines.length * 15 + 6;
      } else if (block.type === 'ul' || block.type === 'ol') {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(45, 42, 38);
        block.items.forEach((itemTokens, idx) => {
          const bullet = block.type === 'ul' ? '•' : `${idx + 1}.`;
          const text = flattenInlineTokens(itemTokens);
          const lines = doc.splitTextToSize(text, contentWidth - 22);
          ensureSpace(lines.length * 15 + 4);
          doc.text(bullet, marginX + 6, y);
          doc.text(lines, marginX + 20, y);
          y += lines.length * 15 + 3;
        });
        y += 4;
      } else if (block.type === 'hr') {
        ensureSpace(14);
        doc.setDrawColor(230, 225, 215);
        doc.line(marginX, y, pageWidth - marginX, y);
        y += 12;
      }
    }

    if (nIdx < notes.length - 1) {
      y += 6;
      ensureSpace(18);
      doc.setDrawColor(230, 226, 218);
      doc.setLineWidth(0.5);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 18;
    }
  }

  // Translation attribution at end
  if (tr?.attribution) {
    ensureSpace(32);
    y += 8;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(125, 119, 110);
    const attrLines = doc.splitTextToSize(tr.attribution, contentWidth);
    doc.text(attrLines, marginX, y);
  }

  // Page footers
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(135, 130, 122);
    doc.text('Lampstand · Private Study Export', marginX, pageHeight - 28);
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - marginX, pageHeight - 28, {
      align: 'right',
    });
  }

  doc.save(`${filenameBase}-${slugDate()}.pdf`);
}

export async function exportHighlightsToPdf(
  highlights: Highlight[],
  options: ExportOptions,
  filenameBase = 'lampstand-highlights'
): Promise<void> {
  const repo = getScriptureRepository();
  const tr = repo.getTranslation(options.translationId);

  const doc = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 56;
  const marginTop = 58;
  const marginBottom = 56;
  const contentWidth = pageWidth - marginX * 2;
  let y = marginTop;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(26, 25, 23);
  doc.text(options.title, marginX, y);
  y += 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(110, 105, 98);
  doc.text(
    `Exported ${formatDate(new Date().toISOString())} · ${
      tr ? `${tr.name} (${tr.abbreviation})` : options.translationId
    }`,
    marginX,
    y
  );
  y += 18;

  doc.setDrawColor(218, 212, 200);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 20;

  for (const hl of highlights) {
    const { refLabel, verses } = await resolvePassageText(options.translationId, hl);
    const [r, g, b] = COLOR_RGB[hl.color];
    const passageText = verses.map((v) => `${v.verse} ${v.text}`).join(' ');
    doc.setFont('times', 'normal');
    doc.setFontSize(11);
    const lines = doc.splitTextToSize(passageText || '(Verse unavailable in active translation)', contentWidth - 16);
    ensureSpace(lines.length * 15 + 38);

    doc.setFillColor(r, g, b);
    doc.circle(marginX + 4, y - 3, 3.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(26, 25, 23);
    doc.text(`${refLabel} · ${COLOR_LABELS[hl.color]}`, marginX + 14, y);
    y += 15;

    doc.setFont('times', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(55, 50, 44);
    doc.text(lines, marginX + 14, y);
    y += lines.length * 15 + 14;
  }

  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(135, 130, 122);
    doc.text('Lampstand · Private Highlights Export', marginX, pageHeight - 28);
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - marginX, pageHeight - 28, {
      align: 'right',
    });
  }

  doc.save(`${filenameBase}-${slugDate()}.pdf`);
}
