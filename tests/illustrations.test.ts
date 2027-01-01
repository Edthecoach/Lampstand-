import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CURATED_ILLUSTRATIONS } from '../src/features/preach/curatedIllustrations';
import {
  buildSermonBlockFromIllustration,
  filterIllustrations,
  insertIllustrationIntoSermonBlocks,
  sanitizeIllustrationInput,
  VALID_ILLUSTRATION_CATEGORIES,
} from '../src/features/preach/illustrationHelpers';
import { getScriptureRepository } from '../src/core/scripture';
import type { Illustration, SermonBlock } from '../src/core/types/models';

describe('Illustration Library Curated Catalog & Helpers', () => {
  it('provides 12 curated starter illustrations with valid canonical VerseRefs', () => {
    const repo = getScriptureRepository();
    assert.equal(CURATED_ILLUSTRATIONS.length, 12);

    const ids = new Set<string>();
    for (const item of CURATED_ILLUSTRATIONS) {
      assert.ok(!ids.has(item.id), `Duplicate curated ID: ${item.id}`);
      ids.add(item.id);
      assert.ok(VALID_ILLUSTRATION_CATEGORIES.has(item.category));
      assert.ok(item.title.trim().length > 0);
      assert.ok(item.body.trim().length > 40);
      assert.ok(item.linkedVerseRefs.length >= 1);
      for (const ref of item.linkedVerseRefs) {
        const book = repo.getBook(ref.bookId);
        assert.ok(book, `Unknown bookId in curated illustration: ${ref.bookId}`);
        assert.ok(
          book.availableChapters.includes(ref.chapter),
          `Invalid chapter ${ref.chapter} for ${ref.bookId}`
        );
      }
    }
  });

  it('sanitizes illustration inputs strictly to blueprint limits', () => {
    const sanitized = sanitizeIllustrationInput({
      title: `  ${'A'.repeat(220)}  `,
      body: 'Body text here.',
      category: 'metaphor',
      sourceAttribution: '  Classic Source  ',
      tags: ['#Grace', 'grace', '  Faith ', '', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
      linkedVerseRefs: [
        { bookId: 'PSA', chapter: 23, verseStart: 1, verseEnd: 4 },
        { bookId: 'PSA', chapter: 23, verseStart: 1, verseEnd: 4 },
        { bookId: 'JHN', chapter: 10, verseStart: 11 },
      ],
    });

    assert.equal(sanitized.title.length, 160);
    assert.equal(sanitized.sourceAttribution, 'Classic Source');
    assert.equal(sanitized.tags.length, 10);
    assert.equal(sanitized.tags[0], 'grace');
    assert.equal(sanitized.tags[1], 'faith');
    assert.equal(sanitized.linkedVerseRefs.length, 2);
  });

  it('filters personal and curated illustrations by search query, category, source, and tag', () => {
    const personal: Illustration = {
      id: 'ill_personal_1',
      ownerId: 'user-1',
      title: 'My Workshop Bench',
      body: 'Sharpening a dull chisel takes patience and steady pressure.',
      category: 'personal',
      tags: ['patience', 'discipline'],
      linkedVerseRefs: [{ bookId: 'PRO', chapter: 27, verseStart: 17 }],
      createdAt: '2026-06-01T00:00:00.000Z',
      updatedAt: '2026-06-01T00:00:00.000Z',
    };

    const combined = [personal, ...CURATED_ILLUSTRATIONS];

    assert.equal(filterIllustrations(combined, { sourceFilter: 'personal' }).length, 1);
    assert.equal(filterIllustrations(combined, { sourceFilter: 'curated' }).length, 12);
    assert.equal(filterIllustrations(combined, { category: 'personal' }).length, 1);
    assert.equal(filterIllustrations(combined, { query: 'kintsugi' }).length, 1);
    assert.equal(filterIllustrations(combined, { query: 'proverbs 27' }).length, 1);
    assert.ok(filterIllustrations(combined, { tag: 'grace' }).length >= 3);
  });

  it('converts an illustration into a SermonBlock and inserts cleanly into a chosen outline section', () => {
    const sample = CURATED_ILLUSTRATIONS[0];
    const block = buildSermonBlockFromIllustration(sample, 'main_body');
    assert.equal(block.type, 'illustration');
    assert.equal(block.section, 'main_body');
    assert.equal(block.illustrationId, sample.id);
    assert.ok(block.content?.includes(sample.body));
    assert.ok(block.content?.includes('Source:'));

    const existing: SermonBlock[] = [
      { id: 'b1', type: 'heading', section: 'introduction', label: 'Intro', content: 'Welcome' },
      { id: 'b2', type: 'point', section: 'main_body', label: 'Point 1', content: 'Main truth' },
      { id: 'b3', type: 'application', section: 'conclusion', label: 'Close', content: 'Go in peace' },
    ];

    const result = insertIllustrationIntoSermonBlocks(existing, sample, 'illustrations');
    assert.equal(result.blocks.length, 4);
    assert.equal(result.blocks[2].id, result.createdBlock.id);
    assert.equal(result.blocks[2].section, 'illustrations');
    assert.equal(result.blocks[3].section, 'conclusion');
  });
});
