import type { BibleBook, TranslationId, VerseRef } from '../types/models';

const BOOK_ALIASES: Record<string, string> = {
  gen: 'GEN',
  ge: 'GEN',
  genesis: 'GEN',
  ps: 'PSA',
  psa: 'PSA',
  psalm: 'PSA',
  psalms: 'PSA',
  mat: 'MAT',
  matt: 'MAT',
  mt: 'MAT',
  matthew: 'MAT',
  jn: 'JHN',
  jhn: 'JHN',
  joh: 'JHN',
  john: 'JHN',
  rom: 'ROM',
  ro: 'ROM',
  romans: 'ROM',
  '1co': '1CO',
  '1cor': '1CO',
  '1 cor': '1CO',
  '1 corinthians': '1CO',
  'first corinthians': '1CO',
  php: 'PHP',
  phil: 'PHP',
  philippians: 'PHP',
};

export interface ParsedScriptureRef {
  book: BibleBook;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
  ref: VerseRef;
  isChapterOnly: boolean;
}

/**
 * Parses human Scripture references like:
 * - "John 3:16-18"
 * - "Jn 3:16"
 * - "Psalm 23"
 * - "1 Cor 13:4-7"
 * - "Matt 5:15"
 */
export function parseScriptureReference(
  rawQuery: string,
  books: BibleBook[],
  translationId?: TranslationId
): ParsedScriptureRef | null {
  const cleaned = rawQuery.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  // Match: <book name (optional leading 1/2/3)> <chapter>[:<verseStart>[-<verseEnd>]]
  const match = cleaned.match(/^((?:[1-3]\s*)?[a-zA-Z]+(?:\s+[a-zA-Z]+)?)\s+(\d+)(?::(\d+)(?:\s*[-–—]\s*(\d+))?)?$/);
  if (!match) return null;

  const rawBook = match[1].toLowerCase().replace(/\./g, '').trim();
  const chapter = Number(match[2]);
  const verseStart = match[3] ? Number(match[3]) : undefined;
  const verseEnd = match[4] ? Number(match[4]) : undefined;

  if (!Number.isInteger(chapter) || chapter < 1) return null;

  let resolvedBookId = BOOK_ALIASES[rawBook];
  if (!resolvedBookId) {
    // Fallback prefix match against loaded books from ScriptureRepository
    const found = books.find(
      (b) =>
        b.name.toLowerCase() === rawBook ||
        b.shortName.toLowerCase() === rawBook ||
        b.id.toLowerCase() === rawBook ||
        b.name.toLowerCase().startsWith(rawBook)
    );
    if (found) resolvedBookId = found.id;
  }

  if (!resolvedBookId) return null;

  const book = books.find((b) => b.id === resolvedBookId);
  if (!book || !book.availableChapters.includes(chapter)) return null;

  const start = verseStart && verseStart >= 1 ? verseStart : 1;
  const end = verseEnd && verseEnd >= start ? verseEnd : undefined;

  return {
    book,
    chapter,
    verseStart,
    verseEnd: end,
    isChapterOnly: verseStart === undefined,
    ref: {
      bookId: book.id,
      chapter,
      verseStart: start,
      ...(end ? { verseEnd: end } : {}),
      ...(translationId ? { translationId } : {}),
    },
  };
}
