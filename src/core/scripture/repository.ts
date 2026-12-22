import type { BibleBook, Translation, TranslationId, Verse, VerseRef } from '../types/models';

export interface ChapterData {
  translation: Translation;
  book: BibleBook;
  chapter: number;
  verses: Verse[];
}

export interface ScriptureSearchHit {
  verse: Verse;
  book: BibleBook;
}

/**
 * Swappable Scripture Data Layer Contract.
 * Swap adapters (local public-domain JSON, IndexedDB cache, or open Bible API)
 * without changing any feature or UI code.
 * Scripture text MUST come strictly from public-domain / openly licensed sources.
 */
export interface ScriptureRepository {
  getTranslations(): Translation[];
  getTranslation(id: TranslationId): Translation | undefined;
  getBooks(): BibleBook[];
  getBook(bookId: string): BibleBook | undefined;
  getChapter(translationId: TranslationId, bookId: string, chapter: number): Promise<ChapterData | null>;
  getVerseRange(ref: VerseRef, fallbackTranslationId?: TranslationId): Promise<Verse[]>;
  searchScripture(query: string, translationId: TranslationId, maxResults?: number): Promise<ScriptureSearchHit[]>;
}
