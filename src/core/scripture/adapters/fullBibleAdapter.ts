import type { BibleBook, Translation, TranslationId, Verse, VerseRef } from '../../types/models';
import { FULL_CANON_BOOKS } from '../data/bibleCanon';
import {
  PUBLIC_DOMAIN_TRANSLATIONS,
  STARTER_CHAPTERS,
} from '../data/starterScripture';
import type { ChapterData, ScriptureRepository, ScriptureSearchHit } from '../repository';

interface CachedChapterRecord {
  key: string;
  translationId: TranslationId;
  bookId: string;
  chapter: number;
  verses: { verse: number; text: string; heading?: string }[];
  cachedAt: number;
}

const IDB_NAME = 'lampstand_scripture_cache_v1';
const IDB_STORE = 'chapters';
const MEMORY_CACHE_LIMIT = 200;

function openScriptureCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readIdbChapter(key: string): Promise<CachedChapterRecord | null> {
  const db = await openScriptureCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as CachedChapterRecord | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIdbChapter(record: CachedChapterRecord): Promise<void> {
  const db = await openScriptureCacheDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function listIdbChaptersForTranslation(
  translationId: TranslationId
): Promise<CachedChapterRecord[]> {
  const db = await openScriptureCacheDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => {
        const all = (req.result as CachedChapterRecord[] | undefined) ?? [];
        resolve(all.filter((r) => r.translationId === translationId));
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

/**
 * Full 66-book (1,189-chapter) public-domain Bible adapter (WEB, KJV, BSB).
 *
 * Resolution order:
 * 1. Instant in-memory LRU cache
 * 2. Instant bundled offline starter chapters (12 core passages)
 * 3. Persistent browser IndexedDB cache (previously read chapters work 100% offline)
 * 4. Same-origin server proxy `/api/scripture/:translation/:bookId/:chapter`
 */
export class FullBibleAdapter implements ScriptureRepository {
  private readonly translationsMap = new Map<TranslationId, Translation>(
    PUBLIC_DOMAIN_TRANSLATIONS.map((t) => [t.id, t])
  );

  private readonly booksMap = new Map<string, BibleBook>(
    FULL_CANON_BOOKS.map((b) => [b.id, b])
  );

  private readonly memoryCache = new Map<string, ChapterData>();
  private readonly inFlight = new Map<string, Promise<ChapterData | null>>();

  getTranslations(): Translation[] {
    return PUBLIC_DOMAIN_TRANSLATIONS;
  }

  getTranslation(id: TranslationId): Translation | undefined {
    return this.translationsMap.get(id);
  }

  getBooks(): BibleBook[] {
    return FULL_CANON_BOOKS;
  }

  getBook(bookId: string): BibleBook | undefined {
    return this.booksMap.get(bookId);
  }

  private putMemory(cacheKey: string, data: ChapterData): void {
    if (this.memoryCache.size >= MEMORY_CACHE_LIMIT) {
      const oldestKey = this.memoryCache.keys().next().value;
      if (oldestKey) this.memoryCache.delete(oldestKey);
    }
    this.memoryCache.set(cacheKey, data);
  }

  private buildChapterData(
    translation: Translation,
    book: BibleBook,
    chapter: number,
    rawVerses: { verse: number; text: string; heading?: string }[]
  ): ChapterData {
    const verses: Verse[] = rawVerses.map((v) => ({
      id: `${translation.id}:${book.id}.${chapter}.${v.verse}`,
      translationId: translation.id,
      bookId: book.id,
      bookName: book.name,
      testament: book.testament,
      chapter,
      verse: v.verse,
      text: v.text,
      ...(v.heading ? { heading: v.heading } : {}),
    }));

    return {
      translation,
      book,
      chapter,
      verses,
    };
  }

  private getStarterChapter(
    translation: Translation,
    book: BibleBook,
    chapter: number
  ): ChapterData | null {
    const entry = STARTER_CHAPTERS[`${book.id}.${chapter}`];
    if (!entry) return null;
    const rawList = entry.verses[translation.id];
    if (!rawList) return null;

    return this.buildChapterData(
      translation,
      book,
      chapter,
      rawList.map((text, idx) => ({
        verse: idx + 1,
        text,
        heading: idx === 0 ? entry.heading : undefined,
      }))
    );
  }

  async getChapter(
    translationId: TranslationId,
    bookId: string,
    chapter: number
  ): Promise<ChapterData | null> {
    const translation = this.translationsMap.get(translationId);
    const book = this.booksMap.get(bookId);
    if (!translation || !book || !book.availableChapters.includes(chapter)) {
      return null;
    }

    const cacheKey = `${translationId}:${bookId}.${chapter}`;

    // 1. In-memory cache (full chapter)
    const memHit = this.memoryCache.get(cacheKey);
    if (memHit) return memHit;

    // Deduplicate concurrent fetches for the exact same chapter
    const pending = this.inFlight.get(cacheKey);
    if (pending) return pending;

    const loadPromise = (async (): Promise<ChapterData | null> => {
      try {
        // 2. Persistent offline IndexedDB cache (full chapter previously read)
        const idbHit = await readIdbChapter(cacheKey);
        if (idbHit && Array.isArray(idbHit.verses) && idbHit.verses.length > 0) {
          const hydrated = this.buildChapterData(translation, book, chapter, idbHit.verses);
          this.putMemory(cacheKey, hydrated);
          return hydrated;
        }

        // 3. Server-side public-domain Scripture proxy (full canonical chapter)
        if (typeof fetch !== 'undefined' && typeof window !== 'undefined') {
          const resp = await fetch(
            `/api/scripture/${encodeURIComponent(translationId)}/${encodeURIComponent(bookId)}/${chapter}`,
            { headers: { Accept: 'application/json' } }
          );
          if (resp.ok) {
            const payload = (await resp.json()) as {
              verses?: { verse: number; text: string; heading?: string }[];
            };
            if (Array.isArray(payload.verses) && payload.verses.length > 0) {
              const chapterData = this.buildChapterData(translation, book, chapter, payload.verses);
              this.putMemory(cacheKey, chapterData);
              void writeIdbChapter({
                key: cacheKey,
                translationId,
                bookId,
                chapter,
                verses: payload.verses,
                cachedAt: Date.now(),
              });
              return chapterData;
            }
          }
        }
      } catch {
        // Fall through to bundled offline starter fallback below
      } finally {
        this.inFlight.delete(cacheKey);
      }

      // 4. Graceful offline fallback to bundled starter chapters
      const starterHit = this.getStarterChapter(translation, book, chapter);
      if (starterHit) {
        return starterHit;
      }
      return null;
    })();

    this.inFlight.set(cacheKey, loadPromise);
    return loadPromise;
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

    const translation = this.translationsMap.get(translationId);
    if (!translation) return [];

    const hits: ScriptureSearchHit[] = [];
    const seenVerseIds = new Set<string>();

    const scanChapter = (chapterData: ChapterData) => {
      for (const verse of chapterData.verses) {
        if (seenVerseIds.has(verse.id)) continue;
        if (verse.text.toLowerCase().includes(normalized)) {
          seenVerseIds.add(verse.id);
          hits.push({ verse, book: chapterData.book });
          if (hits.length >= maxResults) return true;
        }
      }
      return false;
    };

    // 1. Scan bundled offline starter chapters first (instant)
    for (const key of Object.keys(STARTER_CHAPTERS)) {
      const [bookId, chStr] = key.split('.');
      const chapterNum = Number(chStr);
      const book = this.booksMap.get(bookId);
      if (!book) continue;
      const chapterData = this.getStarterChapter(translation, book, chapterNum);
      if (chapterData && scanChapter(chapterData)) return hits;
    }

    // 2. Scan any chapters cached in memory this session
    for (const [key, chapterData] of this.memoryCache.entries()) {
      if (!key.startsWith(`${translationId}:`)) continue;
      if (scanChapter(chapterData)) return hits;
    }

    // 3. Scan any additional chapters cached in IndexedDB from prior reading
    const cachedRecords = await listIdbChaptersForTranslation(translationId);
    for (const rec of cachedRecords) {
      const book = this.booksMap.get(rec.bookId);
      if (!book) continue;
      const chapterData = this.buildChapterData(translation, book, rec.chapter, rec.verses);
      if (scanChapter(chapterData)) return hits;
    }

    return hits;
  }
}
