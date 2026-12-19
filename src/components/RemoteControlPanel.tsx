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
} from 'lucide-react';
import { auth, ADMIN_EMAIL } from '../firebase';
import {
  BroadcastNotification,
  DEFAULT_SYSTEM_STATUS,
  RemoteNotificationKind,
  SystemStatusDoc,
  createBroadcastNotification,
  deleteBroadcastNotification,
  saveSystemStatus,
  setNotificationActive,
  signInAdminWithGoogle,
  signOutAdmin,
  subscribeAllNotificationsAdmin,
  subscribeSystemStatus,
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
      return;
    }
    const unsub = subscribeAllNotificationsAdmin(
      (items) => setNotifications(items),
      (err) => setStatusMsg({ kind: 'err', text: err.message })
    );
    return unsub;
  }, [isAuthorizedAdmin]);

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
        </div>
      )}
    </div>
  );
};
