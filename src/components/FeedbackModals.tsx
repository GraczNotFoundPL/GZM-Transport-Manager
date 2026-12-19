import React, { useState } from 'react';
import { Bug, Send, UserCog, X, CheckCircle2, Loader2 } from 'lucide-react';
import { AuthSession } from '../data/authUsers';
import { APP_VERSION } from '../constants/version';
import {
  BugReportCategory,
  submitAccountChangeRequest,
  submitBugReport,
} from '../services/remoteService';

interface BugReportModalProps {
  authSession: AuthSession;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const BugReportModal: React.FC<BugReportModalProps> = ({
  authSession,
  onClose,
  onSuccess,
}) => {
  const [category, setCategory] = useState<BugReportCategory>('bug');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setError(null);
    setBusy(true);
    try {
      await submitBugReport({
        reporterUsername: authSession.username,
        reporterDisplayName: authSession.displayName,
        category,
        title,
        description,
        appVersion: APP_VERSION,
      });
      setSent(true);
      onSuccess('Zgłoszenie zostało wysłane do administratora.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nie udało się wysłać zgłoszenia. Sprawdź połączenie z internetem.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1500] bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#0D1016] border border-[#273041] shadow-2xl overflow-hidden anim-scale-in">
        <div className="px-5 py-4 bg-[#0A0C10] border-b border-[#1E2533] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bug className="w-4 h-4 text-[#F5B700]" />
            <h2 className="text-sm font-bold text-white">Zgłoś błąd lub pomysł</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sent ? (
          <div className="p-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <div className="text-base font-bold text-white">Dziękujemy za zgłoszenie!</div>
            <p className="text-xs text-slate-400">
              Wiadomość trafiła bezpośrednio do panelu administratora (wersja v{APP_VERSION}).
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 px-5 py-2 rounded-lg bg-[#F5B700] text-[#050608] text-xs font-bold hover:bg-[#fbbf24]"
            >
              Zamknij
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'bug', label: 'Błąd w grze' },
                  { id: 'idea', label: 'Pomysł / funkcja' },
                  { id: 'other', label: 'Inne' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  className={`py-2 text-xs font-semibold rounded-lg border transition-colors ${
                    category === opt.id
                      ? 'bg-[#F5B700] text-[#050608] border-[#F5B700]'
                      : 'bg-[#12161F] text-slate-300 border-[#273041] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-300">Tytuł zgłoszenia</span>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="np. Przycisk nie reaguje na mapie"
                className="w-full px-3 py-2 text-xs bg-[#12161F] border border-[#273041] rounded-lg text-white focus:outline-none focus:border-[#F5B700]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-300">Opis</span>
              <textarea
                required
                rows={4}
                maxLength={1500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Opisz krótko co się stało lub jaki masz pomysł na nową funkcję..."
                className="w-full px-3 py-2 text-xs bg-[#12161F] border border-[#273041] rounded-lg text-white focus:outline-none focus:border-[#F5B700]"
              />
            </label>

            <div className="text-[11px] text-slate-500 font-mono">
              Nadawca: {authSession.displayName} ({authSession.username}) · v{APP_VERSION}
            </div>

            {error && (
              <div className="px-3 py-2 rounded-lg bg-red-950/50 border border-red-800/70 text-xs text-red-200">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#1E2533]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white rounded-lg"
              >
                Anuluj
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-bold bg-[#F5B700] hover:bg-[#fbbf24] text-[#050608] rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Wyślij zgłoszenie
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

interface AccountChangeRequestModalProps {
  authSession: AuthSession;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const AccountChangeRequestModal: React.FC<AccountChangeRequestModalProps> = ({
  authSession,
  onClose,
  onSuccess,
}) => {
  const [requestedUsername, setRequestedUsername] = useState('');
  const [requestedDisplayName, setRequestedDisplayName] = useState('');
  const [requestedPasswordChange, setRequestedPasswordChange] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = requestedUsername.trim().toLowerCase();
    const d = requestedDisplayName.trim();
    if (!u && !d && !requestedPasswordChange) {
      setError('Wskaż przynajmniej jedną zmianę (login, wyświetlana nazwa lub reset hasła).');
      return;
    }
    if (u && !/^[a-z0-9_-]{3,32}$/.test(u)) {
      setError('Nowy login może mieć 3–32 znaki: małe litery a-z, cyfry, _ lub -.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await submitAccountChangeRequest({
        currentUsername: authSession.username,
        currentDisplayName: authSession.displayName,
        requestedUsername: u,
        requestedDisplayName: d,
        requestedPasswordChange,
        reason,
      });
      setSent(true);
      onSuccess('Prośba o zmianę danych została wysłana do administratora.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nie udało się wysłać prośby. Sprawdź połączenie z internetem.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1500] bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#0D1016] border border-[#273041] shadow-2xl overflow-hidden anim-scale-in">
        <div className="px-5 py-4 bg-[#0A0C10] border-b border-[#1E2533] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <UserCog className="w-4 h-4 text-[#F5B700]" />
            <h2 className="text-sm font-bold text-white">Prośba o zmianę danych konta</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sent ? (
          <div className="p-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <div className="text-base font-bold text-white">Prośba wysłana</div>
            <p className="text-xs text-slate-400">
              Administrator zobaczy Twoją prośbę w panelu online i dokona zmian w koncie betatestera.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 px-5 py-2 rounded-lg bg-[#F5B700] text-[#050608] text-xs font-bold hover:bg-[#fbbf24]"
            >
              Zamknij
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div className="p-3 rounded-lg bg-[#12161F] border border-[#1E2533] text-xs text-slate-300">
              Aktualne konto:{' '}
              <strong className="text-white">{authSession.displayName}</strong>{' '}
              <span className="font-mono text-slate-400">({authSession.username})</span>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-300">
                Nowy login (opcjonalnie)
              </span>
              <input
                type="text"
                maxLength={32}
                value={requestedUsername}
                onChange={(e) => setRequestedUsername(e.target.value)}
                placeholder="np. jan_kowalski (a-z, 0-9, _ -)"
                className="w-full px-3 py-2 text-xs font-mono bg-[#12161F] border border-[#273041] rounded-lg text-white focus:outline-none focus:border-[#F5B700]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-300">
                Nowa nazwa wyświetlana (opcjonalnie)
              </span>
              <input
                type="text"
                maxLength={80}
                value={requestedDisplayName}
                onChange={(e) => setRequestedDisplayName(e.target.value)}
                placeholder="np. Jan K."
                className="w-full px-3 py-2 text-xs bg-[#12161F] border border-[#273041] rounded-lg text-white focus:outline-none focus:border-[#F5B700]"
              />
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#12161F] border border-[#273041] cursor-pointer">
              <input
                type="checkbox"
                checked={requestedPasswordChange}
                onChange={(e) => setRequestedPasswordChange(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#F5B700]"
              />
              <div className="text-xs">
                <div className="font-semibold text-white">Poproś o reset / zmianę hasła</div>
                <div className="text-slate-400 text-[11px] mt-0.5">
                  Ze względów bezpieczeństwa nie wpisujesz tutaj nowego hasła. Administrator nada nowe i przekaże Ci je bezpośrednio.
                </div>
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-300">
                Powód / komentarz (opcjonalnie)
              </span>
              <textarea
                rows={2}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Np. literówka w nazwie lub zapomniane hasło"
                className="w-full px-3 py-2 text-xs bg-[#12161F] border border-[#273041] rounded-lg text-white focus:outline-none focus:border-[#F5B700]"
              />
            </label>

            {error && (
              <div className="px-3 py-2 rounded-lg bg-red-950/50 border border-red-800/70 text-xs text-red-200">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#1E2533]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white rounded-lg"
              >
                Anuluj
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-bold bg-[#F5B700] hover:bg-[#fbbf24] text-[#050608] rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Wyślij prośbę
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
