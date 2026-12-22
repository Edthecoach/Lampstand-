import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyQueueToSermons,
  enqueueCoalescedOp,
  sanitizePatch,
  type PendingSermonOp,
  type UpdateSermonPatch,
} from '../src/features/preach/sermonQueue.ts';
import {
  clearOfflineVerseSnapshot,
  makePassageCacheKey,
  readOfflineVerseSnapshot,
  readPulpitDisplaySettings,
  readPulpitSession,
  writeOfflineVerseSnapshot,
  writePulpitDisplaySettings,
  writePulpitSession,
} from '../src/features/preach/pulpitSessionStorage.ts';
import {
  createVaultMetadata,
  decryptWithKey,
  encryptWithKey,
  isEncryptedEnvelope,
  verifyAndUnlockVault,
} from '../src/core/privacy/crypto.ts';
import type { Sermon } from '../src/core/types/models.ts';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  (globalThis as unknown as { window: { localStorage: typeof mockStorage } }).window = {
    localStorage: mockStorage,
  };
}

function makeSampleSermon(id: string, updatedAt: string): Sermon {
  return {
    id,
    ownerId: 'user_1',
    title: 'Light of the World',
    primaryText: { bookId: 'MAT', chapter: 5, verseStart: 14, verseEnd: 16 },
    supportingTexts: [],
    bigIdea: 'Christ shines through ordinary faithfulness.',
    topics: ['light', 'witness'],
    status: 'drafting',
    blocks: [
      { id: 'b1', type: 'heading', label: 'Opening', content: 'Welcome and context.' },
      { id: 'b2', type: 'point', label: 'Point 1', content: 'A city on a hill cannot be hidden.' },
    ],
    estimatedMinutes: 30,
    visibility: 'private',
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt,
  };
}

