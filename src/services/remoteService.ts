import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';

export type RemoteNotificationKind = 'update' | 'info' | 'warning' | 'urgent';

export interface SystemStatusDoc {
  maintenanceEnabled: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  maintenanceEta?: string;
  latestVersion?: string;
  downloadUrl?: string;
  updatedBy?: string;
  updatedAt?: Date | null;
}

export interface BroadcastNotification {
  id: string;
  title: string;
  message: string;
  kind: RemoteNotificationKind;
  version?: string;
  downloadUrl?: string;
  active: boolean;
  authorUid: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export const DEFAULT_SYSTEM_STATUS: SystemStatusDoc = {
  maintenanceEnabled: false,
  maintenanceTitle: 'Przerwa techniczna',
  maintenanceMessage: 'Trwają prace konserwacyjne. Zapraszamy ponownie wkrótce.',
  maintenanceEta: '',
  latestVersion: '',
  downloadUrl: '',
  updatedAt: null,
};

function isSafeHttpsUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim().slice(0, 500);
  if (!trimmed) return '';
  return /^https:\/\/.+/.test(trimmed) ? trimmed : '';
}

function toDate(val: unknown): Date | null {
  if (val instanceof Timestamp) return val.toDate();
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate();
  }
  return null;
}

export function isAuthorizedRemoteAdmin(): boolean {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  return user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

export async function signInAdminWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAdmin() {
  await signOut(auth);
}

export function subscribeSystemStatus(
  onUpdate: (status: SystemStatusDoc) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'system/status';
  return onSnapshot(
    doc(db, 'system', 'status'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(DEFAULT_SYSTEM_STATUS);
        return;
      }
      const d = snap.data();
      onUpdate({
        maintenanceEnabled: Boolean(d.maintenanceEnabled),
        maintenanceTitle:
          typeof d.maintenanceTitle === 'string' && d.maintenanceTitle.trim()
            ? d.maintenanceTitle
            : DEFAULT_SYSTEM_STATUS.maintenanceTitle,
        maintenanceMessage:
          typeof d.maintenanceMessage === 'string' && d.maintenanceMessage.trim()
            ? d.maintenanceMessage
            : DEFAULT_SYSTEM_STATUS.maintenanceMessage,
        maintenanceEta: typeof d.maintenanceEta === 'string' ? d.maintenanceEta : '',
        latestVersion: typeof d.latestVersion === 'string' ? d.latestVersion : '',
        downloadUrl: typeof d.downloadUrl === 'string' ? isSafeHttpsUrl(d.downloadUrl) : '',
        updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
        updatedAt: toDate(d.updatedAt),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeActiveNotifications(
  onUpdate: (items: BroadcastNotification[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'notifications';
  const q = query(collection(db, path), where('active', '==', true), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      const items: BroadcastNotification[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          title: typeof d.title === 'string' ? d.title : '',
          message: typeof d.message === 'string' ? d.message : '',
          kind:
            d.kind === 'update' || d.kind === 'info' || d.kind === 'warning' || d.kind === 'urgent'
              ? d.kind
              : 'info',
          version: typeof d.version === 'string' ? d.version : '',
          downloadUrl: typeof d.downloadUrl === 'string' ? isSafeHttpsUrl(d.downloadUrl) : '',
          active: Boolean(d.active),
          authorUid: typeof d.authorUid === 'string' ? d.authorUid : '',
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        };
      });
      items.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAllNotificationsAdmin(
  onUpdate: (items: BroadcastNotification[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'notifications';
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: BroadcastNotification[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          title: typeof d.title === 'string' ? d.title : '',
          message: typeof d.message === 'string' ? d.message : '',
          kind:
            d.kind === 'update' || d.kind === 'info' || d.kind === 'warning' || d.kind === 'urgent'
              ? d.kind
              : 'info',
          version: typeof d.version === 'string' ? d.version : '',
          downloadUrl: typeof d.downloadUrl === 'string' ? isSafeHttpsUrl(d.downloadUrl) : '',
          active: Boolean(d.active),
          authorUid: typeof d.authorUid === 'string' ? d.authorUid : '',
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        };
      });
      items.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveSystemStatus(input: {
  maintenanceEnabled: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  maintenanceEta?: string;
  latestVersion?: string;
  downloadUrl?: string;
}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  const path = 'system/status';
  try {
    await setDoc(doc(db, 'system', 'status'), {
      maintenanceEnabled: input.maintenanceEnabled,
      maintenanceTitle: (input.maintenanceTitle.trim() || 'Przerwa techniczna').slice(0, 120),
      maintenanceMessage: (
        input.maintenanceMessage.trim() || 'Trwają prace konserwacyjne. Zapraszamy wkrótce.'
      ).slice(0, 1000),
      maintenanceEta: (input.maintenanceEta ?? '').trim().slice(0, 100),
      latestVersion: (input.latestVersion ?? '').trim().slice(0, 40),
      downloadUrl: isSafeHttpsUrl(input.downloadUrl),
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createBroadcastNotification(input: {
  title: string;
  message: string;
  kind: RemoteNotificationKind;
  version?: string;
  downloadUrl?: string;
}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  const safeId = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `notifications/${safeId}`;
  try {
    await setDoc(doc(db, 'notifications', safeId), {
      title: input.title.trim().slice(0, 120),
      message: input.message.trim().slice(0, 1000),
      kind: input.kind,
      version: (input.version ?? '').trim().slice(0, 40),
      downloadUrl: isSafeHttpsUrl(input.downloadUrl),
      active: true,
      authorUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function setNotificationActive(id: string, active: boolean) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  const path = `notifications/${id}`;
  try {
    await updateDoc(doc(db, 'notifications', id), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBroadcastNotification(id: string) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  const path = `notifications/${id}`;
  try {
    await deleteDoc(doc(db, 'notifications', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Cleanly closes the desktop .exe window via Tauri v2 command `exit_app`,
 * or attempts window.close() + fallback redirect on the web.
 */
export async function exitApplication(onWebFallback?: () => void): Promise<void> {
  const tauriInternals = (
    window as unknown as {
      __TAURI_INTERNALS__?: { invoke?: (cmd: string) => Promise<unknown> };
    }
  ).__TAURI_INTERNALS__;

  if (tauriInternals?.invoke) {
    try {
      await tauriInternals.invoke('exit_app');
      return;
    } catch {
      // fall through to browser fallback
    }
  }

  try {
    window.close();
  } catch {
    // ignore
  }
  onWebFallback?.();
}
