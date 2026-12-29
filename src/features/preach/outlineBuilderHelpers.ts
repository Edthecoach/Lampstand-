import type { SermonBlock, SermonSectionZone, VerseRef } from '../../core/types/models';
import { makeBlockId } from './sermonTemplates';

export interface OutlineSectionMeta {
  id: SermonSectionZone;
  indexLabel: string;
  title: string;
  shortTitle: string;
  description: string;
  defaultBlockType: SermonBlock['type'];
  defaultLabel: string;
  defaultMinutes: number;
  emptyPrompt: string;
}

export const OUTLINE_SECTIONS: OutlineSectionMeta[] = [
  {
    id: 'introduction',
    indexLabel: '01',
    title: 'Introduction',
    shortTitle: 'Intro',
    description: 'Opening hook, human tension, primary Scripture reading, and Big Idea setup.',
    defaultBlockType: 'heading',
    defaultLabel: 'Opening Hook',
    defaultMinutes: 4,
    emptyPrompt: 'Drag an opening hook, welcome, or primary Scripture block here.',
  },
  {
    id: 'main_body',
    indexLabel: '02',
    title: 'Main Body Points',
    shortTitle: 'Main Body',
    description: 'Core exegetical or thematic movements, Scripture anchors, and key transitions.',
    defaultBlockType: 'point',
    defaultLabel: 'Main Point',
    defaultMinutes: 7,
    emptyPrompt: 'Drag main points, sub-headings, or Scripture readings here to build your argument.',
  },
  {
    id: 'illustrations',
    indexLabel: '03',
    title: 'Illustrations',
    shortTitle: 'Illustrations',
    description: 'Stories, metaphors, historical windows, or everyday images that bring truth to life.',
    defaultBlockType: 'illustration',
    defaultLabel: 'Illustration',
    defaultMinutes: 4,
    emptyPrompt: 'Drag stories, metaphors, or quotes here—or drag them directly into Main Body Points.',
  },
  {
    id: 'conclusion',
    indexLabel: '04',
    title: 'Conclusion',
    shortTitle: 'Conclusion',
    description: 'Concrete application, gospel invitation, pastoral charge, and closing prayer.',
    defaultBlockType: 'application',
    defaultLabel: 'Closing Application',
    defaultMinutes: 5,
    emptyPrompt: 'Drag your takeaway, application step, or closing prayer cue here.',
  },
];

export const OUTLINE_SECTION_ORDER: SermonSectionZone[] = [
  'introduction',
  'main_body',
  'illustrations',
  'conclusion',
];

export interface PaletteBlockTemplate {
  id: string;
  label: string;
  type: SermonBlock['type'];
  suggestedSection: SermonSectionZone;
  defaultMinutes: number;
  placeholder: string;
}

export const OUTLINE_PALETTE_TEMPLATES: PaletteBlockTemplate[] = [
  {
    id: 'opening-hook',
    label: 'Opening Hook',
    type: 'heading',
    suggestedSection: 'introduction',
    defaultMinutes: 4,
    placeholder: 'Name the tension or question that draws listeners into the passage…',
  },
  {
    id: 'main-point',
    label: 'Main Point',
    type: 'point',
    suggestedSection: 'main_body',
    defaultMinutes: 7,
    placeholder: 'State the movement clearly and explain how it flows from Scripture…',
  },
  {
    id: 'scripture-reading',
    label: 'Scripture Reading',
    type: 'scripture',
    suggestedSection: 'main_body',
    defaultMinutes: 3,
    placeholder: '',
  },
  {
    id: 'illustration-story',
    label: 'Illustration / Story',
    type: 'illustration',
    suggestedSection: 'illustrations',
    defaultMinutes: 4,
    placeholder: 'Share a grounded story, metaphor, or historical window that illuminates the point…',
  },
  {
    id: 'application-step',
    label: 'Application & Charge',
    type: 'application',
    suggestedSection: 'conclusion',
    defaultMinutes: 5,
    placeholder: 'Give one concrete, grace-rooted step for listeners to carry into the week…',
  },
  {
    id: 'pulpit-cue',
    label: 'Pulpit Delivery Cue',
    type: 'note',
    suggestedSection: 'conclusion',
    defaultMinutes: 1,
    placeholder: 'Private delivery reminder (pause, slow down, closing prayer transition)…',
  },
];

