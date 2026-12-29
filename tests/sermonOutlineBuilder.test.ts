import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { SermonBlock } from '../src/core/types/models.ts';
import {
  computeOutlinePacing,
  duplicateOutlineBlock,
  groupBlocksBySection,
  inferBlockSection,
  insertPaletteBlock,
  moveOutlineBlock,
  nudgeBlockInSection,
  OUTLINE_PALETTE_TEMPLATES,
  OUTLINE_SECTIONS,
} from '../src/features/preach/outlineBuilderHelpers.ts';
import { sanitizeBlocks } from '../src/features/preach/sermonQueue.ts';

describe('Interactive Sermon Outline Builder Helpers', () => {
  const sampleBlocks: SermonBlock[] = [
    { id: 'b1', type: 'heading', label: 'Opening Hook', content: 'Intro', durationMinutes: 4 },
    { id: 'b2', type: 'point', label: 'Point 1', content: 'First point', durationMinutes: 8 },
    { id: 'b3', type: 'point', label: 'Point 2', content: 'Second point', durationMinutes: 7 },
    { id: 'b4', type: 'illustration', label: 'Shepherd Story', content: 'Story', durationMinutes: 4 },
    { id: 'b5', type: 'application', label: 'This Week', content: 'Act on it', durationMinutes: 5 },
  ];

  it('defines all 4 canonical outline sections in order', () => {
    assert.deepEqual(
      OUTLINE_SECTIONS.map((s) => s.id),
      ['introduction', 'main_body', 'illustrations', 'conclusion']
    );
  });

  it('infers sections accurately for existing un-sectioned sermons', () => {
    assert.equal(inferBlockSection(sampleBlocks[0], 0, 5), 'introduction');
    assert.equal(inferBlockSection(sampleBlocks[1], 1, 5), 'main_body');
    assert.equal(inferBlockSection(sampleBlocks[3], 3, 5), 'illustrations');
    assert.equal(inferBlockSection(sampleBlocks[4], 4, 5), 'conclusion');
  });

  it('moves blocks across sections and reorders before/after a target card', () => {
    // Drag illustration b4 into main_body right after Point 1 (b2)
    const moved = moveOutlineBlock(sampleBlocks, 'b4', 'main_body', 'b2', 'after');
    const grouped = groupBlocksBySection(moved);
    assert.deepEqual(
      grouped.main_body.map((b) => b.id),
      ['b2', 'b4', 'b3']
    );
    assert.equal(grouped.illustrations.length, 0);
    assert.equal(grouped.main_body[1].section, 'main_body');
  });

  it('inserts a palette template into a chosen section and computes pacing accurately', () => {
    const scriptureTpl = OUTLINE_PALETTE_TEMPLATES.find((t) => t.id === 'scripture-reading')!;
    const { blocks, createdBlock } = insertPaletteBlock(
      sampleBlocks,
      scriptureTpl,
      'introduction',
      { bookId: 'PSA', chapter: 23, verseStart: 1, verseEnd: 6 },
      'b1',
      'after'
    );

    const grouped = groupBlocksBySection(blocks);
    assert.equal(grouped.introduction.length, 2);
    assert.equal(grouped.introduction[1].id, createdBlock.id);
    assert.equal(grouped.introduction[1].verseRef?.bookId, 'PSA');

    const pacing = computeOutlinePacing(blocks, 30);
    assert.equal(pacing.totalMinutes, 31);
    assert.equal(pacing.deltaMinutes, 1);
    assert.equal(pacing.sections.find((s) => s.section === 'introduction')?.minutes, 7);
  });

  it('supports keyboard nudging, duplication, and sanitizeBlocks section persistence', () => {
    const nudged = nudgeBlockInSection(sampleBlocks, 'b3', -1);
    assert.deepEqual(
      groupBlocksBySection(nudged).main_body.map((b) => b.id),
      ['b3', 'b2']
    );

    const duplicated = duplicateOutlineBlock(nudged, 'b3');
    const body = groupBlocksBySection(duplicated).main_body;
    assert.equal(body.length, 3);
    assert.equal(body[1].label, 'Point 2 (Copy)');

    const sanitized = sanitizeBlocks(duplicated);
    assert.equal(sanitized[0].section, 'introduction');
    assert.equal(sanitized[1].section, 'main_body');
  });
});
