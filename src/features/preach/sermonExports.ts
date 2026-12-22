import { jsPDF } from 'jspdf';
import PptxGenJS from 'pptxgenjs';
import { getScriptureRepository } from '../../core/scripture';
import {
  formatVerseRef,
  type Sermon,
  type TranslationId,
  type Verse,
  type VerseRef,
} from '../../core/types/models';
import { makePassageCacheKey, readOfflineVerseSnapshot } from './pulpitSessionStorage';
import { SERMON_BLOCK_TYPE_LABELS } from './sermonTemplates';

export type SlideThemeId = 'sanctuary-dark' | 'warm-ivory' | 'sepia-parchment';
export type BulletinLayoutId = 'standard' | 'half-sheet';

export interface SlidePreviewItem {
  number: number;
  kicker: string;
  title: string;
  body: string;
  footer?: string;
}

interface ResolvedPassage {
  refLabel: string;
  verses: Verse[];
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 52) || 'lampstand-sermon'
  );
}

function formatReadableDate(isoDate?: string): string {
  if (!isoDate) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dt.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Resolves Scripture verbatim from ScriptureRepository, falling back to the sermon's
 * offline verse cache if needed. Never generates Scripture text.
 */
async function resolveSermonPassage(
  sermonId: string,
  translationId: TranslationId,
  ref: VerseRef
): Promise<ResolvedPassage> {
  const repo = getScriptureRepository();
  const book = repo.getBook(ref.bookId);
  const refLabel = formatVerseRef(ref, book?.name);
  try {
    const verses = await repo.getVerseRange({ ...ref, translationId }, translationId);
    if (verses.length > 0) {
      return { refLabel, verses };
    }
  } catch {
    // fall through to offline snapshot
  }
  const cached = readOfflineVerseSnapshot(sermonId);
  const entry = cached?.passages[makePassageCacheKey(ref)];
  if (entry) {
    return { refLabel: entry.refLabel, verses: entry.verses };
  }
  return { refLabel, verses: [] };
}

function chunkVersesForSlides(verses: Verse[], maxChars = 290): Verse[][] {
  if (verses.length === 0) return [];
  const chunks: Verse[][] = [];
  let current: Verse[] = [];
  let charCount = 0;

  for (const v of verses) {
    const len = v.text.length + 6;
    if (current.length > 0 && (charCount + len > maxChars || current.length >= 3)) {
      chunks.push(current);
      current = [v];
      charCount = len;
    } else {
      current.push(v);
      charCount += len;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

/**
 * 1. PDF Manuscript Export (Wide-margin, pulpit-ready)
 */
export async function exportSermonManuscriptPdf(
  sermon: Sermon,
  translationId: TranslationId,
  options: { largePrint?: boolean; includePulpitNotes?: boolean } = {}
): Promise<void> {
  const largePrint = Boolean(options.largePrint);
  const includePulpitNotes = options.includePulpitNotes !== false;

  const repo = getScriptureRepository();
  const tr = repo.getTranslation(translationId);
  const primary = await resolveSermonPassage(sermon.id, translationId, sermon.primaryText);

  const doc = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 56;
  const marginTop = 56;
  const marginBottom = 54;
  const contentWidth = pageWidth - marginX * 2;
  let y = marginTop;

  const bodyFontSize = largePrint ? 14 : 11.5;
  const bodyLineHeight = largePrint ? 21 : 17;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  // Kicker
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(29, 77, 60);
  const kickerParts = [
    sermon.seriesTitle ? sermon.seriesTitle.toUpperCase() : 'SERMON MANUSCRIPT',
    sermon.preachDate ? formatReadableDate(sermon.preachDate).toUpperCase() : '',
    sermon.estimatedMinutes ? `${sermon.estimatedMinutes} MIN TARGET` : '',
  ].filter(Boolean);
  doc.text(kickerParts.join('  ·  '), marginX, y);
  y += 20;

  // Title
  doc.setFont('times', 'bold');
  doc.setFontSize(largePrint ? 24 : 21);
  doc.setTextColor(26, 25, 23);
  const titleLines = doc.splitTextToSize(sermon.title, contentWidth);
  doc.text(titleLines, marginX, y);
  y += titleLines.length * (largePrint ? 28 : 24) + 2;

  if (sermon.subtitle?.trim()) {
    doc.setFont('times', 'italic');
    doc.setFontSize(largePrint ? 13 : 11.5);
    doc.setTextColor(92, 86, 78);
    const subLines = doc.splitTextToSize(sermon.subtitle, contentWidth);
    doc.text(subLines, marginX, y);
    y += subLines.length * 16 + 4;
  }

  // Primary Passage & Speaker Metadata
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(102, 96, 88);
  const metaParts = [
    `Primary Text: ${primary.refLabel} (${translationId})`,
    sermon.speakerName ? `Speaker: ${sermon.speakerName}` : '',
    sermon.location ? sermon.location : '',
  ].filter(Boolean);
  doc.text(metaParts.join('  ·  '), marginX, y);
  y += 14;

  doc.setDrawColor(214, 208, 197);
  doc.setLineWidth(0.8);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 18;

  // Big Idea
  if (sermon.bigIdea.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(29, 77, 60);
    doc.text('BIG IDEA', marginX, y);
    y += 14;

    doc.setFont('times', 'italic');
    doc.setFontSize(largePrint ? 14 : 12);
    doc.setTextColor(32, 30, 27);
    const ideaLines = doc.splitTextToSize(sermon.bigIdea.trim(), contentWidth);
    doc.text(ideaLines, marginX, y);
    y += ideaLines.length * (largePrint ? 20 : 16.5) + 16;
  }

  // Ordered Manuscript Blocks
  for (const block of sermon.blocks) {
    if (block.type === 'note' && !includePulpitNotes) continue;

    if (block.type === 'heading') {
      ensureSpace(48);
      y += 6;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(115, 109, 100);
      const timing = block.durationMinutes ? `  ·  ~${block.durationMinutes} min` : '';
      doc.text(`${(block.label || 'SECTION').toUpperCase()}${timing}`, marginX, y);
      y += 16;

      if (block.content?.trim()) {
        doc.setFont('times', 'bold');
        doc.setFontSize(largePrint ? 17 : 14.5);
        doc.setTextColor(26, 25, 23);
        const hLines = doc.splitTextToSize(block.content.trim(), contentWidth);
        doc.text(hLines, marginX, y);
        y += hLines.length * (largePrint ? 22 : 19) + 8;
      }
      continue;
    }

    if (block.type === 'scripture' && block.verseRef) {
      const passage = await resolveSermonPassage(sermon.id, translationId, block.verseRef);
      const scriptureBody =
        passage.verses.length > 0
          ? passage.verses.map((v) => `${v.verse} ${v.text}`).join(' ')
          : `(${passage.refLabel} — open in Lampstand to read full text)`;

      doc.setFont('times', 'normal');
      doc.setFontSize(bodyFontSize);
      const wrapped = doc.splitTextToSize(scriptureBody, contentWidth - 28);
      const boxHeight = wrapped.length * bodyLineHeight + 34;
      ensureSpace(Math.min(boxHeight + 12, pageHeight - marginTop - marginBottom));

      doc.setFillColor(247, 245, 240);
      doc.setDrawColor(218, 212, 200);
      doc.roundedRect(marginX, y, contentWidth, boxHeight, 5, 5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(29, 77, 60);
      doc.text(`${passage.refLabel} (${translationId})`, marginX + 14, y + 17);

      doc.setFont('times', 'normal');
      doc.setFontSize(bodyFontSize);
      doc.setTextColor(32, 30, 27);
      doc.text(wrapped, marginX + 14, y + 34);
      y += boxHeight + 16;
      continue;
    }

    // Point / Illustration / Application / Pulpit Note
    const labelText = block.label?.trim() || SERMON_BLOCK_TYPE_LABELS[block.type];
    const timing = block.durationMinutes ? `  ·  ~${block.durationMinutes} min` : '';
    const paragraphs = (block.content ?? '')
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    if (paragraphs.length === 0) continue;

    ensureSpace(48);

    // Subtle emphasis indicator strip if block was highlighted
    if (block.emphasis) {
      const fillRgb: [number, number, number] =
        block.emphasis === 'amber'
          ? [254, 247, 224]
          : block.emphasis === 'sage'
            ? [235, 244, 238]
            : [252, 239, 241];
      doc.setFont(block.type === 'note' ? 'helvetica' : 'times', block.type === 'note' ? 'italic' : 'normal');
      doc.setFontSize(block.type === 'note' ? bodyFontSize - 1 : bodyFontSize);
      const allLines = paragraphs.flatMap((p) => doc.splitTextToSize(p, contentWidth - 24));
      const boxH = allLines.length * bodyLineHeight + 32;
      if (boxH < pageHeight - marginTop - marginBottom - 20) {
        ensureSpace(boxH + 10);
        doc.setFillColor(fillRgb[0], fillRgb[1], fillRgb[2]);
        doc.setDrawColor(225, 219, 206);
        doc.roundedRect(marginX, y, contentWidth, boxH, 5, 5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(92, 86, 78);
        doc.text(`${labelText.toUpperCase()}${timing}`, marginX + 12, y + 16);

        doc.setFont(
          block.type === 'note' ? 'helvetica' : 'times',
          block.type === 'note' ? 'italic' : 'normal'
        );
        doc.setFontSize(block.type === 'note' ? bodyFontSize - 1 : bodyFontSize);
        doc.setTextColor(28, 26, 24);
        doc.text(allLines, marginX + 12, y + 32);
        y += boxH + 14;
        continue;
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(block.type === 'application' ? 29 : 115, block.type === 'application' ? 77 : 109, block.type === 'application' ? 60 : 100);
    doc.text(`${labelText.toUpperCase()}${timing}`, marginX, y);
    y += 15;

    doc.setFont(
      block.type === 'note' ? 'helvetica' : 'times',
      block.type === 'note' ? 'italic' : 'normal'
    );
    doc.setFontSize(block.type === 'note' ? bodyFontSize - 1 : bodyFontSize);
    doc.setTextColor(block.type === 'note' ? 95 : 28, block.type === 'note' ? 90 : 26, block.type === 'note' ? 84 : 24);

    for (const para of paragraphs) {
      const lines = doc.splitTextToSize(para, contentWidth);
      for (const line of lines) {
        ensureSpace(bodyLineHeight + 4);
        doc.text(line, marginX, y);
        y += bodyLineHeight;
      }
      y += 6;
    }
    y += 8;
  }

  // Translation attribution
  if (tr?.attribution) {
    ensureSpace(32);
    y += 6;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(125, 119, 110);
    const attrLines = doc.splitTextToSize(tr.attribution, contentWidth);
    doc.text(attrLines, marginX, y);
  }

  // Footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(135, 130, 122);
    doc.text(`Lampstand · Sermon Manuscript`, marginX, pageHeight - 26);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 26, { align: 'right' });
  }

  doc.save(`${slugify(sermon.title)}-manuscript.pdf`);
}

/**
 * 2. Printable Church Bulletin Insert PDF (Standard Letter or 2-Up Half-Sheet)
 */
export async function exportBulletinInsertPdf(
  sermon: Sermon,
  translationId: TranslationId,
  layout: BulletinLayoutId = 'standard'
): Promise<void> {
  const repo = getScriptureRepository();
  const tr = repo.getTranslation(translationId);
  const primary = await resolveSermonPassage(sermon.id, translationId, sermon.primaryText);
  const supportingLabels = sermon.supportingTexts.map((r) => {
    const b = repo.getBook(r.bookId);
    return formatVerseRef(r, b?.name);
  });

  const outlinePoints = sermon.blocks
    .filter((b) => b.type === 'heading' || b.type === 'point')
    .map((b) => {
      if (b.type === 'heading') return b.content?.trim() || b.label?.trim() || '';
      return b.label?.trim() || (b.content?.trim().split(/[.!?]/)[0] ?? '');
    })
    .filter(Boolean)
    .slice(0, 6);

  const applicationBlock = sermon.blocks.find((b) => b.type === 'application');

  if (layout === 'half-sheet') {
    // Landscape US Letter split into two identical cut-in-half church bulletin inserts (5.5" x 8.5" each)
    const doc = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'landscape' });
    const pageW = doc.internal.pageSize.getWidth(); // 792
    const pageH = doc.internal.pageSize.getHeight(); // 612
    const halfW = pageW / 2;

    const drawHalf = (offsetX: number) => {
      const mx = offsetX + 32;
      const cw = halfW - 64;
      let y = 38;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(29, 77, 60);
      const topMeta = [
        sermon.seriesTitle ? sermon.seriesTitle.toUpperCase() : 'WORSHIP BULLETIN INSERT',
        sermon.preachDate ? formatReadableDate(sermon.preachDate).toUpperCase() : '',
      ]
        .filter(Boolean)
        .join('  ·  ');
      doc.text(topMeta, mx, y);
      y += 16;

      doc.setFont('times', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(26, 25, 23);
      const tLines = doc.splitTextToSize(sermon.title, cw);
      doc.text(tLines, mx, y);
      y += tLines.length * 19;

      if (sermon.subtitle?.trim()) {
        doc.setFont('times', 'italic');
        doc.setFontSize(9.5);
        doc.setTextColor(92, 86, 78);
        const sLines = doc.splitTextToSize(sermon.subtitle, cw);
        doc.text(sLines, mx, y);
        y += sLines.length * 12 + 3;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(102, 96, 88);
      const byline = [
        `${primary.refLabel} (${translationId})`,
        sermon.speakerName || '',
      ]
        .filter(Boolean)
        .join('  ·  ');
      doc.text(byline, mx, y);
      y += 10;

      doc.setDrawColor(214, 208, 197);
      doc.setLineWidth(0.7);
      doc.line(mx, y, mx + cw, y);
      y += 14;

      // Key Scripture excerpt (first 3 verses to fit half-sheet cleanly)
      if (primary.verses.length > 0) {
        const excerpt = primary.verses
          .slice(0, 3)
          .map((v) => `${v.verse} ${v.text}`)
          .join(' ');
        const trimmed = excerpt.length > 360 ? `${excerpt.slice(0, 357)}…` : excerpt;
        doc.setFont('times', 'italic');
        doc.setFontSize(9);
        doc.setTextColor(45, 42, 38);
        const vLines = doc.splitTextToSize(trimmed, cw - 16);
        const boxH = vLines.length * 12 + 16;
        doc.setFillColor(247, 245, 240);
        doc.roundedRect(mx, y, cw, boxH, 4, 4, 'F');
        doc.text(vLines, mx + 8, y + 14);
        y += boxH + 12;
      }

      if (sermon.bigIdea.trim()) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(29, 77, 60);
        doc.text('MAIN TAKEAWAY', mx, y);
        y += 11;
        doc.setFont('times', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(28, 26, 24);
        const biLines = doc.splitTextToSize(sermon.bigIdea.trim(), cw);
        doc.text(biLines, mx, y);
        y += biLines.length * 12.5 + 10;
      }

      // Outline + Note Lines
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(29, 77, 60);
      doc.text('SERMON NOTES', mx, y);
      y += 13;

      outlinePoints.slice(0, 4).forEach((pt, idx) => {
        if (y > pageH - 125) return;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(32, 30, 27);
        const pLines = doc.splitTextToSize(`${idx + 1}. ${pt}`, cw);
        doc.text(pLines, mx, y);
        y += pLines.length * 12 + 4;

        doc.setDrawColor(218, 213, 204);
        doc.setLineWidth(0.5);
        doc.line(mx + 8, y + 10, mx + cw, y + 10);
        doc.line(mx + 8, y + 26, mx + cw, y + 26);
        y += 36;
      });

      // Application prompt at bottom
      if (applicationBlock?.content?.trim() && y < pageH - 72) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(29, 77, 60);
        doc.text('THIS WEEK', mx, y);
        y += 11;
        doc.setFont('times', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(45, 42, 38);
        const appLines = doc.splitTextToSize(applicationBlock.content.trim(), cw).slice(0, 3);
        doc.text(appLines, mx, y);
        y += appLines.length * 11.5 + 8;
      }

      // Footer
      if (supportingLabels.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(115, 109, 100);
        doc.text(`Also read: ${supportingLabels.join(', ')}`, mx, pageH - 36);
      }
      if (tr?.attribution) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7);
        doc.setTextColor(135, 130, 122);
        doc.text(tr.attribution.slice(0, 90), mx, pageH - 22);
      }
    };

    drawHalf(0);
    // Light center cut guide
    doc.setDrawColor(210, 206, 198);
    doc.setLineDashPattern([3, 3], 0);
    doc.line(halfW, 18, halfW, pageH - 18);
    doc.setLineDashPattern([], 0);
    drawHalf(halfW);

    doc.save(`${slugify(sermon.title)}-bulletin-half-sheet.pdf`);
    return;
  }

  // Standard Full-Page Bulletin Insert
  const doc = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 54;
  const contentWidth = pageWidth - marginX * 2;
  let y = 52;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(29, 77, 60);
  const topLine = [
    sermon.seriesTitle ? sermon.seriesTitle.toUpperCase() : 'SUNDAY BULLETIN INSERT',
    sermon.preachDate ? formatReadableDate(sermon.preachDate).toUpperCase() : '',
    sermon.location ? sermon.location.toUpperCase() : '',
  ]
    .filter(Boolean)
    .join('  ·  ');
  doc.text(topLine, marginX, y);
  y += 20;

  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(26, 25, 23);
  const tLines = doc.splitTextToSize(sermon.title, contentWidth);
  doc.text(tLines, marginX, y);
  y += tLines.length * 25;

  if (sermon.subtitle?.trim()) {
    doc.setFont('times', 'italic');
    doc.setFontSize(12);
    doc.setTextColor(92, 86, 78);
    const sLines = doc.splitTextToSize(sermon.subtitle, contentWidth);
    doc.text(sLines, marginX, y);
    y += sLines.length * 16 + 4;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(102, 96, 88);
  const subMeta = [
    `Scripture: ${primary.refLabel} (${translationId})`,
    sermon.speakerName ? `Speaker: ${sermon.speakerName}` : '',
  ]
    .filter(Boolean)
    .join('  ·  ');
  doc.text(subMeta, marginX, y);
  y += 14;

  doc.setDrawColor(214, 208, 197);
  doc.setLineWidth(0.8);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 18;

  // Verbatim Primary Scripture
  if (primary.verses.length > 0) {
    const body = primary.verses.map((v) => `${v.verse} ${v.text}`).join(' ');
    doc.setFont('times', 'normal');
    doc.setFontSize(10.5);
    const wrapped = doc.splitTextToSize(body, contentWidth - 26);
    const boxH = wrapped.length * 14.5 + 32;

    doc.setFillColor(247, 245, 240);
    doc.setDrawColor(224, 218, 206);
    doc.roundedRect(marginX, y, contentWidth, boxH, 6, 6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(29, 77, 60);
    doc.text(`${primary.refLabel} (${translationId})`, marginX + 13, y + 16);

    doc.setFont('times', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(36, 33, 30);
    doc.text(wrapped, marginX + 13, y + 32);
    y += boxH + 18;
  }

  if (sermon.bigIdea.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(29, 77, 60);
    doc.text('BIG IDEA', marginX, y);
    y += 14;

    doc.setFont('times', 'normal');
    doc.setFontSize(11.5);
    doc.setTextColor(32, 30, 27);
    const ideaLines = doc.splitTextToSize(sermon.bigIdea.trim(), contentWidth);
    doc.text(ideaLines, marginX, y);
    y += ideaLines.length * 15.5 + 16;
  }

  // Message Outline & Congregation Note Lines
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(29, 77, 60);
  doc.text('MESSAGE OUTLINE & NOTES', marginX, y);
  y += 16;

  outlinePoints.forEach((pt, idx) => {
    if (y > pageHeight - 130) {
      doc.addPage();
      y = 54;
    }
    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(26, 25, 23);
    const pLines = doc.splitTextToSize(`${idx + 1}. ${pt}`, contentWidth);
    doc.text(pLines, marginX, y);
    y += pLines.length * 16 + 4;

    doc.setDrawColor(218, 213, 204);
    doc.setLineWidth(0.5);
    for (let i = 0; i < 2; i += 1) {
      y += 18;
      doc.line(marginX + 10, y, pageWidth - marginX, y);
    }
    y += 14;
  });

  // Supporting Scriptures + Application
  if (applicationBlock?.content?.trim()) {
    if (y > pageHeight - 110) {
      doc.addPage();
      y = 54;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(29, 77, 60);
    doc.text('FOR REFLECTION THIS WEEK', marginX, y);
    y += 14;
    doc.setFont('times', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(40, 37, 33);
    const appLines = doc.splitTextToSize(applicationBlock.content.trim(), contentWidth);
    doc.text(appLines, marginX, y);
    y += appLines.length * 15 + 14;
  }

  if (supportingLabels.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(102, 96, 88);
    doc.text(`Additional Passages: ${supportingLabels.join('  ·  ')}`, marginX, y);
    y += 16;
  }

  if (tr?.attribution) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(135, 130, 122);
    const attrLines = doc.splitTextToSize(tr.attribution, contentWidth);
    doc.text(attrLines, marginX, pageHeight - 36);
  }

  doc.save(`${slugify(sermon.title)}-bulletin-insert.pdf`);
}

/**
 * 3. Slide Deck Builder & Real PowerPoint (.pptx) Export (compatible with PowerPoint, Keynote, ProPresenter, and Google Slides)
 */
export async function buildSermonSlidePreview(
  sermon: Sermon,
  translationId: TranslationId
): Promise<SlidePreviewItem[]> {
  const repo = getScriptureRepository();
  const tr = repo.getTranslation(translationId);
  const primary = await resolveSermonPassage(sermon.id, translationId, sermon.primaryText);
  const slides: SlidePreviewItem[] = [];

  const pushSlide = (kicker: string, title: string, body: string, footer?: string) => {
    slides.push({ number: slides.length + 1, kicker, title, body, footer });
  };

  // 1. Title Slide
  pushSlide(
    sermon.seriesTitle?.trim() || 'Sunday Message',
    sermon.title,
    sermon.subtitle?.trim() || `${primary.refLabel} (${translationId})`,
    [
      primary.refLabel,
      sermon.preachDate ? formatReadableDate(sermon.preachDate) : '',
      sermon.speakerName || '',
    ]
      .filter(Boolean)
      .join('  ·  ')
  );

  // 2. Primary Scripture (chunked cleanly for sanctuary readability)
  const hasExplicitPrimaryScriptureBlock = sermon.blocks.some(
    (b) =>
      b.type === 'scripture' &&
      b.verseRef &&
      b.verseRef.bookId === sermon.primaryText.bookId &&
      b.verseRef.chapter === sermon.primaryText.chapter &&
      b.verseRef.verseStart === sermon.primaryText.verseStart
  );

  if (!hasExplicitPrimaryScriptureBlock && primary.verses.length > 0) {
    const chunks = chunkVersesForSlides(primary.verses);
    chunks.forEach((chunk, idx) => {
      const partLabel = chunks.length > 1 ? ` (${idx + 1}/${chunks.length})` : '';
      pushSlide(
        `Scripture · ${translationId}`,
        `${primary.refLabel}${partLabel}`,
        chunk.map((v) => `${v.verse} ${v.text}`).join(' '),
        tr?.abbreviation
      );
    });
  }

  // 3. Big Idea Slide
  if (sermon.bigIdea.trim()) {
    pushSlide('Main Idea', sermon.bigIdea.trim(), '', `${sermon.title} · ${primary.refLabel}`);
  }

  // 4. Slides from Manuscript Blocks (never projecting private pulpit notes)
  for (const block of sermon.blocks) {
    if (block.type === 'note') continue;

    if (block.type === 'scripture' && block.verseRef) {
      const p = await resolveSermonPassage(sermon.id, translationId, block.verseRef);
      if (p.verses.length > 0) {
        const chunks = chunkVersesForSlides(p.verses);
        chunks.forEach((chunk, idx) => {
          const partLabel = chunks.length > 1 ? ` (${idx + 1}/${chunks.length})` : '';
          pushSlide(
            `Scripture · ${translationId}`,
            `${p.refLabel}${partLabel}`,
            chunk.map((v) => `${v.verse} ${v.text}`).join(' '),
            tr?.abbreviation
          );
        });
      } else {
        pushSlide(`Scripture · ${translationId}`, p.refLabel, '');
      }
      continue;
    }

    if (block.type === 'heading' && block.content?.trim()) {
      pushSlide(block.label?.trim() || 'Section', block.content.trim(), '');
      continue;
    }

    if (block.type === 'point' && (block.label?.trim() || block.content?.trim())) {
      const headline = block.label?.trim() || 'Key Point';
      const firstSentence = (block.content ?? '').trim().split(/(?<=[.!?])\s+/)[0] ?? '';
      pushSlide('Message Point', headline, firstSentence.slice(0, 220));
      continue;
    }

    if (block.type === 'application' && block.content?.trim()) {
      pushSlide(
        block.label?.trim() || 'This Week',
        'Living It Out',
        block.content.trim().slice(0, 260)
      );
    }
  }

  // Closing Attribution Slide
  if (tr?.attribution) {
    pushSlide('Scripture Attribution', primary.refLabel, tr.attribution, 'Prepared in Lampstand');
  }

  return slides;
}

const SLIDE_PALETTES: Record<
  SlideThemeId,
  { bg: string; title: string; body: string; accent: string; muted: string; rule: string }
> = {
  'sanctuary-dark': {
    bg: '16191D',
    title: 'F7F4ED',
    body: 'DFDBD2',
    accent: 'D4B475',
    muted: '9E9A90',
    rule: '2E333B',
  },
  'warm-ivory': {
    bg: 'FBF9F5',
    title: '1C1917',
    body: '36322E',
    accent: '1D4D3C',
    muted: '78716C',
    rule: 'E5DFD3',
  },
  'sepia-parchment': {
    bg: 'F4ECD8',
    title: '2A2118',
    body: '45382A',
    accent: '8B5E34',
    muted: '7A6854',
    rule: 'DFD3B8',
  },
};

export async function exportSermonSlidesPptx(
  sermon: Sermon,
  translationId: TranslationId,
  themeId: SlideThemeId = 'sanctuary-dark'
): Promise<void> {
  const slides = await buildSermonSlidePreview(sermon, translationId);
  const palette = SLIDE_PALETTES[themeId];

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pptx.author = sermon.speakerName || 'Lampstand';
  pptx.title = sermon.title;
  pptx.subject = sermon.bigIdea || sermon.title;

  for (const item of slides) {
    const slide = pptx.addSlide();
    slide.background = { color: palette.bg };

    // Subtle top rule accent
    slide.addShape('rect', {
      x: 0.9,
      y: 0.72,
      w: 0.65,
      h: 0.04,
      fill: { color: palette.accent },
    });

    // Kicker
    slide.addText(item.kicker.toUpperCase(), {
      x: 0.9,
      y: 0.92,
      w: 11.5,
      h: 0.4,
      fontFace: 'Helvetica',
      fontSize: 13,
      bold: true,
      color: palette.accent,
      charSpacing: 2,
    });

    const isTitleSlide = item.number === 1;
    const isScriptureSlide = item.kicker.startsWith('Scripture');

    if (isTitleSlide) {
      slide.addText(item.title, {
        x: 0.9,
        y: 1.9,
        w: 11.5,
        h: 2.3,
        fontFace: 'Georgia',
        fontSize: 42,
        bold: true,
        color: palette.title,
        valign: 'middle',
      });
      if (item.body) {
        slide.addText(item.body, {
          x: 0.9,
          y: 4.3,
          w: 11.0,
          h: 1.1,
          fontFace: 'Georgia',
          fontSize: 22,
          italic: true,
          color: palette.body,
          valign: 'top',
        });
      }
    } else if (isScriptureSlide) {
      slide.addText(item.title, {
        x: 0.9,
        y: 1.4,
        w: 11.5,
        h: 0.65,
        fontFace: 'Georgia',
        fontSize: 26,
        bold: true,
        color: palette.title,
      });
      slide.addText(item.body, {
        x: 0.9,
        y: 2.25,
        w: 11.5,
        h: 4.1,
        fontFace: 'Georgia',
        fontSize: item.body.length > 260 ? 22 : 26,
        color: palette.body,
        lineSpacingMultiple: 1.35,
        valign: 'top',
      });
    } else if (!item.body) {
      // Big Idea or Section Heading slide
      slide.addText(item.title, {
        x: 0.9,
        y: 2.1,
        w: 11.5,
        h: 3.3,
        fontFace: 'Georgia',
        fontSize: item.title.length > 100 ? 30 : 38,
        bold: item.title.length <= 100,
        color: palette.title,
        valign: 'middle',
        lineSpacingMultiple: 1.25,
      });
    } else {
      slide.addText(item.title, {
        x: 0.9,
        y: 1.5,
        w: 11.5,
        h: 1.2,
        fontFace: 'Georgia',
        fontSize: 34,
        bold: true,
        color: palette.title,
        valign: 'top',
      });
      slide.addText(item.body, {
        x: 0.9,
        y: 2.95,
        w: 11.2,
        h: 3.2,
        fontFace: 'Helvetica',
        fontSize: 23,
        color: palette.body,
        lineSpacingMultiple: 1.35,
        valign: 'top',
      });
    }

    // Footer divider & quiet caption
    if (item.footer) {
      slide.addShape('line', {
        x: 0.9,
        y: 6.65,
        w: 11.5,
        h: 0,
        line: { color: palette.rule, width: 0.75 },
      });
      slide.addText(item.footer, {
        x: 0.9,
        y: 6.78,
        w: 11.5,
        h: 0.35,
        fontFace: 'Helvetica',
        fontSize: 12,
        color: palette.muted,
      });
    }
  }

  await pptx.writeFile({ fileName: `${slugify(sermon.title)}-slides.pptx` });
}
