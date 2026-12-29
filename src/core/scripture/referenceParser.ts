import type { BibleBook, TranslationId, VerseRef } from '../types/models';
import { CANON_BOOK_ALIASES } from './data/bibleCanon';

export interface ParsedScriptureRef {
  book: BibleBook;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
  ref: VerseRef;
  isChapterOnly: boolean;
}

/**
 * Parses human Scripture references across all 66 canonical books:
 * - "John 3:16-18"
 * - "Jn 3:16"
 * - "Psalm 23"
 * - "1 Cor 13:4-7"
 * - "Song of Solomon 2:1"
 */
export function parseScriptureReference(
  rawQuery: string,
  books: BibleBook[],
  translationId?: TranslationId
): ParsedScriptureRef | null {
  const cleaned = rawQuery.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  // Match: <book name (optional leading 1/2/3, up to 3 words)> <chapter>[:<verseStart>[-<verseEnd>]]
  const match = cleaned.match(
    /^((?:[1-3]\s*)?[a-zA-Z]+(?:\s+[a-zA-Z]+){0,2})\s+(\d+)(?::(\d+)(?:\s*[-–—]\s*(\d+))?)?$/
  );
  if (!match) return null;

  const rawBook = match[1].toLowerCase().replace(/\./g, '').trim();
  const chapter = Number(match[2]);
  const verseStart = match[3] ? Number(match[3]) : undefined;
  const verseEnd = match[4] ? Number(match[4]) : undefined;

  if (!Number.isInteger(chapter) || chapter < 1) return null;

  let resolvedBookId = CANON_BOOK_ALIASES[rawBook];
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
