export type AppMode = 'explore' | 'study' | 'preach';

export type ReadingTheme = 'light' | 'sepia' | 'dark';

export type FontSizeOption = 'sm' | 'md' | 'lg' | 'xl';

export type LineSpacingOption = 'normal' | 'relaxed';

export type TranslationId = 'WEB' | 'KJV' | 'BSB';

export type HighlightColor = 'amber' | 'sage' | 'sky' | 'rose' | 'lavender';

export type Visibility = 'private' | 'group';

export type PrayerStatus = 'praying' | 'answered' | 'archived';

export type PlanStatus = 'active' | 'paused' | 'completed';

export type GroupRole = 'leader' | 'member';

/**
 * Canonical Scripture reference.
 * All user data stores VerseRef only — verse text is always resolved live from ScriptureRepository.
 */
export interface VerseRef {
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number;
  translationId?: TranslationId;
}

// 1. Translation
export interface Translation {
  id: TranslationId;
  name: string;
  abbreviation: string;
  language: string;
  license: 'Public Domain' | 'CC0';
  attribution: string;
  source: 'local' | 'remote';
}

// 2. Verse
export interface Verse {
  id: string;
  translationId: TranslationId;
  bookId: string;
  bookName: string;
  testament: 'OT' | 'NT';
  chapter: number;
  verse: number;
  text: string;
  heading?: string;
}

export interface BibleBook {
  id: string;
  name: string;
  shortName: string;
  testament: 'OT' | 'NT';
  order: number;
  availableChapters: number[];
}

export type JourneyStage =
  | 'new_to_bible'
  | 'growing_in_faith'
  | 'teach_or_lead'
  | 'preach_regularly';

export type TheologicalTradition =
  | 'no_preference'
  | 'non_denominational'
  | 'reformed'
  | 'wesleyan_methodist'
  | 'baptist'
  | 'anglican_liturgical'
  | 'pentecostal_charismatic'
  | 'catholic'
  | 'orthodox'
  | 'anabaptist';

export type UserGoal =
  | 'daily_reading'
  | 'learn_basics'
  | 'prepare_lessons'
  | 'prepare_sermons';

export interface OnboardingProfile {
  onboardingCompleted: boolean;
  journeyStage: JourneyStage;
  theologicalTradition: TheologicalTradition;
  primaryGoal: UserGoal;
}

export const DEFAULT_ONBOARDING: OnboardingProfile = {
  onboardingCompleted: false,
  journeyStage: 'new_to_bible',
  theologicalTradition: 'no_preference',
  primaryGoal: 'daily_reading',
};

export function modeForJourneyStage(stage: JourneyStage): AppMode {
  switch (stage) {
    case 'new_to_bible':
    case 'growing_in_faith':
      return 'explore';
    case 'teach_or_lead':
      return 'study';
    case 'preach_regularly':
      return 'preach';
  }
}

export type SubscriptionTier = 'free' | 'pro';
export type UserRole = 'user' | 'admin';

export interface UserPreferences {
  theme: ReadingTheme;
  fontSize: FontSizeOption;
  lineSpacing: LineSpacingOption;
  defaultTranslationId: TranslationId;
  secondaryTranslationId?: TranslationId;
  parallelEnabled?: boolean;
  parallelTranslations?: TranslationId[];
  showVerseNumbers: boolean;
  /** Dynamic root text scale percentage (90–135). Defaults to 100. */
  textScale?: number;
  /** WCAG AAA high-contrast token palette toggle. */
  highContrast?: boolean;
}

// 3. User
export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  mode: AppMode;
  preferences: UserPreferences;
  onboardingCompleted: boolean;
  journeyStage: JourneyStage;
  theologicalTradition: TheologicalTradition;
  primaryGoal: UserGoal;
  lastReadRef?: VerseRef;
  subscriptionTier?: SubscriptionTier;
  role?: UserRole;
  analyticsOptIn?: boolean;
  vaultEnabled?: boolean;
  vaultSalt?: string;
  vaultCheck?: string;
  createdAt: string;
  updatedAt: string;
}

// 4. Note (Private by default)
export interface Note {
  id: string;
  ownerId: string;
  verseRef: VerseRef;
  title?: string;
  body: string;
  tags: string[];
  visibility: Visibility;
  sharedGroupId?: string;
  encrypted?: boolean;
  /** Client-only runtime indicator when encrypted entry awaits vault unlock. */
  isLocked?: boolean;
  createdAt: string;
  updatedAt: string;
}

// 5. Highlight
export interface Highlight {
  id: string;
  ownerId: string;
  verseRef: VerseRef;
  color: HighlightColor;
  label?: string;
  createdAt: string;
  updatedAt: string;
}

