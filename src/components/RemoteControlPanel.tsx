import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Bell,
  Cloud,
  Eye,
  EyeOff,
  LogIn,
  LogOut,
  Send,
  Trash2,
  Wrench,
  UserPlus,
  Users,
  Ban,
  CheckCircle2,
  KeyRound,
  RotateCcw,
  Bug,
  UserCog,
} from 'lucide-react';
import { auth, ADMIN_EMAIL } from '../firebase';
import {
  AccountChangeRequestRecord,
  BetaAccountRecord,
  BroadcastNotification,
  BugReportRecord,
  DEFAULT_SYSTEM_STATUS,
  RemoteNotificationKind,
  SystemStatusDoc,
  createBetaAccount,
  createBroadcastNotification,
  deleteAccountRequest,
  deleteBetaAccount,
  deleteBroadcastNotification,
  deleteBugReport,
  resetBetaAccountPassword,
  saveSystemStatus,
  setBetaAccountEnabled,
  setNotificationActive,
  signInAdminWithGoogle,
  signOutAdmin,
  subscribeAccountRequestsAdmin,
  subscribeAllNotificationsAdmin,
  subscribeBetaAccountsAdmin,
  subscribeBugReportsAdmin,
  subscribeSystemStatus,
  triggerBetaPasswordReset,
  updateAccountRequestStatus,
  updateBugReportStatus,
} from '../services/remoteService';