describe('Sermon Save, Offline Queue Coalescing & Pulpit Restore', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
  });

  it('sanitizes sermon patches safely (bounds, topics, date format, blocks)', () => {
    const patch: UpdateSermonPatch = {
      title: '   ',
      preachDate: 'not-a-date',
      primaryText: { bookId: ' mat ', chapter: 999, verseStart: 0, verseEnd: 15 },
      supportingTexts: [],
      bigIdea: '  Grace in weakness  ',
      topics: ['#Grace', 'grace', '  Faith  ', ''],
      status: 'ready',
      blocks: [
        { id: 'bad id!@#', type: 'point', label: '  Main Point  ', durationMinutes: 999 },
      ],
      estimatedMinutes: 250,
    };

    const clean = sanitizePatch(patch);
    assert.equal(clean.title, 'Untitled Sermon');
    assert.equal(clean.preachDate, '');
    assert.equal(clean.primaryText.bookId, 'MAT');
    assert.equal(clean.primaryText.chapter, 150);
    assert.equal(clean.primaryText.verseStart, 1);
    assert.equal(clean.primaryText.verseEnd, 15);
    assert.deepEqual(clean.topics, ['grace', 'faith']);
    assert.equal(clean.estimatedMinutes, 120);
    assert.equal(clean.blocks[0].durationMinutes, 60);
    assert.equal(clean.blocks[0].label, 'Main Point');
  });

  it('coalesces offline create + update + delete ops cleanly without losing edits', () => {
    const sermon = makeSampleSermon('sm_offline_1', '2026-01-02T09:00:00.000Z');
    let queue: PendingSermonOp[] = [];

    queue = enqueueCoalescedOp(queue, { type: 'create', sermonId: sermon.id, sermon });
    assert.equal(queue.length, 1);

    // Updating an offline-created sermon merges directly into the pending create op
    queue = enqueueCoalescedOp(queue, {
      type: 'update',
      sermonId: sermon.id,
      updatedAt: '2026-01-02T09:15:00.000Z',
      patch: {
        title: 'Light of the World (Revised)',
        primaryText: sermon.primaryText,
        supportingTexts: [],
        bigIdea: sermon.bigIdea,
        topics: ['light', 'mercy'],
        status: 'ready',
        blocks: sermon.blocks,
        estimatedMinutes: 28,
      },
    });
    assert.equal(queue.length, 1);
    assert.equal(queue[0].type, 'create');

    const restored = applyQueueToSermons([], queue);
    assert.equal(restored.length, 1);
    assert.equal(restored[0].title, 'Light of the World (Revised)');
    assert.equal(restored[0].status, 'ready');
    assert.equal(restored[0].estimatedMinutes, 28);

    // Deleting an unsynced offline-created sermon removes the pending op entirely
    queue = enqueueCoalescedOp(queue, { type: 'delete', sermonId: sermon.id });
    assert.equal(queue.length, 0);
    assert.equal(applyQueueToSermons([], queue).length, 0);
  });

  it('applies queued updates and deletes over cloud-hydrated sermons in reverse updatedAt order', () => {
    const older = makeSampleSermon('sm_1', '2026-01-01T10:00:00.000Z');
    const newer = makeSampleSermon('sm_2', '2026-01-03T10:00:00.000Z');
    let queue: PendingSermonOp[] = [];

    queue = enqueueCoalescedOp(queue, {
      type: 'update',
      sermonId: older.id,
      updatedAt: '2026-01-05T12:00:00.000Z',
      patch: {
        title: 'Updated Older Sermon',
        primaryText: older.primaryText,
        supportingTexts: [],
        bigIdea: older.bigIdea,
        topics: older.topics,
        status: 'preached',
        blocks: older.blocks,
        estimatedMinutes: 35,
      },
    });
    queue = enqueueCoalescedOp(queue, { type: 'delete', sermonId: newer.id });

    const merged = applyQueueToSermons([older, newer], queue);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].id, 'sm_1');
    assert.equal(merged[0].title, 'Updated Older Sermon');
    assert.equal(merged[0].status, 'preached');
  });

  it('persists and restores pulpit delivery sessions, display settings, and offline verse snapshots', () => {
    writePulpitDisplaySettings({
      fontSizePx: 32,
      lineHeight: 1.8,
      maxWidthCh: 58,
      surface: 'dark-stage',
      chimeEnabled: true,
      dimSpokenBlocks: true,
      showBlockTimings: false,
    });
    const display = readPulpitDisplaySettings();
    assert.equal(display.fontSizePx, 32);
    assert.equal(display.surface, 'dark-stage');
    assert.equal(display.chimeEnabled, true);
    assert.equal(display.showBlockTimings, false);

    writePulpitSession('sm_1', {
      activeBlockId: 'b2',
      spokenBlockIds: ['b1'],
      liveBlockHighlights: { b2: 'amber' },
      inlineHighlights: { b2: ['city on a hill'] },
      targetMinutes: 30,
      elapsedSeconds: 485,
      updatedAt: new Date().toISOString(),
    });
    const session = readPulpitSession('sm_1', 30);
    assert.equal(session.activeBlockId, 'b2');
    assert.deepEqual(session.spokenBlockIds, ['b1']);
    assert.equal(session.liveBlockHighlights.b2, 'amber');
    assert.equal(session.elapsedSeconds, 485);

    const key = makePassageCacheKey({ bookId: 'MAT', chapter: 5, verseStart: 14, verseEnd: 16 });
    writeOfflineVerseSnapshot('sm_1', {
      translationId: 'WEB',
      cachedAt: '2026-01-05T08:00:00.000Z',
      passages: {
        [key]: {
          refLabel: 'Matthew 5:14–16',
          verses: [
            {
              id: 'WEB:MAT.5.14',
              translationId: 'WEB',
              bookId: 'MAT',
              bookName: 'Matthew',
              testament: 'NT',
              chapter: 5,
              verse: 14,
              text: 'You are the light of the world.',
            },
          ],
        },
      },
    });
    const snapshot = readOfflineVerseSnapshot('sm_1');
    assert.ok(snapshot);
    assert.equal(snapshot.passages[key].verses[0].text, 'You are the light of the world.');

    clearOfflineVerseSnapshot('sm_1');
    assert.equal(readOfflineVerseSnapshot('sm_1'), null);
  });

  it('encrypts and decrypts private entries with AES-256-GCM and rejects wrong passphrases', async () => {
    const { salt, check, key } = await createVaultMetadata('grace-and-peace-2026');
    const secretPrayer = 'Lord, give wisdom for our family decision this week.';

    const cipher = await encryptWithKey(key, secretPrayer);
    assert.equal(isEncryptedEnvelope(cipher), true);
    assert.equal(cipher.includes(secretPrayer), false);

    const unlockedKey = await verifyAndUnlockVault('grace-and-peace-2026', salt, check);
    assert.ok(unlockedKey);
    const decrypted = await decryptWithKey(unlockedKey, cipher);
    assert.equal(decrypted, secretPrayer);

    const wrongKey = await verifyAndUnlockVault('wrong-passphrase', salt, check);
    assert.equal(wrongKey, null);
  });
});
