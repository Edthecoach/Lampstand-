import { deleteUser, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { decryptWithKey, isEncryptedEnvelope } from './crypto';

const USER_SUBCOLLECTIONS = [
  'highlights',
  'bookmarks',
  'notes',
  'planProgress',
  'lessonProgress',
  'studyOutlines',
  'sermons',
  'prayers',
  'groupMemberships',
] as const;

function serializeValue(val: unknown): unknown {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (Array.isArray(val)) {
    return val.map(serializeValue);
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = serializeValue(v);
    }
    return out;
  }
  return val;
}

async function maybeDecryptFields(
  record: Record<string, unknown>,
  vaultKey: CryptoKey | null
): Promise<Record<string, unknown>> {
  const out = { ...record };
  for (const field of ['title', 'body', 'answeredNote']) {
    const raw = out[field];
    if (isEncryptedEnvelope(raw)) {
      if (vaultKey) {
        try {
          out[field] = await decryptWithKey(vaultKey, raw);
          out._decryptedOnExport = true;
        } catch {
          out[field] = '[Encrypted — unlock Privacy Vault before exporting to decrypt]';
        }
      } else {
        out[field] = '[Encrypted — unlock Privacy Vault before exporting to decrypt]';
      }
    }
  }
  return out;
}

export interface ExportArchiveSummary {
  exportedAt: string;
  accountMode: 'cloud' | 'local';
  counts: Record<string, number>;
}

/**
 * Exports all private user data (profile, preferences, notes, highlights, bookmarks,
 * prayers, plans, lessons, study outlines, sermons, group memberships) to a downloadable JSON file.
 */
export async function exportAllUserData(options: {
  firebaseUser: FirebaseUser | null;
  isCloudSyncReady: boolean;
  vaultKey: CryptoKey | null;
}): Promise<ExportArchiveSummary> {
  const { firebaseUser, isCloudSyncReady, vaultKey } = options;
  const exportedAt = new Date().toISOString();
  const payload: Record<string, unknown> = {
    schema: 'lampstand-export-v1',
    exportedAt,
    privacyNotice:
      'This archive contains only your personal study data. Public-domain Scripture text is stored by canonical reference and never duplicated here.',
  };

  const counts: Record<string, number> = {};

  if (firebaseUser && isCloudSyncReady) {
    const uid = firebaseUser.uid;
    const profileSnap = await getDoc(doc(db, 'users', uid));
    payload.profile = profileSnap.exists() ? serializeValue(profileSnap.data()) : null;

    for (const sub of USER_SUBCOLLECTIONS) {
      const ownerField = sub === 'groupMemberships' ? 'uid' : 'ownerId';
      const snap = await getDocs(
        query(collection(db, 'users', uid, sub), where(ownerField, '==', uid), limit(500))
      );
      const rows: Record<string, unknown>[] = [];
      for (const d of snap.docs) {
        const serialized = { id: d.id, ...(serializeValue(d.data()) as Record<string, unknown>) };
        rows.push(
          sub === 'prayers' || sub === 'notes'
            ? await maybeDecryptFields(serialized, vaultKey)
            : serialized
        );
      }
      payload[sub] = rows;
      counts[sub] = rows.length;
    }
  } else {
    // Export local device data for guest or unverified sessions
    const localData: Record<string, unknown> = {};
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith('lampstand_')) continue;
      try {
        const raw = window.localStorage.getItem(key);
        localData[key] = raw ? JSON.parse(raw) : null;
      } catch {
        localData[key] = window.localStorage.getItem(key);
      }
    }
    payload.localDeviceStorage = localData;
    counts.localKeys = Object.keys(localData).length;
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const datePart = exportedAt.slice(0, 10);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `lampstand-data-export-${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return {
    exportedAt,
    accountMode: firebaseUser && isCloudSyncReady ? 'cloud' : 'local',
    counts,
  };
}

/**
 * Clears all Lampstand keys stored locally on this browser.
 */
export function clearAllLocalLampstandData(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith('lampstand_')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));

    const sessionKeys: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const key = window.sessionStorage.key(i);
      if (key && key.startsWith('lampstand_')) {
        sessionKeys.push(key);
      }
    }
    sessionKeys.forEach((k) => window.sessionStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
}

/**
 * Permanently deletes all user-owned Firestore documents, group memberships,
 * local device storage, and the Firebase Auth user account.
 */
export async function deleteAccountAndAllData(
  firebaseUser: FirebaseUser | null,
  isCloudSyncReady: boolean
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (firebaseUser && isCloudSyncReady) {
      const uid = firebaseUser.uid;

      // 1. Remove user from any joined small groups before deleting private membership index
      const membershipsSnap = await getDocs(
        query(collection(db, 'users', uid, 'groupMemberships'), where('uid', '==', uid), limit(50))
      );
      for (const mDoc of membershipsSnap.docs) {
        const groupId = mDoc.data().groupId as string | undefined;
        if (groupId) {
          try {
            await deleteDoc(doc(db, 'groups', groupId, 'members', uid));
          } catch {
            // Continue even if group was already deleted
          }
        }
      }

      // 2. Delete all documents inside every private user subcollection in batches
      for (const sub of USER_SUBCOLLECTIONS) {
        const ownerField = sub === 'groupMemberships' ? 'uid' : 'ownerId';
        const snap = await getDocs(
          query(collection(db, 'users', uid, sub), where(ownerField, '==', uid), limit(450))
        );
        if (!snap.empty) {
          const batch = writeBatch(db);
          snap.docs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }

      // 3. Delete user profile document
      await deleteDoc(doc(db, 'users', uid));
    }

    // 4. Clear local device cache
    clearAllLocalLampstandData();

    // 5. Delete Firebase Auth account
    if (firebaseUser) {
      await deleteUser(firebaseUser);
    }

    return { ok: true };
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === 'auth/requires-recent-login') {
      return {
        ok: false,
        error:
          'For your security, Firebase requires a recent sign-in before deleting an account. Please sign out, sign back in, and click Delete account again.',
      };
    }
    return {
      ok: false,
      error: 'Account deletion could not be completed right now. Please try again shortly.',
    };
  }
}