/**
 * Infers which of the 4 structured outline sections a legacy or un-sectioned block belongs to.
 */
export function inferBlockSection(
  block: SermonBlock,
  index: number,
  totalBlocks: number
): SermonSectionZone {
  if (block.section) return block.section;

  const labelLower = (block.label ?? '').toLowerCase();
  const contentLower = (block.content ?? '').toLowerCase();

  if (block.type === 'application') return 'conclusion';
  if (
    labelLower.includes('conclu') ||
    labelLower.includes('closing') ||
    labelLower.includes('invitation') ||
    labelLower.includes('this week') ||
    labelLower.includes('call to action')
  ) {
    return 'conclusion';
  }

  if (block.type === 'illustration') return 'illustrations';

  if (
    index <= 1 &&
    (labelLower.includes('intro') ||
      labelLower.includes('opening') ||
      labelLower.includes('welcome') ||
      contentLower.includes('introduction') ||
      block.type === 'heading' ||
      block.type === 'scripture')
  ) {
    return 'introduction';
  }

  if (index === totalBlocks - 1 && block.type === 'note' && labelLower.includes('prayer')) {
    return 'conclusion';
  }

  return 'main_body';
}

/**
 * Normalizes a list of sermon blocks so every block has an explicit section assignment.
 */
export function normalizeOutlineBlocks(blocks: SermonBlock[]): SermonBlock[] {
  return blocks.map((block, idx) => ({
    ...block,
    section: inferBlockSection(block, idx, blocks.length),
  }));
}

/**
 * Groups blocks cleanly into the 4 canonical sermon outline sections.
 */
export function groupBlocksBySection(
  blocks: SermonBlock[]
): Record<SermonSectionZone, SermonBlock[]> {
  const normalized = normalizeOutlineBlocks(blocks);
  const grouped: Record<SermonSectionZone, SermonBlock[]> = {
    introduction: [],
    main_body: [],
    illustrations: [],
    conclusion: [],
  };

  for (const block of normalized) {
    const zone = block.section ?? 'main_body';
    grouped[zone].push(block);
  }

  return grouped;
}

/**
 * Flattens the 4 structured sections back into a single ordered SermonBlock[] array
 * (Introduction -> Main Body Points -> Illustrations -> Conclusion).
 */
export function flattenGroupedSections(
  grouped: Record<SermonSectionZone, SermonBlock[]>
): SermonBlock[] {
  return OUTLINE_SECTION_ORDER.flatMap((zone) =>
    grouped[zone].map((b) => ({
      ...b,
      section: zone,
    }))
  );
}

/**
 * Moves an existing block to a target section and position (before/after a specific target block,
 * or appended to the end of the target section when targetBlockId is omitted).
 */
export function moveOutlineBlock(
  blocks: SermonBlock[],
  draggedBlockId: string,
  targetSection: SermonSectionZone,
  targetBlockId?: string | null,
  position: 'before' | 'after' = 'before'
): SermonBlock[] {
  const normalized = normalizeOutlineBlocks(blocks);
  const dragged = normalized.find((b) => b.id === draggedBlockId);
  if (!dragged) return normalized;

  if (targetBlockId && targetBlockId === draggedBlockId) {
    return normalized;
  }

  const grouped = groupBlocksBySection(normalized.filter((b) => b.id !== draggedBlockId));
  const updatedBlock: SermonBlock = { ...dragged, section: targetSection };
  const destList = [...grouped[targetSection]];

  if (targetBlockId) {
    const targetIdx = destList.findIndex((b) => b.id === targetBlockId);
    if (targetIdx >= 0) {
      const insertAt = position === 'after' ? targetIdx + 1 : targetIdx;
      destList.splice(insertAt, 0, updatedBlock);
    } else {
      destList.push(updatedBlock);
    }
  } else {
    destList.push(updatedBlock);
  }

  grouped[targetSection] = destList;
  return flattenGroupedSections(grouped);
}

/**
 * Inserts a brand-new block created from a palette template into a target section
 * (optionally before/after a target block).
 */
