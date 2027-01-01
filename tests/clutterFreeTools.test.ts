import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getScriptureRepository } from '../src/core/scripture';
import type { MemoryCard, Sermon, SermonSeries } from '../src/core/types/models';
import {
  computeNextMemoryProgress,
  isMemoryCardDue,
  STARTER_MEMORY_VERSES,
  tokenizeMemoryVerse,
} from '../src/features/memory/memoryHelpers';
import {
  computeNextSeriesSunday,
  getSermonsForSeries,
  getUpcomingSundays,
  sanitizeSeriesInput,
} from '../src/features/preach/seriesHelpers';
import {
  buildLocalDiscussionGuide,
  flattenGuideQuestions,
} from '../src/features/preach/discussionGuideHelpers';
import { buildQuickJumpResults } from '../src/features/search/quickJumpHelpers';
import { CURATED_READING_PLANS } from '../src/features/reading-plans/curatedPlans';

describe('Clutter-Free Tools: Scripture Memory Practice', () => {
  it('resolves all starter memory verses to valid canonical books and chapters', () => {
    const repo = getScriptureRepository();
    assert.ok(STARTER_MEMORY_VERSES.length >= 6);
    for (const item of STARTER_MEMORY_VERSES) {
      const book = repo.getBook(item.ref.bookId);
      assert.ok(book, `Unknown starter book ${item.ref.bookId}`);
      assert.ok(book.availableChapters.includes(item.ref.chapter));
    }
  });

  it('progressively masks verse words deterministically across stages 0 to 3', () => {
    const text = 'The Lord is my shepherd; I shall not want.';
    const s0 = tokenizeMemoryVerse(text, 0);
    const s1 = tokenizeMemoryVerse(text, 1);
    const s2 = tokenizeMemoryVerse(text, 2);
    const s3 = tokenizeMemoryVerse(text, 3);

    assert.equal(s0.filter((t) => t.masked).length, 0);
    assert.ok(s1.filter((t) => t.masked).length > 0 && s1.filter((t) => t.masked).length < s1.length);
    assert.equal(
      s2.filter((t) => t.isWord && t.masked).length,
      s2.filter((t) => t.isWord).length
    );
    assert.equal(
      s3.filter((t) => t.isWord && t.masked).length,
      s3.filter((t) => t.isWord).length
    );
    const shepherdToken = s2.find((t) => t.coreWord.toLowerCase() === 'shepherd');
    assert.ok(shepherdToken?.firstLetterHint.startsWith('s_'));
  });

  it('advances stages gently, marks mastered at stage 3, and steps back calmly on again', () => {
    const card: MemoryCard = {
      id: 'PSA_23_1',
      ownerId: 'u1',
      verseRef: { bookId: 'PSA', chapter: 23, verseStart: 1 },
      stage: 2,
      reviewCount: 2,
      mastered: false,
      nextReviewDate: '2026-05-01',
      createdAt: '2026-04-28T00:00:00Z',
      updatedAt: '2026-04-28T00:00:00Z',
    };

    assert.equal(isMemoryCardDue(card, '2026-05-01'), true);
    assert.equal(isMemoryCardDue(card, '2026-04-30'), false);

    const advanced = computeNextMemoryProgress(card, 'advance', '2026-05-01');
    assert.equal(advanced.stage, 3);
    assert.equal(advanced.mastered, false);
    assert.ok(advanced.nextReviewDate > '2026-05-01');

    const mastered = computeNextMemoryProgress(
      { ...card, ...advanced },
      'advance',
      '2026-05-10'
    );
    assert.equal(mastered.stage, 3);
    assert.equal(mastered.mastered, true);
    assert.equal(mastered.nextReviewDate, '2026-05-24');

    const retry = computeNextMemoryProgress(card, 'again', '2026-05-01');
    assert.equal(retry.stage, 1);
    assert.equal(retry.mastered, false);
    assert.equal(retry.nextReviewDate, '2026-05-01');
  });
});

