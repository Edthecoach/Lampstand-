import type { BibleBook, Translation, TranslationId, Verse, VerseRef } from '../../types/models';
import {
  PUBLIC_DOMAIN_TRANSLATIONS,
  STARTER_BOOKS,
  STARTER_CHAPTERS,
} from '../data/starterScripture';
import type { ChapterData, ScriptureRepository, ScriptureSearchHit } from '../repository';

/**
 * Local public-domain adapter (WEB, KJV, BSB).
 * Implements ScriptureRepository so a remote/IndexedDB/full-Bible JSON adapter
 * can replace this file later with zero changes to UI components.
 */
export class LocalPublicDomainAdapter implements ScriptureRepository {
  private readonly translationsMap = new Map<TranslationId, Translation>(
    PUBLIC_DOMAIN_TRANSLATIONS.map((t) => [t.id, t])
  );

  private readonly booksMap = new Map<string, BibleBook>(
    STARTER_BOOKS.map((b) => [b.id, b])
  );

  getTranslations(): Translation[] {
    return PUBLIC_DOMAIN_TRANSLATIONS;
  }

  getTranslation(id: TranslationId): Translation | undefined {
    return this.translationsMap.get(id);
  }

  getBooks(): BibleBook[] {
    return STARTER_BOOKS;
  }

  getBook(bookId: string): BibleBook | undefined {
    return this.booksMap.get(bookId);
  }

  async getChapter(
    translationId: TranslationId,
    bookId: string,
    chapter: number
  ): Promise<ChapterData | null> {
    const translation = this.translationsMap.get(translationId);
    const book = this.booksMap.get(bookId);
    const entry = STARTER_CHAPTERS[`${bookId}.${chapter}`];
    if (!translation || !book || !entry) return null;

    const rawVerses = entry.verses[translationId];
    if (!rawVerses) return null;

    const verses: Verse[] = rawVerses.map((text, idx) => {
      const verseNumber = idx + 1;
      return {
        id: `${translationId}:${bookId}.${chapter}.${verseNumber}`,
        translationId,
        bookId,
        bookName: book.name,
        testament: book.testament,
        chapter,
        verse: verseNumber,
        text,
        heading: verseNumber === 1 ? entry.heading : undefined,
      };
    });

    return {
      translation,
      book,
      chapter,
      verses,
    };
  }

  async getVerseRange(
    ref: VerseRef,
    fallbackTranslationId: TranslationId = 'WEB'
  ): Promise<Verse[]> {
    const translationId = ref.translationId ?? fallbackTranslationId;
    const chapterData = await this.getChapter(translationId, ref.bookId, ref.chapter);
    if (!chapterData) return [];

    const start = Math.max(1, ref.verseStart);
    const end = ref.verseEnd ? Math.max(start, ref.verseEnd) : start;
    return chapterData.verses.filter((v) => v.verse >= start && v.verse <= end);
  }

  async searchScripture(
    query: string,
    translationId: TranslationId,
    maxResults = 30
  ): Promise<ScriptureSearchHit[]> {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];

    const hits: ScriptureSearchHit[] = [];

    for (const book of STARTER_BOOKS) {
      for (const chapterNum of book.availableChapters) {
        const chapterData = await this.getChapter(translationId, book.id, chapterNum);
        if (!chapterData) continue;

        for (const verse of chapterData.verses) {
          if (verse.text.toLowerCase().includes(normalized)) {
            hits.push({ verse, book });
            if (hits.length >= maxResults) return hits;
          }
        }
      }
    }

    return hits;
  }
}
