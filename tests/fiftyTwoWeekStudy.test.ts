import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CURATED_READING_PLANS,
  FIFTY_TWO_WEEK_STUDY_ID,
  FIFTY_TWO_WEEK_STUDY_PLAN,
  STUDY_QUARTERS,
} from '../src/features/reading-plans/curatedPlans.ts';
import {
  addDaysToDateKey,
  computePlanPace,
  getPlanUnitLabels,
  toLocalDateKey,
} from '../src/features/reading-plans/planHelpers.ts';
import type { PlanProgress } from '../src/core/types/models.ts';

describe('52-Week Bible Study curriculum and weekly pace helpers', () => {
  it('registers the 52-Week Bible Study in CURATED_READING_PLANS with weekly cadence', () => {
    const plan = CURATED_READING_PLANS.find((p) => p.id === FIFTY_TWO_WEEK_STUDY_ID);
    assert.ok(plan);
    assert.equal(plan.durationDays, 52);
    assert.equal(plan.cadence, 'weekly');
    assert.equal(plan.category, 'weekly-study');
    assert.equal(plan.days.length, 52);

    const units = getPlanUnitLabels(plan);
    assert.equal(units.isWeekly, true);
    assert.equal(units.unitLabel, 'Week');
    assert.equal(units.unitPlural, 'weeks');
    assert.equal(units.minutesSuffix, 'min/week');
  });

  it('contains 52 sequential weeks across 4 balanced 13-week quarters with full study guides', () => {
    assert.equal(STUDY_QUARTERS.length, 4);
    const quarterCounts = new Map<number, number>();

    FIFTY_TWO_WEEK_STUDY_PLAN.days.forEach((week, idx) => {
      assert.equal(week.dayNumber, idx + 1);
      assert.ok(week.quarter && week.quarter >= 1 && week.quarter <= 4);
      quarterCounts.set(week.quarter, (quarterCounts.get(week.quarter) ?? 0) + 1);

      assert.ok(week.title.trim().length > 0);
      assert.ok(week.unitTitle && week.unitTitle.trim().length > 0);
      assert.ok(week.memoryVerse && week.memoryVerse.trim().length > 0);
      assert.ok(week.bigIdea && week.bigIdea.trim().length > 15);
      assert.ok(week.studyNotes && week.studyNotes.trim().length > 30);
      assert.ok(week.prayerFocus && week.prayerFocus.trim().length > 15);
      assert.ok(week.passages.length >= 1);
      assert.ok(week.discussionQuestions && week.discussionQuestions.length === 3);
    });

    assert.equal(quarterCounts.get(1), 13);
    assert.equal(quarterCounts.get(2), 13);
    assert.equal(quarterCounts.get(3), 13);
    assert.equal(quarterCounts.get(4), 13);
  });

  it('computes expected week by 7-day intervals rather than daily intervals', () => {
    const todayKey = toLocalDateKey(new Date());
    const started14DaysAgo = addDaysToDateKey(todayKey, -14);

    const progress: PlanProgress = {
      id: FIFTY_TWO_WEEK_STUDY_ID,
      ownerId: 'test-user',
      planId: FIFTY_TWO_WEEK_STUDY_ID,
      currentDay: 2,
      completedDays: [1],
      adjustedStartDate: started14DaysAgo,
      status: 'active',
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const pace = computePlanPace(FIFTY_TWO_WEEK_STUDY_PLAN, progress);
    assert.equal(pace.isWeekly, true);
    assert.equal(pace.expectedDay, 3); // 14 days elapsed => Week 3
    assert.equal(pace.nextUnreadDay, 2);
    assert.equal(pace.daysBehind, 1); // 1 week behind, not 13 days behind
  });
});
