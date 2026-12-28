import { jsPDF } from 'jspdf';
import { getScriptureRepository } from '../../core/scripture';
import {
  formatVerseRef,
  type ReadingPlan,
  type ReadingPlanDay,
  type TranslationId,
} from '../../core/types/models';
import { STUDY_QUARTERS } from './fiftyTwoWeekStudy';

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 56) || 'weekly-study'
  );
}

/**
 * Generates a clean, printable PDF study sheet for any week of the 52-Week Bible Study.
 * Includes live public-domain Scripture when the chapter is bundled in ScriptureRepository,
 * plus the Big Idea, Study Notes, Discussion Questions with journaling lines, and Prayer Focus.
 */
export async function exportWeeklyStudyPdf(
  plan: ReadingPlan,
  week: ReadingPlanDay,
  translationId: TranslationId
): Promise<void> {
  const repo = getScriptureRepository();
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 52;
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const quarterMeta = week.quarter
    ? STUDY_QUARTERS.find((q) => q.quarter === week.quarter)
    : undefined;

  // Header metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(125, 92, 60);
  const eyebrow = [
    plan.title.toUpperCase(),
    quarterMeta ? `QUARTER ${quarterMeta.quarter}: ${quarterMeta.title.toUpperCase()}` : null,
    week.unitTitle ? week.unitTitle.toUpperCase() : null,
  ]
    .filter(Boolean)
    .join('  ·  ');
  const eyebrowLines = doc.splitTextToSize(eyebrow, maxWidth);
  doc.text(eyebrowLines, margin, y);
  y += eyebrowLines.length * 12 + 6;

  // Title
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(28, 25, 23);
  const titleLines = doc.splitTextToSize(`Week ${week.dayNumber}: ${week.title}`, maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 24 + 4;

  // Passages + Memory Verse summary line
  const passageLabels = week.passages.map((p) => {
    if (p.displayLabel) return p.displayLabel;
    const book = repo.getBook(p.bookId);
    return formatVerseRef(p, book?.name);
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(92, 83, 74);
  const metaLine = [
    `Scripture: ${passageLabels.join('; ')}`,
    week.memoryVerse ? `Key Verse: ${week.memoryVerse}` : null,
  ]
    .filter(Boolean)
    .join('   |   ');
  const metaLines = doc.splitTextToSize(metaLine, maxWidth);
  doc.text(metaLines, margin, y);
  y += metaLines.length * 14 + 10;

  doc.setDrawColor(214, 206, 196);
  doc.setLineWidth(0.75);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  // Big Idea callout
  if (week.bigIdea) {
    const bigIdeaLines = doc.splitTextToSize(week.bigIdea, maxWidth - 24);
    const boxHeight = bigIdeaLines.length * 15 + 26;
    ensureSpace(boxHeight + 12);
    doc.setFillColor(248, 245, 240);
    doc.setDrawColor(214, 206, 196);
    doc.roundedRect(margin, y, maxWidth, boxHeight, 6, 6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(125, 92, 60);
    doc.text('BIG IDEA', margin + 12, y + 15);

    doc.setFont('times', 'italic');
    doc.setFontSize(11.5);
    doc.setTextColor(28, 25, 23);
    doc.text(bigIdeaLines, margin + 12, y + 30);
    y += boxHeight + 16;
  }

  // Context & Study Notes
  if (week.studyNotes) {
    ensureSpace(64);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(125, 92, 60);
    doc.text('CONTEXT & STUDY NOTES', margin, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(45, 40, 36);
    const noteLines = doc.splitTextToSize(week.studyNotes, maxWidth);
    doc.text(noteLines, margin, y);
    y += noteLines.length * 15 + 16;
  }

  // Bundled Scripture excerpt (verbatim from ScriptureRepository when available)
  for (const passage of week.passages) {
    const book = repo.getBook(passage.bookId);
    if (!book || !book.availableChapters.includes(passage.chapter)) continue;
    const verses = await repo.getVerseRange(
      {
        bookId: passage.bookId,
        chapter: passage.chapter,
        verseStart: passage.verseStart ?? 1,
        verseEnd: Math.min(passage.verseEnd ?? 12, (passage.verseStart ?? 1) + 11),
      },
      translationId
    );
    if (verses.length === 0) continue;

    const label = passage.displayLabel ?? formatVerseRef(passage, book.name);
    ensureSpace(70);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(125, 92, 60);
    doc.text(`SCRIPTURE EXCERPT — ${label.toUpperCase()} (${translationId})`, margin, y);
    y += 14;

    doc.setFont('times', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(36, 32, 28);
    const combined = verses.map((v) => `[${v.verse}] ${v.text}`).join(' ');
    const verseLines = doc.splitTextToSize(combined, maxWidth);
    for (const line of verseLines) {
      ensureSpace(16);
      doc.text(line, margin, y);
      y += 14.5;
    }
    y += 12;
  }

  // Discussion & Reflection Questions
  const questions =
    week.discussionQuestions && week.discussionQuestions.length > 0
      ? week.discussionQuestions
      : [week.reflectionPrompt];

  ensureSpace(60);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(125, 92, 60);
  doc.text('DISCUSSION & PERSONAL REFLECTION', margin, y);
  y += 16;

  questions.forEach((q, idx) => {
    const qLines = doc.splitTextToSize(`${idx + 1}. ${q}`, maxWidth);
    ensureSpace(qLines.length * 15 + 48);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(28, 25, 23);
    doc.text(qLines, margin, y);
    y += qLines.length * 15 + 14;

    // Two gentle journaling lines
    doc.setDrawColor(218, 212, 204);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 20;
    doc.line(margin, y, pageWidth - margin, y);
    y += 18;
  });

  // Prayer Focus
  if (week.prayerFocus) {
    const prayerLines = doc.splitTextToSize(week.prayerFocus, maxWidth - 24);
    const boxHeight = prayerLines.length * 14.5 + 26;
    ensureSpace(boxHeight + 16);
    doc.setFillColor(248, 245, 240);
    doc.setDrawColor(214, 206, 196);
    doc.roundedRect(margin, y, maxWidth, boxHeight, 6, 6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(125, 92, 60);
    doc.text('PRAYER FOCUS', margin + 12, y + 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(45, 40, 36);
    doc.text(prayerLines, margin + 12, y + 30);
    y += boxHeight + 16;
  }

  // Footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(138, 128, 118);
    doc.text(
      `Lampstand · ${plan.title} · Week ${week.dayNumber} of ${plan.durationDays}`,
      margin,
      pageHeight - 26
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 26, { align: 'right' });
  }

  doc.save(`lampstand-week-${String(week.dayNumber).padStart(2, '0')}-${slugify(week.title)}.pdf`);
}
