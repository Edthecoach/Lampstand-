import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '../../core/firebase/config';
import { useAuth } from '../../core/firebase/auth';
import { handleFirestoreError, OperationType } from '../../core/firebase/errors';
import type {
  StudyOutline,
  StudyOutlineSection,
  StudyOutlineSectionType,
  VerseRef,
} from '../../core/types/models';
import { getCommentariesForChapter } from './commentaryDictionaryData';
import { getCrossReferencesForChapter } from './crossRefData';

const LOCAL_GUEST_OUTLINES_KEY = 'lampstand_guest_study_outlines_v1';
const USER_OUTLINES_CACHE_PREFIX = 'lampstand_study_outlines_cache_v1_';

const VALID_SECTION_TYPES = new Set<StudyOutlineSectionType>([
  'icebreaker',
  'observation',
  'context',
  'discussion',
  'application',
  'prayer',
]);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function toIso(ts: unknown): string {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as Timestamp).toDate === 'function'
  ) {
    return (ts as Timestamp).toDate().toISOString();
  }
  return typeof ts === 'string' ? ts : new Date().toISOString();
}

function makeOutlineId(): string {
  return `so_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function makeSectionId(): string {
  return `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function cleanVerseRef(ref: VerseRef): VerseRef {
  return {
    bookId: ref.bookId.trim().toUpperCase(),
    chapter: Math.max(1, Math.min(150, Math.floor(ref.chapter))),
    verseStart: Math.max(1, Math.min(176, Math.floor(ref.verseStart))),
    ...(ref.verseEnd && ref.verseEnd > ref.verseStart
      ? { verseEnd: Math.min(176, Math.floor(ref.verseEnd)) }
      : {}),
    ...(ref.translationId ? { translationId: ref.translationId } : {}),
  };
}

function sanitizeSections(sections: StudyOutlineSection[]): StudyOutlineSection[] {
  return sections.slice(0, 15).map((s) => ({
    id: (s.id || makeSectionId()).slice(0, 64),
    type: VALID_SECTION_TYPES.has(s.type) ? s.type : 'discussion',
    heading: s.heading.trim().slice(0, 140) || 'Section',
    leaderNotes: s.leaderNotes.trim().slice(0, 3000),
    questions: s.questions
      .map((q) => q.trim().slice(0, 300))
      .filter((q) => q.length > 0)
      .slice(0, 10),
    ...(s.verseRef ? { verseRef: cleanVerseRef(s.verseRef) } : {}),
    ...(s.minutes !== undefined
      ? { minutes: Math.max(1, Math.min(120, Math.floor(s.minutes))) }
      : {}),
  }));
}

export function buildStarterOutlineDraft(
  bookId: string,
  bookName: string,
  chapter: number,
  maxVerse = 10
): Omit<StudyOutline, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> {
  const commentaries = getCommentariesForChapter(bookId, chapter);
  const crossRefs = getCrossReferencesForChapter(bookId, chapter);
  const leadCommentary = commentaries[0];
  const leadCrossRef = crossRefs[0];

  const primaryText: VerseRef = {
    bookId,
    chapter,
    verseStart: 1,
    verseEnd: Math.min(maxVerse, 12),
  };

  const sections: StudyOutlineSection[] = [
    {
      id: makeSectionId(),
      type: 'icebreaker',
      heading: 'Opening Warm-Up',
      minutes: 5,
      leaderNotes:
        'Welcome everyone warmly and keep answers brief so quieter members feel invited to share early.',
      questions: [
        `When you hear a familiar passage like ${bookName} ${chapter}, what is one image or question that comes to mind first?`,
      ],
    },
    {
      id: makeSectionId(),
      type: 'observation',
      heading: `Read & Observe ${bookName} ${chapter}`,
      minutes: 10,
      verseRef: primaryText,
      leaderNotes:
        'Read the passage aloud slowly (consider reading it twice—perhaps in two translations). Give everyone a quiet minute to notice repeated words or contrasts.',
      questions: [
        'Which words, actions, or contrasts stand out to you most on a careful reading?',
        'What does this passage reveal about God’s character and initiative?',
      ],
    },
    {
      id: makeSectionId(),
      type: 'context',
      heading: 'Historical & Biblical Context',
      minutes: 10,
      ...(leadCrossRef ? { verseRef: leadCrossRef.target } : {}),
      leaderNotes: leadCommentary
        ? `${leadCommentary.summary} ${leadCommentary.body}`
        : `Briefly orient the group to where ${bookName} ${chapter} fits in the wider story of Scripture.`,
      questions: leadCrossRef
        ? [
            `How does comparing ${bookName} ${chapter} with ${leadCrossRef.targetBookName} ${leadCrossRef.target.chapter}:${leadCrossRef.target.verseStart} deepen our understanding?`,
          ]
        : ['How does the wider context of this book shape how we read these verses?'],
    },
    {
      id: makeSectionId(),
      type: 'discussion',
      heading: 'Heart & Community Discussion',
      minutes: 12,
      leaderNotes:
        'Invite honest reflection rather than quick textbook answers. Leave comfortable silence after asking each question.',
      questions: [
        'What part of this passage feels most encouraging to you in your current season?',
        'Where does this passage gently challenge our everyday habits or assumptions?',
      ],
    },
    {
      id: makeSectionId(),
      type: 'application',
      heading: 'One Faithful Step This Week',
      minutes: 5,
      leaderNotes:
        'Encourage each person to name one small, specific response—practical rather than overwhelming.',
      questions: [
        'What is one concrete way you can live out or remember this truth in the coming week?',
      ],
    },
    {
      id: makeSectionId(),
      type: 'prayer',
      heading: 'Closing Prayer Together',
      minutes: 5,
      leaderNotes:
        'Turn the central promise of the passage back into gratitude and intercession for one another.',
      questions: ['How can our group pray specifically for you this week?'],
    },
  ];

  return {
    title: `${bookName} ${chapter} Small Group Study`,
    subtitle: 'Interactive Study Outline & Group Handout',
    primaryText,
    bigIdea:
      leadCommentary?.summary ??
      `Discovering how ${bookName} ${chapter} reveals God’s faithfulness and shapes daily life together.`,
    durationMinutes: 45,
    audience: 'Small Group',
    sections,
    visibility: 'private',
  };
}

export function useStudyOutlines() {
  const { firebaseUser, authReady, needsEmailVerification } = useAuth();
  const [outlines, setOutlines] = useState<StudyOutline[]>([]);
  const [loading, setLoading] = useState(true);

  const canSyncCloud = Boolean(firebaseUser && !needsEmailVerification);

  useEffect(() => {
    if (!authReady) return;

    if (!canSyncCloud || !firebaseUser) {
      const local = readStorage<StudyOutline[]>(LOCAL_GUEST_OUTLINES_KEY, []);
      setOutlines(local.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      setLoading(false);
      return;
    }

    const cacheKey = `${USER_OUTLINES_CACHE_PREFIX}${firebaseUser.uid}`;
    const cached = readStorage<StudyOutline[]>(cacheKey, []);
    if (cached.length > 0) {
      setOutlines(cached);
      setLoading(false);
    }

    const colPath = `users/${firebaseUser.uid}/studyOutlines`;
    const q = query(
      collection(db, colPath),
      where('ownerId', '==', firebaseUser.uid),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: StudyOutline[] = snap.docs
          .map((d): StudyOutline => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId ?? firebaseUser.uid),
              title: String(data.title ?? 'Untitled Study Outline'),
              subtitle: typeof data.subtitle === 'string' ? data.subtitle : undefined,
              primaryText: data.primaryText as VerseRef,
              bigIdea: String(data.bigIdea ?? ''),
              durationMinutes: Number(data.durationMinutes ?? 45),
              audience: String(data.audience ?? 'Small Group'),
              sections: Array.isArray(data.sections)
                ? (data.sections as StudyOutlineSection[])
                : [],
              visibility: data.visibility === 'group' ? 'group' : 'private',
              createdAt: toIso(data.createdAt),
              updatedAt: toIso(data.updatedAt),
            };
          })
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

        setOutlines(items);
        writeStorage(cacheKey, items);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, colPath);
      }
    );

    return () => unsubscribe();
  }, [authReady, canSyncCloud, firebaseUser]);

  const persistLocal = useCallback(
    (next: StudyOutline[]) => {
      const sorted = [...next].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      setOutlines(sorted);
      const key =
        canSyncCloud && firebaseUser
          ? `${USER_OUTLINES_CACHE_PREFIX}${firebaseUser.uid}`
          : LOCAL_GUEST_OUTLINES_KEY;
      writeStorage(key, sorted);
    },
    [canSyncCloud, firebaseUser]
  );

  const createOutline = useCallback(
    async (
      draft: Omit<StudyOutline, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
    ): Promise<StudyOutline> => {
      const id = makeOutlineId();
      const now = new Date().toISOString();
      const ownerId = firebaseUser?.uid ?? 'guest';

      const cleanTitle = draft.title.trim().slice(0, 140) || 'Untitled Study Outline';
      const cleanSubtitle = draft.subtitle?.trim().slice(0, 180) || undefined;
      const cleanBigIdea = draft.bigIdea.trim().slice(0, 600);
      const cleanDuration = Math.max(5, Math.min(240, Math.floor(draft.durationMinutes || 45)));
      const cleanAudience = draft.audience.trim().slice(0, 80) || 'Small Group';
      const cleanPrimary = cleanVerseRef(draft.primaryText);
      const cleanSections = sanitizeSections(draft.sections);

      const created: StudyOutline = {
        id,
        ownerId,
        title: cleanTitle,
        ...(cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
        primaryText: cleanPrimary,
        bigIdea: cleanBigIdea,
        durationMinutes: cleanDuration,
        audience: cleanAudience,
        sections: cleanSections,
        visibility: 'private',
        createdAt: now,
        updatedAt: now,
      };

      persistLocal([created, ...outlines]);

      if (canSyncCloud && firebaseUser) {
        const docPath = `users/${firebaseUser.uid}/studyOutlines/${id}`;
        try {
          await setDoc(doc(db, docPath), {
            ownerId: firebaseUser.uid,
            title: cleanTitle,
            ...(cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
            primaryText: cleanPrimary,
            bigIdea: cleanBigIdea,
            durationMinutes: cleanDuration,
            audience: cleanAudience,
            sections: cleanSections,
            visibility: 'private',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        }
      }

      return created;
    },
    [canSyncCloud, firebaseUser, outlines, persistLocal]
  );

  const updateOutline = useCallback(
    async (
      outlineId: string,
      patch: {
        title: string;
        subtitle?: string;
        primaryText: VerseRef;
        bigIdea: string;
        durationMinutes: number;
        audience: string;
        sections: StudyOutlineSection[];
      }
    ): Promise<void> => {
      const now = new Date().toISOString();
      const cleanTitle = patch.title.trim().slice(0, 140) || 'Untitled Study Outline';
      const cleanSubtitle = patch.subtitle?.trim().slice(0, 180);
      const cleanBigIdea = patch.bigIdea.trim().slice(0, 600);
      const cleanDuration = Math.max(5, Math.min(240, Math.floor(patch.durationMinutes || 45)));
      const cleanAudience = patch.audience.trim().slice(0, 80) || 'Small Group';
      const cleanPrimary = cleanVerseRef(patch.primaryText);
      const cleanSections = sanitizeSections(patch.sections);

      const nextList = outlines.map((o) =>
        o.id === outlineId
          ? {
              ...o,
              title: cleanTitle,
              subtitle: cleanSubtitle || undefined,
              primaryText: cleanPrimary,
              bigIdea: cleanBigIdea,
              durationMinutes: cleanDuration,
              audience: cleanAudience,
              sections: cleanSections,
              updatedAt: now,
            }
          : o
      );
      persistLocal(nextList);

      if (canSyncCloud && firebaseUser) {
        const docPath = `users/${firebaseUser.uid}/studyOutlines/${outlineId}`;
        try {
          const payload: Record<string, unknown> = {
            title: cleanTitle,
            primaryText: cleanPrimary,
            bigIdea: cleanBigIdea,
            durationMinutes: cleanDuration,
            audience: cleanAudience,
            sections: cleanSections,
            updatedAt: serverTimestamp(),
          };
          if (cleanSubtitle !== undefined) {
            payload.subtitle = cleanSubtitle;
          }
          await updateDoc(doc(db, docPath), payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, docPath);
        }
      }
    },
    [canSyncCloud, firebaseUser, outlines, persistLocal]
  );

  const deleteOutline = useCallback(
    async (outlineId: string): Promise<void> => {
      persistLocal(outlines.filter((o) => o.id !== outlineId));

      if (canSyncCloud && firebaseUser) {
        const docPath = `users/${firebaseUser.uid}/studyOutlines/${outlineId}`;
        try {
          await deleteDoc(doc(db, docPath));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, docPath);
        }
      }
    },
    [canSyncCloud, firebaseUser, outlines, persistLocal]
  );

  const appendSnippetToChapterOutline = useCallback(
    async (
      bookId: string,
      bookName: string,
      chapter: number,
      snippet: { heading: string; note: string; verseRef: VerseRef }
    ): Promise<StudyOutline> => {
      const existing = outlines.find(
        (o) => o.primaryText.bookId === bookId && o.primaryText.chapter === chapter
      );
      const newSection: StudyOutlineSection = {
        id: makeSectionId(),
        type: 'context',
        heading: snippet.heading.slice(0, 140),
        leaderNotes: snippet.note.slice(0, 3000),
        questions: ['What insight stands out most to you from this connection?'],
        verseRef: cleanVerseRef(snippet.verseRef),
        minutes: 5,
      };

      if (existing) {
        const nextSections = [...existing.sections, newSection].slice(0, 15);
        await updateOutline(existing.id, {
          title: existing.title,
          subtitle: existing.subtitle,
          primaryText: existing.primaryText,
          bigIdea: existing.bigIdea,
          durationMinutes: existing.durationMinutes,
          audience: existing.audience,
          sections: nextSections,
        });
        return { ...existing, sections: nextSections };
      }

      const starter = buildStarterOutlineDraft(bookId, bookName, chapter);
      starter.sections = [...starter.sections, newSection].slice(0, 15);
      return createOutline(starter);
    },
    [createOutline, outlines, updateOutline]
  );

  return {
    outlines,
    loading,
    createOutline,
    updateOutline,
    deleteOutline,
    appendSnippetToChapterOutline,
  };
}