describe('Clutter-Free Tools: Sermon Series Planner & Calendar', () => {
  it('generates 12 consecutive upcoming Sundays', () => {
    // 2026-05-06 is a Wednesday -> next Sunday is 2026-05-10
    const sundays = getUpcomingSundays(12, new Date(2026, 4, 6));
    assert.equal(sundays.length, 12);
    assert.equal(sundays[0], '2026-05-10');
    assert.equal(sundays[1], '2026-05-17');
  });

  it('sanitizes series inputs, groups sermons chronologically, and computes next Sunday', () => {
    const clean = sanitizeSeriesInput({
      title: '  Walking Through Romans 8  ',
      subtitle: 'Life in the Spirit',
      status: 'active',
      startDate: '2026-06-07',
    });
    assert.equal(clean.title, 'Walking Through Romans 8');
    assert.equal(clean.status, 'active');

    const series: SermonSeries = {
      id: 'ser_rom8',
      ownerId: 'u1',
      title: clean.title,
      subtitle: clean.subtitle,
      startDate: clean.startDate,
      sermonOrder: [],
      status: 'active',
      createdAt: '2026-05-01T00:00:00Z',
      updatedAt: '2026-05-01T00:00:00Z',
    };

    const baseSermon: Sermon = {
      id: 's1',
      ownerId: 'u1',
      seriesId: 'ser_rom8',
      seriesTitle: series.title,
      title: 'Week 2: Led by the Spirit',
      preachDate: '2026-06-14',
      primaryText: { bookId: 'ROM', chapter: 8, verseStart: 12, verseEnd: 17 },
      supportingTexts: [],
      bigIdea: 'Adopted children walk in freedom, not fear.',
      topics: ['grace'],
      status: 'outlining',
      blocks: [],
      visibility: 'private',
      createdAt: '2026-05-02T00:00:00Z',
      updatedAt: '2026-05-02T00:00:00Z',
    };
    const earlierSermon: Sermon = {
      ...baseSermon,
      id: 's0',
      title: 'Week 1: No Condemnation',
      preachDate: '2026-06-07',
    };

    const grouped = getSermonsForSeries(series, [baseSermon, earlierSermon]);
    assert.equal(grouped[0].id, 's0');
    assert.equal(grouped[1].id, 's1');
    assert.equal(computeNextSeriesSunday(series, grouped), '2026-06-21');
  });
});

describe('Clutter-Free Tools: Small-Group Discussion Guide & Quick Jump', () => {
  const sampleSermon: Sermon = {
    id: 'serm_ps23',
    ownerId: 'u1',
    title: 'The Shepherd Who Walks Beside Us',
    seriesTitle: 'Psalms of Peace',
    preachDate: '2026-06-07',
    primaryText: { bookId: 'PSA', chapter: 23, verseStart: 1, verseEnd: 6 },
    supportingTexts: [{ bookId: 'JHN', chapter: 10, verseStart: 11 }],
    bigIdea: 'Because the Lord Himself shepherds us, we can rest even in dark valleys.',
    topics: ['peace', 'trust'],
    status: 'ready',
    blocks: [
      { id: 'b1', type: 'point', label: 'God provides before we panic', content: 'He leads beside still waters.' },
      { id: 'b2', type: 'application', content: 'Name one worry this week and turn it into a daily prayer.' },
    ],
    visibility: 'private',
    createdAt: '2026-05-01T00:00:00Z',
    updatedAt: '2026-05-01T00:00:00Z',
  };

  it('builds a structured offline small-group guide anchored to the sermon passage', () => {
    const guide = buildLocalDiscussionGuide(sampleSermon);
    assert.ok(guide.icebreaker.includes('peace'));
    assert.ok(guide.passageOverview.includes('Psalms 23:1'));
    assert.ok(guide.observationQuestions.length >= 2);
    assert.ok(guide.interpretationQuestions.some((q) => q.includes('God provides before we panic')));
    assert.ok(guide.applicationQuestions.some((q) => q.includes('Name one worry')));
    assert.equal(guide.relatedVerseRefs.length, 1);

    const flat = flattenGuideQuestions(guide);
    assert.ok(flat.length >= 5 && flat.length <= 10);
  });

  it('resolves Scripture references, sermons, and plans through Universal Quick Jump', () => {
    const refResults = buildQuickJumpResults({
      query: 'Rom 8:28',
      translationId: 'WEB',
      isPro: true,
      sermons: [sampleSermon],
      seriesList: [],
      illustrations: [],
      notes: [],
      memoryCards: [],
      plans: CURATED_READING_PLANS,
    });
    assert.equal(refResults[0]?.category, 'scripture');
    assert.equal(refResults[0]?.target.type, 'passage');
    if (refResults[0]?.target.type === 'passage') {
      assert.equal(refResults[0].target.ref.bookId, 'ROM');
      assert.equal(refResults[0].target.ref.chapter, 8);
      assert.equal(refResults[0].target.ref.verseStart, 28);
    }

    const sermonResults = buildQuickJumpResults({
      query: 'Shepherd',
      translationId: 'WEB',
      isPro: true,
      sermons: [sampleSermon],
      seriesList: [],
      illustrations: [],
      notes: [],
      memoryCards: [],
      plans: CURATED_READING_PLANS,
    });
    assert.ok(sermonResults.some((r) => r.category === 'sermon' && r.target.type === 'sermon'));
  });
});