// 5b. Bookmark (Private verse bookmark)
export interface Bookmark {
  id: string;
  ownerId: string;
  verseRef: VerseRef;
  label?: string;
  createdAt: string;
  updatedAt: string;
}

// 5c. MemoryCard (Private Scripture memorization card anchored strictly to canonical VerseRef)
export type MemoryStage = 0 | 1 | 2 | 3;

export interface MemoryCard {
  id: string;
  ownerId: string;
  verseRef: VerseRef;
  /** 0 = Read, 1 = Key words hidden, 2 = First letters, 3 = Full recall */
  stage: MemoryStage;
  reviewCount: number;
  mastered: boolean;
  /** YYYY-MM-DD local date when next gentle review is suggested */
  nextReviewDate: string;
  lastPracticedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReadingPlanPassage extends VerseRef {
  displayLabel?: string;
}

export interface ReadingPlanDay {
  dayNumber: number;
  title: string;
  passages: ReadingPlanPassage[];
  reflectionPrompt: string;
  quarter?: 1 | 2 | 3 | 4;
  unitTitle?: string;
  memoryVerse?: string;
  bigIdea?: string;
  studyNotes?: string;
  discussionQuestions?: string[];
  prayerFocus?: string;
}

// 6. ReadingPlan
export interface ReadingPlan {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
  recommendedMode: AppMode;
  durationDays: number;
  cadence?: 'daily' | 'weekly';
  estimatedMinutesPerDay?: number;
  category: 'foundations' | 'gospels' | 'psalms' | 'whole-bible' | 'weekly-study' | 'topical';
  days: ReadingPlanDay[];
  isOfficial: boolean;
  createdBy?: string;
}

// 7. PlanProgress
export interface PlanProgress {
  id: string;
  ownerId: string;
  planId: string;
  currentDay: number;
  completedDays: number[];
  skippedDays?: number[];
  completedDates?: string[];
  adjustedStartDate?: string;
  reminderEnabled?: boolean;
  reminderTime?: string;
  status: PlanStatus;
  startedAt: string;
  lastCompletedAt?: string;
  updatedAt: string;
}

// 7b. LessonProgress (Start Here learning path — private by default)
export interface LessonProgress {
  id: string;
  ownerId: string;
  lessonId: string;
  completed: boolean;
  reflectionAnswer?: string;
  checkInChoice?: string;
  completedAt?: string;
  updatedAt: string;
}

export type StudyOutlineSectionType =
  | 'icebreaker'
  | 'observation'
  | 'context'
  | 'discussion'
  | 'application'
  | 'prayer';

export interface StudyOutlineSection {
  id: string;
  type: StudyOutlineSectionType;
  heading: string;
  leaderNotes: string;
  questions: string[];
  verseRef?: VerseRef;
  minutes?: number;
}

// 7c. StudyOutline (Private small-group study outline & handout builder)
export interface StudyOutline {
  id: string;
  ownerId: string;
  title: string;
  subtitle?: string;
  primaryText: VerseRef;
  bigIdea: string;
  durationMinutes: number;
  audience: string;
  sections: StudyOutlineSection[];
  visibility: Visibility;
  createdAt: string;
  updatedAt: string;
}

export type PulpitHighlightColor = 'amber' | 'sage' | 'rose';

export type SermonSectionZone = 'introduction' | 'main_body' | 'illustrations' | 'conclusion';

export interface SermonBlock {
  id: string;
  type: 'heading' | 'point' | 'scripture' | 'illustration' | 'application' | 'note';
  section?: SermonSectionZone;
  label?: string;
  content?: string;
  verseRef?: VerseRef;
  illustrationId?: string;
  durationMinutes?: number;
  emphasis?: PulpitHighlightColor;
}

// 8. Sermon (Phase 3 — Preach mode, private by default)
export interface Sermon {
  id: string;
  ownerId: string;
  seriesId?: string;
  seriesTitle?: string;
  title: string;
  subtitle?: string;
  preachDate?: string;
  location?: string;
  speakerName?: string;
  primaryText: VerseRef;
  supportingTexts: VerseRef[];
  bigIdea: string;
  topics: string[];
  status: 'idea' | 'outlining' | 'drafting' | 'ready' | 'preached';
  blocks: SermonBlock[];
  estimatedMinutes?: number;
  visibility: Visibility;
  createdAt: string;
  updatedAt: string;
}

// 9. SermonSeries (Phase 3 — Preach mode)
export interface SermonSeries {
  id: string;
  ownerId: string;
  title: string;
  subtitle?: string;
  themePassage?: VerseRef;
  startDate?: string;
  endDate?: string;
  sermonOrder: string[];
  status: 'planning' | 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

// 10. Illustration (Phase 3 — Preach mode)
export interface Illustration {
  id: string;
  ownerId: string;
  title: string;
  body: string;
  category: 'story' | 'quote' | 'metaphor' | 'historical' | 'personal';
  sourceAttribution?: string;
  tags: string[];
  linkedVerseRefs: VerseRef[];
  createdAt: string;
  updatedAt: string;
}

// 11. Group + Subcollection types (Private invite-only by default)
export interface Group {
  id: string;
  name: string;
  description: string;
  guidelines?: string;
  createdBy: string;
  inviteCode: string;
  activePlanId?: string;
  activePlanTitle?: string;
  planCurrentDay?: number;
  mentoringEnabled?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GroupMember {
  uid: string;
  groupId: string;
  displayName: string;
  role: GroupRole;
  joinedAt: string;
  completedPlanDays?: number;
  notesSharedCount?: number;
  prayersTappedCount?: number;
  lastActiveAt?: string;
  muted?: boolean;
  seekingMentor?: boolean;
}

export interface GroupMembership {
  uid: string;
  groupId: string;
  groupName: string;
  role: GroupRole;
  joinedAt: string;
}

export interface SharedStudy {
  id: string;
  groupId: string;
  ownerId: string;
  authorName: string;
  title: string;
  primaryText: VerseRef;
  bigIdea: string;
  summary?: string;
  discussionQuestions: string[];
  sourceOutlineId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GroupNote {
  id: string;
  groupId: string;
  ownerId: string;
  authorName: string;
  title: string;
  body: string;
  linkedVerseRef?: VerseRef;
  studyId?: string;
  discussionQuestions: string[];
  replyCount: number;
  pinned?: boolean;
  hidden?: boolean;
  moderatedReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GroupNoteReply {
  id: string;
  groupId: string;
  noteId: string;
  ownerId: string;
  authorName: string;
  body: string;
  hidden?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PrayerTap {
  uid: string;
  displayName: string;
  prayerId: string;
  groupId: string;
  prayedAt: string;
}

export type MentorFocusArea =
  | 'new_to_bible'
  | 'reading_prayer_habits'
  | 'questions_about_faith'
  | 'tough_season';

export type MentorCadence = 'weekly' | 'biweekly' | 'as_needed';

export interface MentorRequest {
  id: string;
  groupId: string;
  requesterUid: string;
  requesterName: string;
  focusArea: MentorFocusArea;
  cadence: MentorCadence;
  message: string;
  status: 'open' | 'connected' | 'closed';
  mentorUid?: string;
  mentorName?: string;
  leaderNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type ReportTargetType = 'prayer' | 'note' | 'reply';

export type ReportReason =
  | 'spam_off_topic'
  | 'unkind_disrespectful'
  | 'privacy_concern'
  | 'pastoral_safety'
  | 'other';

export interface GroupReport {
  id: string;
  groupId: string;
  reporterUid: string;
  reporterName: string;
  targetType: ReportTargetType;
  targetId: string;
  parentNoteId?: string;
  targetAuthorUid?: string;
  targetSnippet: string;
  reason: ReportReason;
  details?: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  resolvedBy?: string;
  createdAt: string;
  updatedAt: string;
}

// 12. Prayer (private by default) & opt-in SharedPrayer
export interface Prayer {
  id: string;
  ownerId: string;
  title: string;
  body: string;
  linkedVerseRef?: VerseRef;
  status: PrayerStatus;
  answeredNote?: string;
  answeredAt?: string;
  visibility: Visibility;
  groupId?: string;
  encrypted?: boolean;
  /** Client-only runtime indicator when encrypted entry awaits vault unlock. */
  isLocked?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SharedPrayer {
  id: string;
  ownerId: string;
  authorName: string;
  groupId: string;
  title: string;
  body: string;
  linkedVerseRef?: VerseRef;
  status: PrayerStatus;
  answeredNote?: string;
  prayedCount: number;
  hidden?: boolean;
  moderatedReason?: string;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  fontSize: 'md',
  lineSpacing: 'relaxed',
  defaultTranslationId: 'WEB',
  secondaryTranslationId: 'BSB',
  showVerseNumbers: true,
  textScale: 100,
  highContrast: false,
};

export function makeHighlightDocId(ref: VerseRef): string {
  const end = ref.verseEnd && ref.verseEnd !== ref.verseStart ? `_${ref.verseEnd}` : '';
  return `${ref.bookId}_${ref.chapter}_${ref.verseStart}${end}`;
}

export function formatVerseRef(ref: VerseRef, bookName?: string): string {
  const label = bookName ?? ref.bookId;
  const versePart =
    ref.verseEnd && ref.verseEnd !== ref.verseStart
      ? `${ref.verseStart}-${ref.verseEnd}`
      : `${ref.verseStart}`;
  return `${label} ${ref.chapter}:${versePart}`;
}
