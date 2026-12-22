import type {
  AppMode,
  JourneyStage,
  TheologicalTradition,
  UserGoal,
} from '../../core/types/models';

export interface JourneyOption {
  id: JourneyStage;
  label: string;
  description: string;
  defaultMode: AppMode;
  modeNote: string;
}

export const JOURNEY_OPTIONS: JourneyOption[] = [
  {
    id: 'new_to_bible',
    label: 'New to the Bible',
    description: 'Looking for a calm, approachable way to start reading Scripture.',
    defaultMode: 'explore',
    modeNote: 'Starts in Explore mode',
  },
  {
    id: 'growing_in_faith',
    label: 'Growing in faith',
    description: 'Building steady daily habits in reading, reflection, and prayer.',
    defaultMode: 'explore',
    modeNote: 'Starts in Explore mode',
  },
  {
    id: 'teach_or_lead',
    label: 'Teach or lead a group',
    description: 'Studying passages closely to guide small groups, classes, or discussions.',
    defaultMode: 'study',
    modeNote: 'Starts in Study mode',
  },
  {
    id: 'preach_regularly',
    label: 'Preach regularly',
    description: 'Preparing sermons, organizing teaching series, and collecting illustrations.',
    defaultMode: 'preach',
    modeNote: 'Starts in Preach mode',
  },
];

export interface TraditionOption {
  id: TheologicalTradition;
  label: string;
  description: string;
}

export const TRADITION_OPTIONS: TraditionOption[] = [
  {
    id: 'no_preference',
    label: 'No preference',
    description: 'Keep all study resources unfiltered (default).',
  },
  {
    id: 'non_denominational',
    label: 'Non-denominational',
    description: 'Broad evangelical and Bible-church resources.',
  },
  {
    id: 'reformed',
    label: 'Reformed',
    description: 'Presbyterian, continental Reformed, and covenantal traditions.',
  },
  {
    id: 'wesleyan_methodist',
    label: 'Wesleyan / Methodist',
    description: 'Wesleyan, Methodist, and holiness traditions.',
  },
  {
    id: 'baptist',
    label: 'Baptist',
    description: 'Baptist and congregational traditions.',
  },
  {
    id: 'anglican_liturgical',
    label: 'Anglican / Liturgical',
    description: 'Anglican, Lutheran, and historic liturgical traditions.',
  },
  {
    id: 'pentecostal_charismatic',
    label: 'Pentecostal / Charismatic',
    description: 'Spirit-empowered renewal traditions.',
  },
  {
    id: 'catholic',
    label: 'Catholic',
    description: 'Roman Catholic exegetical and devotional traditions.',
  },
  {
    id: 'orthodox',
    label: 'Orthodox',
    description: 'Eastern Orthodox patristic and liturgical traditions.',
  },
  {
    id: 'anabaptist',
    label: 'Anabaptist',
    description: 'Mennonite, Brethren, and peace-church traditions.',
  },
];

export interface GoalOption {
  id: UserGoal;
  label: string;
  description: string;
}

export const GOAL_OPTIONS: GoalOption[] = [
  {
    id: 'daily_reading',
    label: 'Daily reading',
    description: 'Stay anchored in a steady, unhurried rhythm of Scripture each day.',
  },
  {
    id: 'learn_basics',
    label: 'Learn the basics',
    description: 'Understand the big story of the Bible and foundational chapters.',
  },
  {
    id: 'prepare_lessons',
    label: 'Prepare lessons',
    description: 'Gather notes, cross-references, and questions for teaching or small groups.',
  },
  {
    id: 'prepare_sermons',
    label: 'Prepare sermons',
    description: 'Build clear, text-anchored sermon outlines and teaching series.',
  },
];