export function insertPaletteBlock(
  blocks: SermonBlock[],
  template: PaletteBlockTemplate,
  targetSection: SermonSectionZone,
  primaryText: VerseRef,
  targetBlockId?: string | null,
  position: 'before' | 'after' = 'after'
): { blocks: SermonBlock[]; createdBlock: SermonBlock } {
  const createdBlock: SermonBlock = {
    id: makeBlockId(),
    type: template.type,
    section: targetSection,
    label: template.label,
    ...(template.type === 'scripture'
      ? { verseRef: { ...primaryText } }
      : { content: '' }),
    durationMinutes: template.defaultMinutes,
    ...(template.type === 'application'
      ? { emphasis: 'rose' as const }
      : template.type === 'scripture'
        ? { emphasis: 'amber' as const }
        : template.type === 'note'
          ? { emphasis: 'sage' as const }
          : {}),
  };

  const grouped = groupBlocksBySection(blocks);
  const destList = [...grouped[targetSection]];

  if (targetBlockId) {
    const targetIdx = destList.findIndex((b) => b.id === targetBlockId);
    if (targetIdx >= 0) {
      const insertAt = position === 'after' ? targetIdx + 1 : targetIdx;
      destList.splice(insertAt, 0, createdBlock);
    } else {
      destList.push(createdBlock);
    }
  } else {
    destList.push(createdBlock);
  }

  grouped[targetSection] = destList;
  return {
    blocks: flattenGroupedSections(grouped),
    createdBlock,
  };
}

/**
 * Nudges a block up or down within its current section (accessible keyboard/button reorder).
 */
export function nudgeBlockInSection(
  blocks: SermonBlock[],
  blockId: string,
  direction: -1 | 1
): SermonBlock[] {
  const grouped = groupBlocksBySection(blocks);
  for (const zone of OUTLINE_SECTION_ORDER) {
    const list = grouped[zone];
    const idx = list.findIndex((b) => b.id === blockId);
    if (idx === -1) continue;
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= list.length) return flattenGroupedSections(grouped);
    const reordered = [...list];
    const [item] = reordered.splice(idx, 1);
    reordered.splice(nextIdx, 0, item);
    grouped[zone] = reordered;
    return flattenGroupedSections(grouped);
  }
  return normalizeOutlineBlocks(blocks);
}

/**
 * Duplicates an existing block immediately after itself inside the same section.
 */
export function duplicateOutlineBlock(blocks: SermonBlock[], blockId: string): SermonBlock[] {
  const grouped = groupBlocksBySection(blocks);
  for (const zone of OUTLINE_SECTION_ORDER) {
    const list = grouped[zone];
    const idx = list.findIndex((b) => b.id === blockId);
    if (idx === -1) continue;
    const orig = list[idx];
    const copy: SermonBlock = {
      ...orig,
      id: makeBlockId(),
      label: orig.label ? `${orig.label} (Copy)` : 'Copy',
      ...(orig.verseRef ? { verseRef: { ...orig.verseRef } } : {}),
    };
    const next = [...list];
    next.splice(idx + 1, 0, copy);
    grouped[zone] = next;
    return flattenGroupedSections(grouped);
  }
  return normalizeOutlineBlocks(blocks);
}

export interface SectionPacingSummary {
  section: SermonSectionZone;
  title: string;
  blockCount: number;
  minutes: number;
  percentOfTotal: number;
}

export function computeOutlinePacing(
  blocks: SermonBlock[],
  targetMinutes: number
): {
  totalMinutes: number;
  targetMinutes: number;
  deltaMinutes: number;
  sections: SectionPacingSummary[];
} {
  const grouped = groupBlocksBySection(blocks);
  const rawTotals = OUTLINE_SECTIONS.map((meta) => {
    const list = grouped[meta.id];
    const minutes = list.reduce((sum, b) => sum + (b.durationMinutes ?? 0), 0);
    return {
      section: meta.id,
      title: meta.shortTitle,
      blockCount: list.length,
      minutes,
    };
  });

  const totalMinutes = rawTotals.reduce((acc, s) => acc + s.minutes, 0);
  const denominator = Math.max(1, totalMinutes);

  return {
    totalMinutes,
    targetMinutes,
    deltaMinutes: totalMinutes - targetMinutes,
    sections: rawTotals.map((s) => ({
      ...s,
      percentOfTotal: Math.round((s.minutes / denominator) * 100),
    })),
  };
}
