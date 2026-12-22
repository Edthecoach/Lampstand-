import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LocalPublicDomainAdapter } from '../src/core/scripture/adapters/localPublicDomainAdapter.ts';
import { parseScriptureReference } from '../src/core/scripture/referenceParser.ts';

describe('Scripture Full-Text Search & Reference Parsing', () => {
  const repo = new LocalPublicDomainAdapter();
  const books = repo.getBooks();

  it('finds matching verses for single words and phrases case-insensitively', async () => {
    const phraseHits = await repo.searchScripture('loved the world', 'WEB');
    assert.ok(phraseHits.length >= 1);
    assert.ok(
      phraseHits.some(
        (h) => h.book.id === 'JHN' && h.verse.chapter === 3 && h.verse.verse === 16
      )
    );

    const upperHits = await repo.searchScripture('SHEPHERD', 'KJV');
    assert.ok(upperHits.length >= 1);
    assert.ok(upperHits.some((h) => h.book.id === 'PSA' && h.verse.chapter === 23));
  });

  it('respects maxResults cap and returns empty results for blank or unmatched queries', async () => {
    const capped = await repo.searchScripture('the', 'WEB', 5);
    assert.equal(capped.length, 5);

    assert.deepEqual(await repo.searchScripture('   ', 'WEB'), []);
    assert.deepEqual(await repo.searchScripture('zzznomatchzzz', 'WEB'), []);
  });

  it('parses canonical single-verse, verse-range, chapter-only, and numbered-book references', () => {
    const range = parseScriptureReference('John 3:16-18', books, 'WEB');
    assert.ok(range);
    assert.equal(range.book.id, 'JHN');
    assert.equal(range.chapter, 3);
    assert.equal(range.verseStart, 16);
    assert.equal(range.verseEnd, 18);
    assert.equal(range.isChapterOnly, false);
    assert.deepEqual(range.ref, {
      bookId: 'JHN',
      chapter: 3,
      verseStart: 16,
      verseEnd: 18,
      translationId: 'WEB',
    });

    const abbrev = parseScriptureReference('Jn 3:16', books);
    assert.ok(abbrev);
    assert.equal(abbrev.book.id, 'JHN');
    assert.equal(abbrev.verseStart, 16);
    assert.equal(abbrev.verseEnd, undefined);

    const chapterOnly = parseScriptureReference('Psalm 23', books);
    assert.ok(chapterOnly);
    assert.equal(chapterOnly.book.id, 'PSA');
    assert.equal(chapterOnly.chapter, 23);
    assert.equal(chapterOnly.isChapterOnly, true);
    assert.equal(chapterOnly.ref.verseStart, 1);

    const numbered = parseScriptureReference('1 Cor 13:4-7', books);
    assert.ok(numbered);
    assert.equal(numbered.book.id, '1CO');
    assert.equal(numbered.chapter, 13);
    assert.equal(numbered.verseStart, 4);
    assert.equal(numbered.verseEnd, 7);

    const enDash = parseScriptureReference('Matt 5:14–16', books);
    assert.ok(enDash);
    assert.equal(enDash.book.id, 'MAT');
    assert.equal(enDash.verseStart, 14);
    assert.equal(enDash.verseEnd, 16);
  });

  it('rejects malformed or unavailable chapter references cleanly', () => {
    assert.equal(parseScriptureReference('', books), null);
    assert.equal(parseScriptureReference('NotABook 1:1', books), null);
    assert.equal(parseScriptureReference('John 99:1', books), null);
    assert.equal(parseScriptureReference('just a search phrase', books), null);
  });
});
