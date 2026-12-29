import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  compareSermonTypes,
  getSermonTypeById,
  SERMON_COMPARISON_MATRIX,
  SERMON_TYPE_GUIDES,
  type SermonTypeId,
} from '../src/features/preach/sermonTypesData.ts';
import { buildTypedSermonDraft } from '../src/features/preach/sermonTemplates.ts';

const ALL_TYPES: SermonTypeId[] = ['expository', 'topical', 'textual', 'narrative', 'hortatory'];

describe('Sermon Types Guide & Compare/Contrast Data', () => {
  it('defines all 4 core sermon types plus hortatory with complete study fields', () => {
    assert.equal(SERMON_TYPE_GUIDES.length, 5);
    assert.deepEqual(
      SERMON_TYPE_GUIDES.map((t) => t.id),
      ALL_TYPES
    );

    for (const type of SERMON_TYPE_GUIDES) {
      assert.ok(type.definition.length > 40);
      assert.ok(type.structureSteps.length >= 4);
      assert.ok(type.strengths.length >= 2);
      assert.ok(type.watchOuts.length >= 2);
      assert.ok(type.bestUsedWhen.length >= 2);
      assert.ok(type.exampleSketch.length >= 3);
      assert.ok(type.exampleRef.bookId.length === 3);
    }

    const hortatory = getSermonTypeById('hortatory');
    assert.match(hortatory.definition, /hortari/i);
    assert.match(hortatory.hortatoryPairingNote, /Expository/i);
  });

  it('provides a complete comparison matrix covering all 5 sermon types', () => {
    assert.ok(SERMON_COMPARISON_MATRIX.length >= 6);
    for (const row of SERMON_COMPARISON_MATRIX) {
      for (const id of ALL_TYPES) {
        assert.ok(
          typeof row.values[id] === 'string' && row.values[id].trim().length > 0,
          `Missing value for ${row.dimension} -> ${id}`
        );
      }
    }
  });

  it('compares and contrasts every distinct pair symmetrically', () => {
    for (let i = 0; i < ALL_TYPES.length; i += 1) {
      for (let j = i + 1; j < ALL_TYPES.length; j += 1) {
        const a = ALL_TYPES[i];
        const b = ALL_TYPES[j];
        const forward = compareSermonTypes(a, b);
        const reverse = compareSermonTypes(b, a);
        assert.equal(forward.sharedGround, reverse.sharedGround);
        assert.equal(forward.keyContrast, reverse.keyContrast);
        assert.equal(forward.chooseFirstWhen, reverse.chooseSecondWhen);
        assert.equal(forward.chooseSecondWhen, reverse.chooseFirstWhen);
      }
    }
  });

  it('builds a tailored manuscript draft anchored to VerseRef for every sermon type', () => {
    for (const id of ALL_TYPES) {
      const draft = buildTypedSermonDraft(id, 'Pastor Sam');
      assert.equal(draft.speakerName, 'Pastor Sam');
      assert.ok(draft.topics.includes(id));
      assert.ok(draft.blocks.some((b) => b.type === 'scripture' && Boolean(b.verseRef)));
      assert.ok(draft.blocks.some((b) => b.type === 'application'));
    }
  });
});
