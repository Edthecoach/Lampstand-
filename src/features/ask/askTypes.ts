import type { AppMode, TheologicalTradition, TranslationId, VerseRef } from '../../core/types/models';

export type SafetyCategory = 'none' | 'pastoral_care' | 'crisis';

export interface AskCitation {
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number;
  note: string;
}

export interface AskDoctrinalViewpoint {
  tradition: string;
  summary: string;
  citations: AskCitation[];
}

export interface AskStructuredAnswer {
  title: string;
  answerParagraphs: string[];
  keyTakeaways?: string[];
  citations: AskCitation[];
  isDisputedTopic: boolean;
  disputedTopicLabel?: string;
  sharedGround?: string;
  viewpoints?: AskDoctrinalViewpoint[];
  discussionQuestions?: string[];
  safetyCategory: SafetyCategory;
  pastoralEncouragement?: string;
  followUpPrompts?: string[];
}

export interface AskPassageContext {
  bookId: string;
  bookName: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
  translationId: TranslationId;
  /** Verbatim text from ScriptureRepository passed read-only to ground Gemini's explanation */
  passageText?: string;
}

export interface AskHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AskRequestPayload {
  question: string;
  mode: AppMode;
  tradition: TheologicalTradition;
  passageContext?: AskPassageContext | null;
  history?: AskHistoryTurn[];
}

export interface AskMessage {
  id: string;
  role: 'user' | 'assistant';
  createdAt: string;
  question?: string;
  passageLabel?: string;
  mode?: AppMode;
  answer?: AskStructuredAnswer;
  error?: string;
}

export function citationToVerseRef(c: AskCitation): VerseRef {
  return {
    bookId: c.bookId,
    chapter: c.chapter,
    verseStart: c.verseStart,
    ...(c.verseEnd && c.verseEnd >= c.verseStart ? { verseEnd: c.verseEnd } : {}),
  };
}
