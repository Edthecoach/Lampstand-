import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getScriptureRepository,
  setScriptureRepository,
  type ScriptureRepository,
} from '../src/core/scripture/index.ts';
import { LocalPublicDomainAdapter } from '../src/core/scripture/adapters/localPublicDomainAdapter.ts';

describe('Scripture Data Layer (ScriptureRepository)', () => {
  const repo = new LocalPublicDomainAdapter();

  it('exposes the public-domain WEB, KJV, and BSB translations with attribution', () => {
    const translations = repo.getTranslations();
    const ids = translations.map((t) => t.id);
    assert.deepEqual(ids, ['WEB', 'KJV', 'BSB']);
    for (const t of translations) {
      assert.ok(t.name.length > 0);
      assert.ok(t.license.length > 0);
      assert.ok(t.attribution.length > 0);
    }
    assert.equal(repo.getTranslation('WEB')?.abbreviation, 'WEB');
  });

  it('returns the canonical book catalog and resolves individual books by ID', () => {
    const books = repo.getBooks();
    assert.ok(books.length >= 6);
    const john = repo.getBook('JHN');
    assert.ok(john);
    assert.equal(john.name, 'John');
    assert.equal(john.testament, 'NT');
    assert.ok(john.availableChapters.includes(3));
    assert.equal(repo.getBook('NO_SUCH_BOOK'), undefined);
  });

  it('loads verbatim chapter verses across WEB, KJV, and BSB with canonical IDs', async () => {
    const webJohn3 = await repo.getChapter('WEB', 'JHN', 3);
    const kjvJohn3 = await repo.getChapter('KJV', 'JHN', 3);
    const bsbJohn3 = await repo.getChapter('BSB', 'JHN', 3);

    assert.ok(webJohn3);
    assert.ok(kjvJohn3);
    assert.ok(bsbJohn3);

    assert.equal(webJohn3.book.id, 'JHN');
    assert.equal(webJohn3.chapter, 3);
    assert.ok(webJohn3.verses.length >= 18);

    const web316 = webJohn3.verses.find((v) => v.verse === 16);
    const kjv316 = kjvJohn3.verses.find((v) => v.verse === 16);
    const bsb316 = bsbJohn3.verses.find((v) => v.verse === 16);

    assert.equal(web316?.id, 'WEB:JHN.3.16');
    assert.ok(web316?.text.toLowerCase().includes('god so loved the world'));
    assert.ok(kjv316?.text.toLowerCase().includes('begotten son'));
    assert.ok(bsb316?.text.toLowerCase().includes('god so loved the world'));
  });

  it('returns exact inclusive verse ranges and falls back cleanly for missing chapters', async () => {
    const range = await repo.getVerseRange(
      { bookId: 'JHN', chapter: 3, verseStart: 16, verseEnd: 18 },
      'WEB'
    );
    assert.equal(range.length, 3);
    assert.deepEqual(
      range.map((v) => v.verse),
      [16, 17, 18]
    );

    const single = await repo.getVerseRange(
      { bookId: 'PSA', chapter: 23, verseStart: 1, translationId: 'KJV' },
      'WEB'
    );
    assert.equal(single.length, 1);
    assert.equal(single[0].translationId, 'KJV');
    assert.ok(single[0].text.toLowerCase().includes('shepherd'));

    assert.equal(await repo.getChapter('WEB', 'JHN', 99), null);
    assert.deepEqual(
      await repo.getVerseRange({ bookId: 'JHN', chapter: 99, verseStart: 1 }, 'WEB'),
      []
    );
  });

  it('supports swapping the active ScriptureRepository implementation at runtime', async () => {
    const original = getScriptureRepository();
    const customRepo: ScriptureRepository = {
      getTranslations: () => original.getTranslations(),
      getTranslation: (id) => original.getTranslation(id),
      getBooks: () => original.getBooks(),
      getBook: (id) => original.getBook(id),
      getChapter: async () => null,
      getVerseRange: async () => [],
      searchScripture: async () => [],
    };

    try {
      setScriptureRepository(customRepo);
      assert.equal(getScriptureRepository(), customRepo);
      assert.equal(await getScriptureRepository().getChapter('WEB', 'JHN', 3), null);
    } finally {
      setScriptureRepository(original);
    }
    assert.ok(await getScriptureRepository().getChapter('WEB', 'JHN', 3));
  });
});
