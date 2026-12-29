import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FULL_CANON_BOOKS, CANON_CHAPTER_COUNTS } from '../src/core/scripture/data/bibleCanon.ts';
import { FullBibleAdapter } from '../src/core/scripture/adapters/fullBibleAdapter.ts';
import { parseScriptureReference } from '../src/core/scripture/referenceParser.ts';

describe('Full 66-Book Bible Catalog & Adapter', () => {
  const adapter = new FullBibleAdapter();

  it('exposes all 66 canonical books (39 OT, 27 NT) totaling exactly 1,189 chapters', () => {
    const books = adapter.getBooks();
    assert.equal(books.length, 66);
    assert.equal(books.filter((b) => b.testament === 'OT').length, 39);
    assert.equal(books.filter((b) => b.testament === 'NT').length, 27);

    const totalChapters = books.reduce((sum, b) => sum + b.availableChapters.length, 0);
    assert.equal(totalChapters, 1189);
    assert.equal(CANON_CHAPTER_COUNTS.GEN, 50);
    assert.equal(CANON_CHAPTER_COUNTS.PSA, 150);
    assert.equal(CANON_CHAPTER_COUNTS.REV, 22);
    assert.equal(CANON_CHAPTER_COUNTS.OBA, 1);
    assert.equal(CANON_CHAPTER_COUNTS.JUD, 1);
  });

  it('falls back gracefully to bundled starter chapters offline across WEB, KJV, and BSB', async () => {
    const gen1 = await adapter.getChapter('WEB', 'GEN', 1);
    assert.ok(gen1 && gen1.verses.length >= 10);
    const ps23 = await adapter.getChapter('KJV', 'PSA', 23);
    assert.ok(ps23 && ps23.verses.length === 6);
    const jhn3 = await adapter.getChapter('BSB', 'JHN', 3);
    assert.ok(jhn3 && jhn3.verses.length >= 21);

    // Out-of-range chapter returns null safely
    assert.equal(await adapter.getChapter('WEB', 'GEN', 99), null);
  });

  it('parses references across all 66 books including multi-word and numbered books', () => {
    const cases: [string, string, number, number | undefined][] = [
      ['Exodus 14:14', 'EXO', 14, 14],
      ['1 Sam 16:7', '1SA', 16, 7],
      ['Song of Solomon 2:1', 'SNG', 2, 1],
      ['Isa 53:5', 'ISA', 53, 5],
      ['Obadiah 1', 'OBA', 1, undefined],
      ['Philemon 1:4', 'PHM', 1, 4],
      ['Rev 21:4-5', 'REV', 21, 4],
    ];

    for (const [query, expectedBook, expectedCh, expectedVerse] of cases) {
      const parsed = parseScriptureReference(query, FULL_CANON_BOOKS, 'WEB');
      assert.ok(parsed, `Expected reference to parse: ${query}`);
      assert.equal(parsed.book.id, expectedBook);
      assert.equal(parsed.chapter, expectedCh);
      assert.equal(parsed.verseStart, expectedVerse);
    }

    // Reject invalid chapter counts cleanly
    assert.equal(parseScriptureReference('Jude 2:1', FULL_CANON_BOOKS), null);
    assert.equal(parseScriptureReference('Psalms 151:1', FULL_CANON_BOOKS), null);
  });
});
