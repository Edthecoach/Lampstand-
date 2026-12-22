import { jsPDF } from 'jspdf';
import { getScriptureRepository } from '../../core/scripture';
import {
  formatVerseRef,
  type StudyOutline,
  type StudyOutlineSectionType,
  type TranslationId,
  type Verse,
} from '../../core/types/models';

export type HandoutFormat = 'participant' | 'leader';

const SECTION_TYPE_LABELS: Record<StudyOutlineSectionType, string> = {
  icebreaker: 'Icebreaker',
  observation: 'Observation',
  context: 'Context & Background',
  discussion: 'Discussion',
  application: 'Application',
  prayer: 'Prayer',
};

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'lampstand-study'
  );
}

async function resolvePassage(
  translationId: TranslationId,
  ref: StudyOutline['primaryText']
): Promise<{ refLabel: string; verses: Verse[] }> {
  const repo = getScriptureRepository();
  const book = repo.getBook(ref.bookId);
  const refLabel = formatVerseRef(ref, book?.name);
  const verses = await repo.getVerseRange({ ...ref, translationId }, translationId);
  return { refLabel, verses };
}

export async function exportStudyHandoutToPdf(
  outline: StudyOutline,
  translationId: TranslationId,
  format: HandoutFormat
): Promise<void> {
  const repo = getScriptureRepository();
  const tr = repo.getTranslation(translationId);
  const primary = await resolvePassage(translationId, outline.primaryText);

  const doc = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 52;
  const marginTop = 54;
  const marginBottom = 52;
  const contentWidth = pageWidth - marginX * 2;
  let y = marginTop;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  // Document Kicker
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(29, 77, 60);
  const modeLabel =
    format === 'leader' ? 'SMALL GROUP LEADER GUIDE' : 'SMALL GROUP PARTICIPANT HANDOUT';
  doc.text(`${modeLabel}  ·  ${outline.audience.toUpperCase()}  ·  ${outline.durationMinutes} MIN`, marginX, y);
  y += 18;

  // Title
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(26, 25, 23);
  const titleLines = doc.splitTextToSize(outline.title, contentWidth);
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 25;

  if (outline.subtitle) {
    doc.setFont('times', 'italic');
    doc.setFontSize(11.5);
    doc.setTextColor(92, 86, 78);
    const subLines = doc.splitTextToSize(outline.subtitle, contentWidth);
    doc.text(subLines, marginX, y);
    y += subLines.length * 15 + 4;
  }

  // Primary Passage & Translation Line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(110, 105, 98);
  doc.text(
    `Primary Passage: ${primary.refLabel} (${tr ? `${tr.abbreviation}, ${tr.license}` : translationId})`,
    marginX,
    y
  );
  y += 14;

  doc.setDrawColor(214, 208, 197);
  doc.setLineWidth(0.8);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 18;

  // Big Idea / Main Focus
  if (outline.bigIdea.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(29, 77, 60);
    doc.text(format === 'leader' ? 'BIG IDEA' : 'MAIN FOCUS', marginX, y);
    y += 13;

    doc.setFont('times', 'normal');
    doc.setFontSize(11.5);
    doc.setTextColor(32, 30, 27);
    const ideaLines = doc.splitTextToSize(outline.bigIdea, contentWidth);
    doc.text(ideaLines, marginX, y);
    y += ideaLines.length * 15 + 14;
  }

  // Verbatim Primary Scripture Box (pulled strictly from ScriptureRepository)
  if (primary.verses.length > 0) {
    const scriptureBody = primary.verses.map((v) => `${v.verse} ${v.text}`).join(' ');
    doc.setFont('times', 'normal');
    doc.setFontSize(10.5);
    const wrappedScripture = doc.splitTextToSize(scriptureBody, contentWidth - 26);
    const boxHeight = wrappedScripture.length * 14.5 + 32;
    ensureSpace(Math.min(boxHeight, 220));

    doc.setFillColor(247, 245, 240);
    doc.setDrawColor(224, 218, 206);
    doc.roundedRect(marginX, y, contentWidth, boxHeight, 6, 6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(29, 77, 60);
    doc.text(`${primary.refLabel} (${translationId})`, marginX + 13, y + 16);

    doc.setFont('times', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(36, 33, 30);
    doc.text(wrappedScripture, marginX + 13, y + 32);
    y += boxHeight + 18;
  }

  // Ordered Study Sections
  for (let idx = 0; idx < outline.sections.length; idx += 1) {
    const sec = outline.sections[idx];
    ensureSpace(84);

    // Section Kicker + Heading
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(115, 109, 100);
    const timing = format === 'leader' && sec.minutes ? `  ·  ~${sec.minutes} min` : '';
    doc.text(
      `0${idx + 1}.  ${SECTION_TYPE_LABELS[sec.type].toUpperCase()}${timing}`,
      marginX,
      y
    );
    y += 15;

    doc.setFont('times', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(26, 25, 23);
    const headingLines = doc.splitTextToSize(sec.heading, contentWidth);
    doc.text(headingLines, marginX, y);
    y += headingLines.length * 17 + 4;

    // Optional section cross-reference passage (verbatim if available)
    if (
      sec.verseRef &&
      !(
        sec.verseRef.bookId === outline.primaryText.bookId &&
        sec.verseRef.chapter === outline.primaryText.chapter &&
        sec.verseRef.verseStart === outline.primaryText.verseStart &&
        sec.verseRef.verseEnd === outline.primaryText.verseEnd
      )
    ) {
      const secPassage = await resolvePassage(translationId, sec.verseRef);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(29, 77, 60);
      doc.text(`Read alongside: ${secPassage.refLabel}`, marginX, y);
      y += 13;

      if (secPassage.verses.length > 0) {
        const text = secPassage.verses.map((v) => `${v.verse} ${v.text}`).join(' ');
        doc.setFont('times', 'italic');
        doc.setFontSize(10);
        doc.setTextColor(65, 60, 54);
        const lines = doc.splitTextToSize(text, contentWidth - 16);
        ensureSpace(lines.length * 14 + 8);
        doc.text(lines, marginX + 10, y);
        y += lines.length * 14 + 6;
      }
    }

    // Leader Notes (included in Leader Guide; brief context summary included on participant handout only for 'context' sections)
    if (sec.leaderNotes.trim() && (format === 'leader' || sec.type === 'context')) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(52, 48, 44);
      const prefix = format === 'leader' ? 'Leader notes: ' : 'Context: ';
      const noteLines = doc.splitTextToSize(`${prefix}${sec.leaderNotes.trim()}`, contentWidth);
      ensureSpace(noteLines.length * 14.5 + 8);
      doc.text(noteLines, marginX, y);
      y += noteLines.length * 14.5 + 8;
    }

    // Discussion Questions (+ Writing Lines for Participant Handout)
    for (let qIdx = 0; qIdx < sec.questions.length; qIdx += 1) {
      const q = sec.questions[qIdx];
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(26, 25, 23);
      const qLines = doc.splitTextToSize(`${qIdx + 1}. ${q}`, contentWidth - 8);
      const linesNeeded = format === 'participant' ? qLines.length * 15 + 48 : qLines.length * 15 + 10;
      ensureSpace(linesNeeded);

      doc.text(qLines, marginX + 4, y);
      y += qLines.length * 15 + 4;

      if (format === 'participant') {
        doc.setDrawColor(218, 213, 204);
        doc.setLineWidth(0.5);
        for (let lineNum = 0; lineNum < 2; lineNum += 1) {
          y += 16;
          doc.line(marginX + 8, y, pageWidth - marginX, y);
        }
        y += 10;
      }
    }

    y += 10;
  }

  // Translation attribution
  if (tr?.attribution) {
    ensureSpace(28);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(125, 119, 110);
    const attr = doc.splitTextToSize(tr.attribution, contentWidth);
    doc.text(attr, marginX, y);
  }

  // Page Footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(135, 130, 122);
    doc.text(
      `Lampstand · ${format === 'leader' ? 'Leader Guide' : 'Small Group Handout'}`,
      marginX,
      pageHeight - 26
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 26, {
      align: 'right',
    });
  }

  const suffix = format === 'leader' ? 'leader-guide' : 'handout';
  doc.save(`${slugify(outline.title)}-${suffix}.pdf`);
}

export async function buildStudyOutlineMarkdown(
  outline: StudyOutline,
  translationId: TranslationId,
  format: HandoutFormat
): Promise<string> {
  const repo = getScriptureRepository();
  const tr = repo.getTranslation(translationId);
  const primary = await resolvePassage(translationId, outline.primaryText);
  const lines: string[] = [];

  lines.push(`# ${outline.title}`);
  if (outline.subtitle) lines.push(`*${outline.subtitle}*`);
  lines.push('');
  lines.push(
    `**Format:** ${format === 'leader' ? 'Leader Guide' : 'Participant Handout'} · **Passage:** ${
      primary.refLabel
    } (${translationId}) · **Audience:** ${outline.audience} · **Duration:** ${
      outline.durationMinutes
    } min`
  );
  lines.push('');

  if (outline.bigIdea) {
    lines.push(`**Main Focus:** ${outline.bigIdea}`);
    lines.push('');
  }

  if (primary.verses.length > 0) {
    lines.push(`> ${primary.verses.map((v) => `**${v.verse}** ${v.text}`).join(' ')}`);
    lines.push('');
  }

  for (let idx = 0; idx < outline.sections.length; idx += 1) {
    const sec = outline.sections[idx];
    const timing = format === 'leader' && sec.minutes ? ` (${sec.minutes} min)` : '';
    lines.push(`## ${idx + 1}. ${sec.heading}${timing}`);
    lines.push('');
    if (sec.leaderNotes && (format === 'leader' || sec.type === 'context')) {
      lines.push(sec.leaderNotes);
      lines.push('');
    }
    sec.questions.forEach((q, qIdx) => {
      lines.push(`${qIdx + 1}. ${q}`);
    });
    lines.push('');
  }

  if (tr?.attribution) {
    lines.push('---');
    lines.push(`*${tr.attribution}*`);
  }

  return lines.join('\n');
}
