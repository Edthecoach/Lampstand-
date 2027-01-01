import type {
  PulpitHighlightColor,
  Sermon,
  SermonBlock,
  SermonSectionZone,
  VerseRef,
} from '../../core/types/models';

const VALID_BLOCK_TYPES = new Set<SermonBlock['type']>([
  'heading',
  'point',
  'scripture',
  'illustration',
  'application',
  'note',
]);

const VALID_SECTIONS = new Set<SermonSectionZone>([
  'introduction',
  'main_body',
  'illustrations',
  'conclusion',
]);

const VALID_EMPHASIS = new Set<PulpitHighlightColor>(['amber', 'sage', 'rose']);

export const VALID_STATUSES = new Set<Sermon['status']>([
  'idea',
  'outlining',
  'drafting',
  'ready',
  'preached',
]);

export interface UpdateSermonPatch {
  title: string;
  subtitle?: string;
  seriesId?: string;
  seriesTitle?: string;
  preachDate?: string;
  location?: string;
  speakerName?: string;
  primaryText: VerseRef;
  supportingTexts: VerseRef[];
  bigIdea: string;
  topics: string[];
  status: Sermon['status'];
  blocks: SermonBlock[];
  estimatedMinutes?: number;
}

export interface CreateSermonOp {
  type: 'create';
  sermonId: string;
  sermon: Sermon;
}

export interface UpdateSermonOp {
  type: 'update';
  sermonId: string;
  patch: UpdateSermonPatch;
  updatedAt: string;
}

export interface DeleteSermonOp {
  type: 'delete';
  sermonId: string;
}

export type PendingSermonOp = CreateSermonOp | UpdateSermonOp | DeleteSermonOp;

export function makeSermonId(): string {
  return `sm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function makeBlockId(): string {
  return `sb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function cleanVerseRef(ref: VerseRef): VerseRef {
  const start = Math.max(1, Math.min(176, Math.floor(ref.verseStart || 1)));
  return {
    bookId:
      (ref.bookId || 'JHN')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 10) || 'JHN',
    chapter: Math.max(1, Math.min(150, Math.floor(ref.chapter || 1))),
    verseStart: start,
    ...(ref.verseEnd && ref.verseEnd > start
      ? { verseEnd: Math.min(176, Math.floor(ref.verseEnd)) }
      : {}),
    ...(ref.translationId ? { translationId: ref.translationId } : {}),
  };
}

export function sanitizeTopics(raw: string[]): string[] {
  return Array.from(
    new Set(
      raw
        .map((t) => t.trim().toLowerCase().replace(/^#+/, '').slice(0, 40))
        .filter((t) => t.length > 0)
    )
  ).slice(0, 10);
}

export function sanitizePreachDate(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : '';
}

export function sanitizeBlocks(blocks: SermonBlock[]): SermonBlock[] {
  return blocks.slice(0, 60).map((b) => {
    const cleanId =
      (b.id || makeBlockId())
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 64) || makeBlockId();
    const out: SermonBlock = {
      id: cleanId,
      type: VALID_BLOCK_TYPES.has(b.type) ? b.type : 'point',
    };
    if (b.section && VALID_SECTIONS.has(b.section)) {
      out.section = b.section;
    }
    if (b.label?.trim()) out.label = b.label.trim().slice(0, 100);
    if (b.content !== undefined) out.content = b.content.slice(0, 6000);
    if (b.verseRef) out.verseRef = cleanVerseRef(b.verseRef);
    if (b.durationMinutes !== undefined && Number.isFinite(b.durationMinutes)) {
      out.durationMinutes = Math.max(1, Math.min(60, Math.floor(b.durationMinutes)));
    }
    if (b.emphasis && VALID_EMPHASIS.has(b.emphasis)) {
      out.emphasis = b.emphasis;
    }
    return out;
  });
}

export function sanitizePatch(patch: UpdateSermonPatch): UpdateSermonPatch {
  const cleanSeriesId = patch.seriesId
    ? patch.seriesId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128)
    : undefined;
  return {
    title: patch.title.trim().slice(0, 160) || 'Untitled Sermon',
    subtitle: (patch.subtitle ?? '').trim().slice(0, 200),
    ...(cleanSeriesId ? { seriesId: cleanSeriesId } : {}),
    seriesTitle: (patch.seriesTitle ?? '').trim().slice(0, 120),
    preachDate: sanitizePreachDate(patch.preachDate),
    location: (patch.location ?? '').trim().slice(0, 120),
    speakerName: (patch.speakerName ?? '').trim().slice(0, 120),
    primaryText: cleanVerseRef(patch.primaryText),
    supportingTexts: (patch.supportingTexts ?? []).slice(0, 12).map(cleanVerseRef),
    bigIdea: (patch.bigIdea ?? '').trim().slice(0, 600),
    topics: sanitizeTopics(patch.topics ?? []),
    status: VALID_STATUSES.has(patch.status) ? patch.status : 'drafting',
    blocks: sanitizeBlocks(patch.blocks ?? []),
    estimatedMinutes: Math.max(5, Math.min(120, Math.floor(patch.estimatedMinutes ?? 30))),
  };
}

export function applyQueueToSermons(base: Sermon[], queue: PendingSermonOp[]): Sermon[] {
  const byId = new Map<string, Sermon>();
  for (const s of base) byId.set(s.id, s);

  for (const op of queue) {
    if (op.type === 'create') {
      byId.set(op.sermonId, op.sermon);
    } else if (op.type === 'update') {
      const existing = byId.get(op.sermonId);
      if (existing) {
        byId.set(op.sermonId, {
          ...existing,
          ...op.patch,
          updatedAt: op.updatedAt,
        });
      }
    } else if (op.type === 'delete') {
      byId.delete(op.sermonId);
    }
  }

  return Array.from(byId.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function enqueueCoalescedOp(
  queue: PendingSermonOp[],
  nextOp: PendingSermonOp
): PendingSermonOp[] {
  const copy = [...queue];

  if (nextOp.type === 'create') return [...copy, nextOp];

  if (nextOp.type === 'update') {
    const createIdx = copy.findIndex((o) => o.type === 'create' && o.sermonId === nextOp.sermonId);
    if (createIdx >= 0) {
      const createOp = copy[createIdx] as CreateSermonOp;
      copy[createIdx] = {
        type: 'create',
        sermonId: createOp.sermonId,
        sermon: {
          ...createOp.sermon,
          ...nextOp.patch,
          updatedAt: nextOp.updatedAt,
        },
      };
      return copy;
    }
    const updateIdx = copy.findIndex((o) => o.type === 'update' && o.sermonId === nextOp.sermonId);
    if (updateIdx >= 0) {
      copy[updateIdx] = nextOp;
      return copy;
    }
    return [...copy, nextOp];
  }

  const createIdx = copy.findIndex((o) => o.type === 'create' && o.sermonId === nextOp.sermonId);
  if (createIdx >= 0) {
    return copy.filter((o) => o.sermonId !== nextOp.sermonId);
  }
  return [...copy.filter((o) => o.sermonId !== nextOp.sermonId), nextOp];
}
