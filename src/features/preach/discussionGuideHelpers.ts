import { jsPDF } from 'jspdf';
import { getScriptureRepository } from '../../core/scripture';
import {
  formatVerseRef,
  type Sermon,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';

export interface SmallGroupGuide {
  icebreaker: string;
  passageOverview: string;
  observationQuestions: string[];
  interpretationQuestions: string[];
  applicationQuestions: string[];
  prayerPrompts: string[];
  relatedVerseRefs: VerseRef[];
}

/**
 * Deterministic instant discussion guide generated directly from a sermon's
 * canonical passage, Big Idea, main points, and applications — works offline and without AI.
 */
export function buildLocalDiscussionGuide(sermon: Sermon): SmallGroupGuide {
  const repo = getScriptureRepository();
  const bookName = repo.getBook(sermon.primaryText.bookId)?.name ?? sermon.primaryText.bookId;
  const refLabel = formatVerseRef(sermon.primaryText, bookName);

  const mainPoints = sermon.blocks
    .filter((b) => b.type === 'point' && (b.label?.trim() || b.content?.trim()))
    .map((b) => (b.label?.trim() || b.content?.trim() || '').slice(0, 140))
    .slice(0, 3);

  const applications = sermon.blocks
    .filter((b) => b.type === 'application' && b.content?.trim())
    .map((b) => b.content!.trim().slice(0, 160))
    .slice(0, 2);

  const topicPhrase =
    sermon.topics.length > 0 ? sermon.topics[0] : sermon.title.toLowerCase();

  const icebreaker = `When you think about "${topicPhrase}" in everyday life, what is one small moment from this past week that comes to mind?`;

  const passageOverview = sermon.bigIdea.trim()
    ? `Together we are reading ${refLabel}. Core focus from Sunday's message: ${sermon.bigIdea.trim()}`
    : `Read ${refLabel} aloud together, noticing the key promises, commands, and encouragement in the passage.`;

  const observationQuestions = [
    `As you read ${refLabel} aloud, which word, image, or phrase stands out to you most right now?`,
    `What does this passage reveal about God's character, faithfulness, or heart toward his people?`,
  ];

  const interpretationQuestions = [
    sermon.bigIdea.trim()
      ? `How does ${refLabel} support this Big Idea: "${sermon.bigIdea.trim()}"?`
      : `How would you summarize the main message of ${refLabel} in a single sentence to a friend?`,
    ...(mainPoints[0]
      ? [`Sunday's message highlighted "${mainPoints[0]}". Where do you see that truth anchored in the text?`]
      : [`What tensions or questions might the original listeners have felt as they heard this passage?`]),
  ];

  const applicationQuestions = [
    ...(applications[0]
      ? [`Reflecting on this takeaway — "${applications[0]}" — what would one concrete step look like for you this week?`]
      : [`What is one habit, relationship, or decision this week that this passage invites you to approach differently?`]),
    `How can our small group encourage and pray for one another as we live this out?`,
  ];

  const prayerPrompts = [
    `Thank God for what he has shown us in ${refLabel} and ask for grace to walk in it this week.`,
    `Lift up one specific personal or family need shared in the group today.`,
  ];

  return {
    icebreaker,
    passageOverview,
    observationQuestions,
    interpretationQuestions,
    applicationQuestions,
    prayerPrompts,
    relatedVerseRefs: sermon.supportingTexts.slice(0, 3),
  };
}

export function flattenGuideQuestions(guide: SmallGroupGuide): string[] {
  return [
    guide.icebreaker,
    ...guide.observationQuestions,
    ...guide.interpretationQuestions,
    ...guide.applicationQuestions,
  ]
    .map((q) => q.trim())
    .filter(Boolean)
    .slice(0, 10);
}

export async function formatDiscussionGuideMarkdown(
  guide: SmallGroupGuide,
  sermon: Sermon,
  translationId: TranslationId
): Promise<string> {
  const repo = getScriptureRepository();
  const bookName = repo.getBook(sermon.primaryText.bookId)?.name ?? sermon.primaryText.bookId;
  const refLabel = formatVerseRef(sermon.primaryText, bookName);
  const verses = await repo.getVerseRange(
    { ...sermon.primaryText, translationId },
    translationId
  );
  const scriptureText = verses.map((v) => `${v.verse} ${v.text}`).join(' ');

  const lines: string[] = [
    `# Small-Group Discussion Guide: ${sermon.title}`,
    `**Passage:** ${refLabel} (${translationId})${sermon.seriesTitle ? ` · **Series:** ${sermon.seriesTitle}` : ''}`,
    '',
  ];

  if (scriptureText) {
    lines.push(`> ${scriptureText}`, `> — ${refLabel} (${translationId})`, '');
  }

  if (guide.passageOverview.trim()) {
    lines.push(`## Overview`, guide.passageOverview.trim(), '');
  }

  if (guide.icebreaker.trim()) {
    lines.push(`## 1. Opening Icebreaker`, `- ${guide.icebreaker.trim()}`, '');
  }

  if (guide.observationQuestions.length > 0) {
    lines.push(
      `## 2. Read & Observe`,
      ...guide.observationQuestions.map((q, i) => `${i + 1}. ${q}`),
      ''
    );
  }

  if (guide.interpretationQuestions.length > 0) {
    lines.push(
      `## 3. Understand Together`,
      ...guide.interpretationQuestions.map((q, i) => `${i + 1}. ${q}`),
      ''
    );
  }

  if (guide.applicationQuestions.length > 0) {
    lines.push(
      `## 4. Live It Out`,
      ...guide.applicationQuestions.map((q, i) => `${i + 1}. ${q}`),
      ''
    );
  }

  if (guide.prayerPrompts.length > 0) {
    lines.push(
      `## 5. Closing Prayer`,
      ...guide.prayerPrompts.map((p) => `- ${p}`),
      ''
    );
  }

  return lines.join('\n');
}

export async function exportDiscussionGuidePdf(
  guide: SmallGroupGuide,
  sermon: Sermon,
  translationId: TranslationId
): Promise<void> {
  const repo = getScriptureRepository();
  const tr = repo.getTranslation(translationId);
  const bookName = repo.getBook(sermon.primaryText.bookId)?.name ?? sermon.primaryText.bookId;
  const refLabel = formatVerseRef(sermon.primaryText, bookName);
  const verses = await repo.getVerseRange(
    { ...sermon.primaryText, translationId },
    translationId
  );

  const doc = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 52;
  const contentWidth = pageWidth - marginX * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 52;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(120, 110, 96);
  doc.text(
    `SMALL-GROUP DISCUSSION GUIDE${sermon.seriesTitle ? `  ·  ${sermon.seriesTitle.toUpperCase()}` : ''}`,
    marginX,
    y
  );
  y += 20;

  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(28, 25, 23);
  const titleLines = doc.splitTextToSize(sermon.title, contentWidth) as string[];
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 24 + 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(92, 83, 72);
  doc.text(`Primary Scripture: ${refLabel} (${tr?.abbreviation ?? translationId})`, marginX, y);
  y += 18;

  doc.setDrawColor(218, 211, 198);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 16;

  // Verbatim Scripture excerpt
  if (verses.length > 0) {
    const scriptureBody = verses.map((v) => `${v.verse} ${v.text}`).join(' ');
    doc.setFont('times', 'italic');
    doc.setFontSize(10.5);
    doc.setTextColor(44, 39, 34);
    const wrapped = doc.splitTextToSize(scriptureBody, contentWidth - 18) as string[];
    const boxHeight = wrapped.length * 14 + 18;
    ensureSpace(boxHeight + 12);
    doc.setFillColor(248, 245, 238);
    doc.roundedRect(marginX, y - 4, contentWidth, boxHeight, 6, 6, 'F');
    doc.text(wrapped, marginX + 10, y + 10);
    y += boxHeight + 14;
  }

  const writeSection = (heading: string, items: string[], numbered = true) => {
    const clean = items.map((s) => s.trim()).filter(Boolean);
    if (clean.length === 0) return;
    ensureSpace(36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(122, 84, 38);
    doc.text(heading, marginX, y);
    y += 15;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(34, 31, 28);
    clean.forEach((item, idx) => {
      const prefix = numbered ? `${idx + 1}. ` : '• ';
      const lines = doc.splitTextToSize(`${prefix}${item}`, contentWidth) as string[];
      ensureSpace(lines.length * 14 + 8);
      doc.text(lines, marginX, y);
      y += lines.length * 14 + 6;
    });
    y += 8;
  };

  if (guide.passageOverview.trim()) {
    writeSection('Passage Overview', [guide.passageOverview], false);
  }
  if (guide.icebreaker.trim()) {
    writeSection('1. Opening Icebreaker', [guide.icebreaker], false);
  }
  writeSection('2. Read & Observe', guide.observationQuestions, true);
  writeSection('3. Understand Together', guide.interpretationQuestions, true);
  writeSection('4. Live It Out', guide.applicationQuestions, true);
  writeSection('5. Closing Prayer', guide.prayerPrompts, false);

  // Footer attribution
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(135, 127, 117);
  doc.text(
    `Scripture quoted verbatim from ${tr?.name ?? translationId} (${tr?.license ?? 'Public Domain'}). Prepared with Lampstand.`,
    marginX,
    pageHeight - 28
  );

  const slug =
    sermon.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 42) || 'discussion-guide';
  doc.save(`${slug}-small-group-guide.pdf`);
}