export const RemoteControlPanel: React.FC = () => {
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [maintenanceTitle, setMaintenanceTitle] = useState(DEFAULT_SYSTEM_STATUS.maintenanceTitle);
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    DEFAULT_SYSTEM_STATUS.maintenanceMessage
  );
  const [maintenanceEta, setMaintenanceEta] = useState('');
  const [latestVersion, setLatestVersion] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');

  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifKind, setNotifKind] = useState<RemoteNotificationKind>('update');
  const [notifVersion, setNotifVersion] = useState('');
  const [notifUrl, setNotifUrl] = useState('');
  const [notifications, setNotifications] = useState<BroadcastNotification[]>([]);

  const [betaAccounts, setBetaAccounts] = useState<BetaAccountRecord[]>([]);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState('Betatester');
  const [newIsAdmin, setNewIsAdmin] = useState(false);
  const [editingPwUser, setEditingPwUser] = useState<string | null>(null);
  const [editingPwValue, setEditingPwValue] = useState('');
  const [bugReports, setBugReports] = useState<BugReportRecord[]>([]);
  const [accountRequests, setAccountRequests] = useState<AccountChangeRequestRecord[]>([]);

  const isAuthorizedAdmin =
    Boolean(fbUser?.emailVerified) &&
    fbUser?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => setFbUser(u));
  }, []);

  useEffect(() => {
    const unsub = subscribeSystemStatus(
      (s: SystemStatusDoc) => {
        setMaintenanceEnabled(s.maintenanceEnabled);
        setMaintenanceTitle(s.maintenanceTitle);
        setMaintenanceMessage(s.maintenanceMessage);
        setMaintenanceEta(s.maintenanceEta ?? '');
        setLatestVersion(s.latestVersion ?? '');
        setDownloadUrl(s.downloadUrl ?? '');
      },
      () => {
        // ignore offline
      }
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!isAuthorizedAdmin) {
      setNotifications([]);
      setBetaAccounts([]);
      setBugReports([]);
      setAccountRequests([]);
      return;
    }
    const unsubNotifs = subscribeAllNotificationsAdmin(
      (items) => setNotifications(items),
      (err) => setStatusMsg({ kind: 'err', text: err.message })
    );
    const unsubUsers = subscribeBetaAccountsAdmin(
      (items) => setBetaAccounts(items),
      (err) => setStatusMsg({ kind: 'err', text: err.message })
    );
    const unsubBugs = subscribeBugReportsAdmin(
      (items) => setBugReports(items),
      (err) => setStatusMsg({ kind: 'err', text: err.message })
    );
    const unsubReqs = subscribeAccountRequestsAdmin(
      (items) => setAccountRequests(items),
      (err) => setStatusMsg({ kind: 'err', text: err.message })
    );
    return () => {
      unsubNotifs();
      unsubUsers();
      unsubBugs();
      unsubReqs();
    };
  }, [isAuthorizedAdmin]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setBusy(true);
    try {
      await createBetaAccount({
        username: newUsername,
        password: newPassword,
        displayName: newDisplayName,
        role: newRole,
        isAdmin: newIsAdmin,
      });
      setStatusMsg({
        kind: 'ok',
        text: `Dodano konto betatestera „${newUsername.trim().toLowerCase()}”. Może zalogować się od razu.`,
      });
      setNewUsername('');
      setNewPassword('');
      setNewDisplayName('');
      setNewRole('Betatester');
      setNewIsAdmin(false);
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Nie udało się utworzyć konta.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResetPw = async (acc: BetaAccountRecord) => {
    setStatusMsg(null);
    setBusy(true);
    try {
      await resetBetaAccountPassword(acc.username, editingPwValue, acc.sessionVersion);
      setEditingPwUser(null);
      setEditingPwValue('');
      setStatusMsg({
        kind: 'ok',
        text: `Zmieniono hasło dla „${acc.username}” i wylogowano zapamiętane sesje.`,
      });
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Nie udało się zmienić hasła.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleForcePasswordReset = async (acc: BetaAccountRecord) => {
    setStatusMsg(null);
    setBusy(true);
    try {
      await triggerBetaPasswordReset(acc.username, acc.sessionVersion);
      setStatusMsg({
        kind: 'ok',
        text: `Wymuszono reset hasła dla „${acc.username}”. Użytkownik został wylogowany — po zalogowaniu starym hasłem zobaczy okienko zmiany hasła.`,
      });
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Nie udało się wymusić resetu hasła.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async () => {
    setStatusMsg(null);
    setBusy(true);
    try {
      await signInAdminWithGoogle();
    } catch (e) {
      setStatusMsg({
        kind: 'err',
        text: e instanceof Error ? e.message : 'Nie udało się zalogować.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveStatus = async (overrideMaintenance?: boolean) => {
    setStatusMsg(null);
    setBusy(true);
    try {
      const nextVal =
        typeof overrideMaintenance === 'boolean' ? overrideMaintenance : maintenanceEnabled;
      await saveSystemStatus({
        maintenanceEnabled: nextVal,
        maintenanceTitle,
        maintenanceMessage,
        maintenanceEta,
        latestVersion,
        downloadUrl,
      });
      setMaintenanceEnabled(nextVal);
      setStatusMsg({
        kind: 'ok',
        text: nextVal
          ? 'Przerwa techniczna została WŁĄCZONA (gra jest teraz zablokowana dla graczy).'
          : 'Zapisano status serwera.',
      });
    } catch (e) {
      setStatusMsg({
        kind: 'err',
        text: e instanceof Error ? e.message : 'Błąd zapisu statusu.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSendNotif = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMessage.trim()) return;
    setStatusMsg(null);
    setBusy(true);
    try {
      await createBroadcastNotification({
        title: notifTitle,
        message: notifMessage,
        kind: notifKind,
        version: notifVersion,
        downloadUrl: notifUrl,
      });
      setNotifTitle('');
      setNotifMessage('');
      setNotifVersion('');
      setNotifUrl('');
      setStatusMsg({ kind: 'ok', text: 'Powiadomienie zostało wysłane do wszystkich graczy.' });
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Nie udało się wysłać powiadomienia.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[#F5B700]" />
            Zdalne zarządzanie online (strona projektu + gra / .exe)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Wysyłaj powiadomienia o aktualizacjach oraz włączaj przerwę techniczną w czasie rzeczywistym.
          </p>
        </div>
        {fbUser ? (
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-slate-300">
              {fbUser.email}
            </span>
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="px-2.5 py-1.5 text-xs font-semibold bg-[#12161F] border border-[#273041] text-slate-300 hover:text-white rounded-lg inline-flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              Wyloguj Google
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={handleLogin}
            className="px-3.5 py-2 text-xs font-bold bg-[#F5B700] hover:bg-[#fbbf24] text-[#050608] rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <LogIn className="w-3.5 h-3.5" />
            Zaloguj Google (Admin online)
          </button>
        )}
      </div>

      {statusMsg && (
        <div
          className={`px-3.5 py-2 rounded-lg text-xs border ${
            statusMsg.kind === 'ok'
              ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-200'
              : 'bg-red-950/50 border-red-800/70 text-red-200'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {!isAuthorizedAdmin ? (
        <div className="p-4 rounded-lg bg-[#12161F] border border-[#273041] text-xs text-slate-300">
          {fbUser
            ? 'Zalogowane konto Google nie posiada uprawnień administratora online.'
            : 'Zaloguj się autoryzowanym kontem Google, aby zdalnie włączać przerwę techniczną i wysyłać powiadomienia. To samo możesz robić z poziomu strony projektu na GitHub Pages.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Maintenance Mode */}
          <div className="p-4 rounded-xl bg-[#12161F] border border-[#273041] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-[#F5B700]" />
                Przerwa techniczna i wersja
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveStatus(!maintenanceEnabled)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                  maintenanceEnabled
                    ? 'bg-red-600 hover:bg-red-500 text-white'
                    : 'bg-emerald-700 hover:bg-emerald-600 text-white'
                }`}
              >
                {maintenanceEnabled ? 'WYŁĄCZ PRZERWĘ' : 'WŁĄCZ PRZERWĘ'}
              </button>
            </div>
            <input
              type="text"
              value={maintenanceTitle}
              onChange={(e) => setMaintenanceTitle(e.target.value)}
              maxLength={120}
              placeholder="Nagłówek (np. Przerwa techniczna)"
              className="w-full px-3 py-1.5 text-xs bg-[#0D1016] border border-[#273041] rounded-lg text-white"
            />
            <textarea
              value={maintenanceMessage}
              onChange={(e) => setMaintenanceMessage(e.target.value)}
              maxLength={1000}
              rows={2}
              placeholder="Treść wyświetlana graczom podczas przerwy..."
              className="w-full px-3 py-1.5 text-xs bg-[#0D1016] border border-[#273041] rounded-lg text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={maintenanceEta}
                onChange={(e) => setMaintenanceEta(e.target.value)}
                maxLength={100}
                placeholder="Powrót (np. ok. 19:00)"
                className="px-3 py-1.5 text-xs bg-[#0D1016] border border-[#273041] rounded-lg text-white"
              />
              <input
                type="text"
                value={latestVersion}
                onChange={(e) => setLatestVersion(e.target.value)}
                maxLength={40}
                placeholder="Wersja (np. 0.2.0)"
                className="px-3 py-1.5 text-xs bg-[#0D1016] border border-[#273041] rounded-lg text-white"
              />
            </div>
            <input
              type="url"
              value={downloadUrl}
              onChange={(e) => setDownloadUrl(e.target.value)}
              maxLength={500}
              placeholder="Link HTTPS do .exe w GitHub Releases (opcjonalnie)"
              className="w-full px-3 py-1.5 text-xs bg-[#0D1016] border border-[#273041] rounded-lg text-white"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveStatus()}
              className="w-full py-2 text-xs font-bold bg-[#1B2230] border border-[#2E3A50] hover:border-[#F5B700] text-white rounded-lg"
            >
              Zapisz ustawienia statusu
            </button>
          </div>

          {/* Notifications composer */}
          <form
            onSubmit={handleSendNotif}
            className="p-4 rounded-xl bg-[#12161F] border border-[#273041] space-y-3"
          >
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-[#F5B700]" />
              Wyślij powiadomienie do graczy
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={notifKind}
                onChange={(e) => setNotifKind(e.target.value as RemoteNotificationKind)}
                className="px-3 py-1.5 text-xs bg-[#0D1016] border border-[#273041] rounded-lg text-white"
              >
                <option value="update">Aktualizacja</option>
                <option value="info">Informacja</option>
                <option value="warning">Ważne</option>
                <option value="urgent">Pilne</option>
              </select>
              <input
                type="text"
                value={notifVersion}
                onChange={(e) => setNotifVersion(e.target.value)}
                maxLength={40}
                placeholder="Wersja (np. 0.2.1)"
                className="px-3 py-1.5 text-xs bg-[#0D1016] border border-[#273041] rounded-lg text-white"
              />
            </div>
            <input
              type="text"
              required
              value={notifTitle}
              onChange={(e) => setNotifTitle(e.target.value)}
              maxLength={120}
              placeholder="Tytuł powiadomienia"
              className="w-full px-3 py-1.5 text-xs bg-[#0D1016] border border-[#273041] rounded-lg text-white"
            />
            <textarea
              required
              value={notifMessage}
              onChange={(e) => setNotifMessage(e.target.value)}
              maxLength={1000}
              rows={2}
              placeholder="Treść wiadomości (np. co nowego w aktualizacji)..."
              className="w-full px-3 py-1.5 text-xs bg-[#0D1016] border border-[#273041] rounded-lg text-white"
            />
            <input
              type="url"
              value={notifUrl}
              onChange={(e) => setNotifUrl(e.target.value)}
              maxLength={500}
              placeholder="Link HTTPS do pobrania aktualizacji (opcjonalnie)"
              className="w-full px-3 py-1.5 text-xs bg-[#0D1016] border border-[#273041] rounded-lg text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 text-xs font-bold bg-[#F5B700] hover:bg-[#fbbf24] text-[#050608] rounded-lg inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              Opublikuj powiadomienie
            </button>
          </form>

          {/* Existing notifications list */}
          {notifications.length > 0 && (
            <div className="lg:col-span-2 p-4 rounded-xl bg-[#12161F] border border-[#273041] space-y-2">
              <div className="text-xs font-bold text-white mb-1">
                Opublikowane powiadomienia ({notifications.length})
              </div>
              <div className="divide-y divide-[#1E2533]">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">
                        {!n.active && (
                          <span className="text-slate-500 mr-1.5">[UKRYTE]</span>
                        )}
                        {n.title}
                      </div>
                      <div className="text-slate-400 truncate">{n.message}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void setNotificationActive(n.id, !n.active)}
                        className="p-1.5 rounded-lg bg-[#0D1016] border border-[#273041] text-slate-300 hover:text-white"
                        title={n.active ? 'Ukryj' : 'Pokaż'}
                      >
                        {n.active ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteBroadcastNotification(n.id)}
                        className="p-1.5 rounded-lg bg-red-950/50 border border-red-800/70 text-red-300 hover:bg-red-900/60"
                        title="Usuń"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live Beta Accounts Manager */}
          <div className="lg:col-span-2 p-4 rounded-xl bg-[#12161F] border border-[#273041] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#F5B700]" />
                Konta betatesterów online ({betaAccounts.length})
              </div>
              <span className="text-[11px] text-slate-400">
                Hasła są szyfrowane (SHA-256 + sól) · działa od razu bez przebudowy .exe
              </span>
            </div>

            <form
              onSubmit={handleCreateUser}
              className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end"
            >
              <div className="md:col-span-3">
                <label className="block text-[10px] text-slate-400 mb-1">Login (a-z, 0-9, _ -)</label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="np. marek"
                  className="w-full px-3 py-1.5 text-xs font-mono bg-[#0D1016] border border-[#273041] rounded-lg text-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[10px] text-slate-400 mb-1">Hasło (min. 4 znaki)</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Hasło"
                  className="w-full px-3 py-1.5 text-xs bg-[#0D1016] border border-[#273041] rounded-lg text-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[10px] text-slate-400 mb-1">Nazwa wyświetlana</label>
                <input
                  type="text"
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="np. M. Nowak"
                  className="w-full px-3 py-1.5 text-xs bg-[#0D1016] border border-[#273041] rounded-lg text-white"
                />
              </div>
              <div className="md:col-span-3 flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 whitespace-nowrap cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsAdmin}
                    onChange={(e) => setNewIsAdmin(e.target.checked)}
                    className="accent-[#F5B700]"
                  />
                  Admin
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 py-1.5 px-3 text-xs font-bold bg-[#F5B700] hover:bg-[#fbbf24] text-[#050608] rounded-lg inline-flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Dodaj konto
                </button>
              </div>
            </form>

            {betaAccounts.length > 0 ? (
              <div className="divide-y divide-[#1E2533]">
                {betaAccounts.map((acc) => (
                  <div
                    key={acc.username}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-white">{acc.username}</span>
                      <span className="text-slate-400 ml-2">{acc.displayName}</span>
                      {acc.isAdmin && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-[#F5B700]/15 text-[#F5B700] text-[10px] font-bold">
                          ADMIN
                        </span>
                      )}
                      {!acc.enabled && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-red-950/70 text-red-300 text-[10px] font-bold">
                          ZABLOKOWANE
                        </span>
                      )}
                      {acc.mustChangePassword && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-950/70 text-amber-300 text-[10px] font-bold">
                          RESET HASŁA
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {editingPwUser === acc.username ? (
                        <>
                          <input
                            type="password"
                            value={editingPwValue}
                            onChange={(e) => setEditingPwValue(e.target.value)}
                            placeholder="Nowe hasło"
                            className="w-28 px-2 py-1 text-xs bg-[#0D1016] border border-[#273041] rounded text-white"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleResetPw(acc)}
                            className="px-2 py-1 rounded bg-[#F5B700] text-[#050608] font-bold text-[11px]"
                          >
                            Zapisz
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPwUser(null);
                              setEditingPwValue('');
                            }}
                            className="px-2 py-1 rounded bg-[#0D1016] border border-[#273041] text-slate-300 text-[11px]"
                          >
                            Anuluj
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleForcePasswordReset(acc)}
                            className="px-2 py-1.5 rounded-lg bg-[#0D1016] border border-amber-700/60 text-amber-300 hover:border-[#F5B700] hover:text-[#F5B700] text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                            title="Wyloguj użytkownika i wymuś zmianę hasła przy kolejnym logowaniu starym hasłem"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Reset hasła
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPwUser(acc.username);
                              setEditingPwValue('');
                            }}
                            className="p-1.5 rounded-lg bg-[#0D1016] border border-[#273041] text-slate-300 hover:text-white"
                            title="Ustaw nowe hasło ręcznie"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void setBetaAccountEnabled(acc.username, !acc.enabled)}
                            className={`p-1.5 rounded-lg border ${
                              acc.enabled
                                ? 'bg-[#0D1016] border-[#273041] text-amber-300 hover:border-amber-500'
                                : 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                            }`}
                            title={acc.enabled ? 'Zablokuj konto' : 'Odblokuj konto'}
                          >
                            {acc.enabled ? (
                              <Ban className="w-3.5 h-3.5" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteBetaAccount(acc.username)}
                            className="p-1.5 rounded-lg bg-red-950/50 border border-red-800/70 text-red-300 hover:bg-red-900/60"
                            title="Usuń konto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-400">
                Brak kont dodanych w chmurze. Nadal działają też 3 domyślne konta awaryjne z pliku lokalnego.
              </div>
            )}
          </div>

          {/* Bug Reports & Ideas */}
          <div className="lg:col-span-2 p-4 rounded-xl bg-[#12161F] border border-[#273041] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Bug className="w-3.5 h-3.5 text-[#F5B700]" />
                Zgłoszenia błędów i pomysłów ({bugReports.length})
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                Nowe: {bugReports.filter((b) => b.status === 'new').length}
              </span>
            </div>
            {bugReports.length === 0 ? (
              <div className="text-xs text-slate-400">Brak zgłoszeń od testerów.</div>
            ) : (
              <div className="divide-y divide-[#1E2533] max-h-72 overflow-y-auto">
                {bugReports.map((b) => (
                  <div key={b.id} className="py-2.5 flex flex-wrap items-start justify-between gap-3 text-xs">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                            b.category === 'bug'
                              ? 'bg-red-950/70 text-red-300'
                              : b.category === 'idea'
                              ? 'bg-sky-950/70 text-sky-300'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {b.category === 'bug' ? 'BŁĄD' : b.category === 'idea' ? 'POMYSŁ' : 'INNE'}
                        </span>
                        <span className="font-bold text-white">{b.title}</span>
                        <span className="font-mono text-[10px] text-slate-500">v{b.appVersion}</span>
                      </div>
                      <div className="text-slate-300 whitespace-pre-line">{b.description}</div>
                      <div className="text-[11px] text-slate-500">
                        Od: {b.reporterDisplayName} ({b.reporterUsername})
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        value={b.status}
                        onChange={(e) =>
                          void updateBugReportStatus(
                            b.id,
                            e.target.value as BugReportRecord['status']
                          )
                        }
                        className="px-2 py-1 text-[11px] bg-[#0D1016] border border-[#273041] rounded text-white"
                      >
                        <option value="new">Nowe</option>
                        <option value="reviewed">W trakcie</option>
                        <option value="resolved">Rozwiązane</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void deleteBugReport(b.id)}
                        className="p-1.5 rounded-lg bg-red-950/50 border border-red-800/70 text-red-300 hover:bg-red-900/60"
                        title="Usuń zgłoszenie"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Account Data Change Requests */}
          <div className="lg:col-span-2 p-4 rounded-xl bg-[#12161F] border border-[#273041] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <UserCog className="w-3.5 h-3.5 text-[#F5B700]" />
                Prośby o zmianę danych konta ({accountRequests.length})
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                Oczekujące: {accountRequests.filter((r) => r.status === 'pending').length}
              </span>
            </div>
            {accountRequests.length === 0 ? (
              <div className="text-xs text-slate-400">Brak próśb o zmianę danych konta.</div>
            ) : (
              <div className="divide-y divide-[#1E2533] max-h-72 overflow-y-auto">
                {accountRequests.map((r) => (
                  <div key={r.id} className="py-2.5 flex flex-wrap items-start justify-between gap-3 text-xs">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="font-bold text-white">
                        {r.currentDisplayName}{' '}
                        <span className="font-mono text-slate-400">({r.currentUsername})</span>
                      </div>
                      <div className="text-slate-300 flex flex-wrap gap-x-3 gap-y-0.5">
                        {r.requestedUsername && (
                          <span>
                            Nowy login:{' '}
                            <strong className="font-mono text-[#F5B700]">{r.requestedUsername}</strong>
                          </span>
                        )}
                        {r.requestedDisplayName && (
                          <span>
                            Nowa nazwa:{' '}
                            <strong className="text-[#F5B700]">{r.requestedDisplayName}</strong>
                          </span>
                        )}
                        {r.requestedPasswordChange && (
                          <span className="text-amber-300 font-semibold">
                            Prośba o reset hasła
                          </span>
                        )}
                      </div>
                      {r.reason && (
                        <div className="text-[11px] text-slate-400">Powód: {r.reason}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        value={r.status}
                        onChange={(e) =>
                          void updateAccountRequestStatus(
                            r.id,
                            e.target.value as AccountChangeRequestRecord['status']
                          )
                        }
                        className="px-2 py-1 text-[11px] bg-[#0D1016] border border-[#273041] rounded text-white"
                      >
                        <option value="pending">Oczekuje</option>
                        <option value="approved">Zrealizowane</option>
                        <option value="rejected">Odrzucone</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void deleteAccountRequest(r.id)}
                        className="p-1.5 rounded-lg bg-red-950/50 border border-red-800/70 text-red-300 hover:bg-red-900/60"
                        title="Usuń prośbę"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
