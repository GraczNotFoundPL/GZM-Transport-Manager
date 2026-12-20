import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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
import { AuthSession } from '../data/authUsers';
import { APP_VERSION } from '../constants/version';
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
 * Beta Accounts (managed live in Firestore without rebuilding .exe)
 */
export interface BetaAccountRecord {
  username: string;
  displayName: string;
  role: string;
  isAdmin: boolean;
  enabled: boolean;
  mustChangePassword: boolean;
  sessionVersion: number;
  passwordSalt: string;
  passwordHash: string;
  updatedBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type SessionInvalidationReason = 'blocked' | 'password_reset' | 'session_revoked';

export type RemoteLoginResult =
  | { status: 'ok'; session: AuthSession }
  | { status: 'blocked' }
  | { status: 'invalid' }
  | { status: 'not_found' };

export function normalizeBetaUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidBetaUsername(username: string): boolean {
  return /^[a-z0-9_-]{3,32}$/.test(username);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSaltHex(lengthBytes = 12): string {
  const bytes = new Uint8Array(lengthBytes);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashPasswordWithSalt(password: string, saltHex: string): Promise<string> {
  const data = new TextEncoder().encode(`${saltHex}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export async function verifyBetaAccountRemote(
  rawUsername: string,
  password: string
): Promise<RemoteLoginResult> {
  const username = normalizeBetaUsername(rawUsername);
  if (!isValidBetaUsername(username)) {
    return { status: 'not_found' };
  }
  const path = `betaAccounts/${username}`;
  try {
    const snap = await getDoc(doc(db, 'betaAccounts', username));
    if (!snap.exists()) return { status: 'not_found' };
    const d = snap.data();
    if (d.enabled === false) return { status: 'blocked' };
    if (typeof d.passwordSalt !== 'string' || typeof d.passwordHash !== 'string') {
      return { status: 'invalid' };
    }
    const candidateHash = await hashPasswordWithSalt(password, d.passwordSalt);
    if (candidateHash !== d.passwordHash) return { status: 'invalid' };
    return {
      status: 'ok',
      session: {
        username,
        displayName: typeof d.displayName === 'string' && d.displayName.trim() ? d.displayName : username,
        role: typeof d.role === 'string' && d.role.trim() ? d.role : 'Betatester',
        depot: 'Program betatestów GZM',
        isAdmin: Boolean(d.isAdmin),
        mustChangePassword: Boolean(d.mustChangePassword),
        sessionVersion: typeof d.sessionVersion === 'number' && d.sessionVersion >= 1 ? d.sessionVersion : 1,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeBetaAccountStatus(
  rawUsername: string,
  currentSessionVersion: number,
  onInvalidated: (reason: SessionInvalidationReason) => void
): () => void {
  const username = normalizeBetaUsername(rawUsername);
  if (!isValidBetaUsername(username)) return () => {};
  return onSnapshot(
    doc(db, 'betaAccounts', username),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      if (d.enabled === false) {
        onInvalidated('blocked');
        return;
      }
      if (d.mustChangePassword === true) {
        onInvalidated('password_reset');
        return;
      }
      const remoteVersion =
        typeof d.sessionVersion === 'number' && d.sessionVersion >= 1 ? d.sessionVersion : 1;
      if (remoteVersion !== currentSessionVersion) {
        onInvalidated('session_revoked');
      }
    },
    () => {
      // ignore offline errors
    }
  );
}

export function subscribeBetaAccountsAdmin(
  onUpdate: (items: BetaAccountRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'betaAccounts';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: BetaAccountRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          username: docSnap.id,
          displayName: typeof d.displayName === 'string' ? d.displayName : docSnap.id,
          role: typeof d.role === 'string' ? d.role : 'Betatester',
          isAdmin: Boolean(d.isAdmin),
          enabled: d.enabled !== false,
          mustChangePassword: Boolean(d.mustChangePassword),
          sessionVersion:
            typeof d.sessionVersion === 'number' && d.sessionVersion >= 1 ? d.sessionVersion : 1,
          passwordSalt: typeof d.passwordSalt === 'string' ? d.passwordSalt : '',
          passwordHash: typeof d.passwordHash === 'string' ? d.passwordHash : '',
          updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : '',
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        };
      });
      items.sort((a, b) => a.username.localeCompare(b.username, 'pl'));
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

export async function createBetaAccount(input: {
  username: string;
  password: string;
  displayName: string;
  role: string;
  isAdmin: boolean;
}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  const username = normalizeBetaUsername(input.username);
  if (!isValidBetaUsername(username)) {
    throw new Error('Login może mieć 3–32 znaki: małe litery a-z, cyfry, _ lub -.');
  }
  if (input.password.length < 4) {
    throw new Error('Hasło musi mieć minimum 4 znaki.');
  }
  const salt = generateSaltHex(12);
  const hash = await hashPasswordWithSalt(input.password, salt);
  const path = `betaAccounts/${username}`;
  try {
    await setDoc(doc(db, 'betaAccounts', username), {
      username,
      displayName: (input.displayName.trim() || username).slice(0, 80),
      role: (input.role.trim() || (input.isAdmin ? 'Główny betatester' : 'Betatester')).slice(0, 60),
      isAdmin: Boolean(input.isAdmin),
      enabled: true,
      mustChangePassword: false,
      sessionVersion: 1,
      passwordSalt: salt,
      passwordHash: hash,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function setBetaAccountEnabled(username: string, enabled: boolean) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  const normalized = normalizeBetaUsername(username);
  const path = `betaAccounts/${normalized}`;
  try {
    await updateDoc(doc(db, 'betaAccounts', normalized), {
      enabled,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetBetaAccountPassword(
  username: string,
  newPassword: string,
  currentSessionVersion = 1
) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  if (newPassword.length < 4) {
    throw new Error('Nowe hasło musi mieć minimum 4 znaki.');
  }
  const normalized = normalizeBetaUsername(username);
  const salt = generateSaltHex(12);
  const hash = await hashPasswordWithSalt(newPassword, salt);
  const nextVersion = (currentSessionVersion >= 1 ? currentSessionVersion : 1) + 1;
  const path = `betaAccounts/${normalized}`;
  try {
    await updateDoc(doc(db, 'betaAccounts', normalized), {
      passwordSalt: salt,
      passwordHash: hash,
      mustChangePassword: false,
      sessionVersion: nextVersion,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function triggerBetaPasswordReset(username: string, currentSessionVersion = 1) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  const normalized = normalizeBetaUsername(username);
  const nextVersion = (currentSessionVersion >= 1 ? currentSessionVersion : 1) + 1;
  const path = `betaAccounts/${normalized}`;
  try {
    await updateDoc(doc(db, 'betaAccounts', normalized), {
      mustChangePassword: true,
      sessionVersion: nextVersion,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function completeForcedPasswordChange(
  username: string,
  newPassword: string,
  currentSessionVersion = 1
): Promise<number> {
  if (newPassword.length < 4) {
    throw new Error('Nowe hasło musi mieć minimum 4 znaki.');
  }
  const normalized = normalizeBetaUsername(username);
  if (!isValidBetaUsername(normalized)) {
    throw new Error('Nieprawidłowy login konta.');
  }
  const salt = generateSaltHex(12);
  const hash = await hashPasswordWithSalt(newPassword, salt);
  const nextVersion = (currentSessionVersion >= 1 ? currentSessionVersion : 1) + 1;
  const path = `betaAccounts/${normalized}`;
  try {
    await updateDoc(doc(db, 'betaAccounts', normalized), {
      passwordSalt: salt,
      passwordHash: hash,
      mustChangePassword: false,
      sessionVersion: nextVersion,
      updatedAt: serverTimestamp(),
    });
    return nextVersion;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBetaAccount(username: string) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  const normalized = normalizeBetaUsername(username);
  const path = `betaAccounts/${normalized}`;
  try {
    await deleteDoc(doc(db, 'betaAccounts', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Bug reports & feature ideas submitted by betatesters (admin-readable only)
 */
export type BugReportCategory = 'bug' | 'idea' | 'other';
export type BugReportStatus = 'new' | 'reviewed' | 'resolved';

export interface BugReportRecord {
  id: string;
  reporterUsername: string;
  reporterDisplayName: string;
  category: BugReportCategory;
  title: string;
  description: string;
  appVersion: string;
  status: BugReportStatus;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export async function submitBugReport(input: {
  reporterUsername: string;
  reporterDisplayName: string;
  category: BugReportCategory;
  title: string;
  description: string;
  appVersion: string;
}) {
  const id = `bug-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `bugReports/${id}`;
  try {
    await setDoc(doc(db, 'bugReports', id), {
      reporterUsername: (input.reporterUsername.trim() || 'anon').slice(0, 40),
      reporterDisplayName: (input.reporterDisplayName.trim() || 'Betatester').slice(0, 80),
      category: input.category,
      title: input.title.trim().slice(0, 120),
      description: input.description.trim().slice(0, 1500),
      appVersion: (input.appVersion.trim() || APP_VERSION).slice(0, 40),
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeBugReportsAdmin(
  onUpdate: (items: BugReportRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'bugReports';
  return onSnapshot(
    query(collection(db, path), limit(50)),
    (snap) => {
      const items: BugReportRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          reporterUsername: typeof d.reporterUsername === 'string' ? d.reporterUsername : '',
          reporterDisplayName: typeof d.reporterDisplayName === 'string' ? d.reporterDisplayName : '',
          category: d.category === 'idea' || d.category === 'other' ? d.category : 'bug',
          title: typeof d.title === 'string' ? d.title : '',
          description: typeof d.description === 'string' ? d.description : '',
          appVersion: typeof d.appVersion === 'string' ? d.appVersion : '',
          status:
            d.status === 'reviewed' || d.status === 'resolved' ? d.status : 'new',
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

export async function updateBugReportStatus(id: string, status: BugReportStatus) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  const path = `bugReports/${id}`;
  try {
    await updateDoc(doc(db, 'bugReports', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBugReport(id: string) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  const path = `bugReports/${id}`;
  try {
    await deleteDoc(doc(db, 'bugReports', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Account change requests (username / displayName / password reset — never stores plaintext passwords!)
 */
export type AccountRequestStatus = 'pending' | 'approved' | 'rejected';

export interface AccountChangeRequestRecord {
  id: string;
  currentUsername: string;
  currentDisplayName: string;
  requestedUsername: string;
  requestedDisplayName: string;
  requestedPasswordChange: boolean;
  reason: string;
  status: AccountRequestStatus;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export async function submitAccountChangeRequest(input: {
  currentUsername: string;
  currentDisplayName: string;
  requestedUsername?: string;
  requestedDisplayName?: string;
  requestedPasswordChange: boolean;
  reason?: string;
}) {
  const id = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `accountRequests/${id}`;
  try {
    await setDoc(doc(db, 'accountRequests', id), {
      currentUsername: (input.currentUsername.trim() || 'anon').slice(0, 40),
      currentDisplayName: (input.currentDisplayName.trim() || 'Betatester').slice(0, 80),
      requestedUsername: (input.requestedUsername ?? '').trim().toLowerCase().slice(0, 32),
      requestedDisplayName: (input.requestedDisplayName ?? '').trim().slice(0, 80),
      requestedPasswordChange: Boolean(input.requestedPasswordChange),
      reason: (input.reason ?? '').trim().slice(0, 500),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeAccountRequestsAdmin(
  onUpdate: (items: AccountChangeRequestRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'accountRequests';
  return onSnapshot(
    query(collection(db, path), limit(50)),
    (snap) => {
      const items: AccountChangeRequestRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          currentUsername: typeof d.currentUsername === 'string' ? d.currentUsername : '',
          currentDisplayName: typeof d.currentDisplayName === 'string' ? d.currentDisplayName : '',
          requestedUsername: typeof d.requestedUsername === 'string' ? d.requestedUsername : '',
          requestedDisplayName:
            typeof d.requestedDisplayName === 'string' ? d.requestedDisplayName : '',
          requestedPasswordChange: Boolean(d.requestedPasswordChange),
          reason: typeof d.reason === 'string' ? d.reason : '',
          status:
            d.status === 'approved' || d.status === 'rejected' ? d.status : 'pending',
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

export async function updateAccountRequestStatus(id: string, status: AccountRequestStatus) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  const path = `accountRequests/${id}`;
  try {
    await updateDoc(doc(db, 'accountRequests', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAccountRequest(id: string) {
  const user = auth.currentUser;
  if (!user) throw new Error('Najpierw zaloguj się kontem administratora Google.');
  const path = `accountRequests/${id}`;
  try {
    await deleteDoc(doc(db, 'accountRequests', id));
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
