import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, LogOut, ShieldAlert } from 'lucide-react';
import { completeForcedPasswordChange } from '../services/remoteService';

interface ForcePasswordChangeModalProps {
  username: string;
  displayName: string;
  oldPassword: string;
  sessionVersion: number;
  onSuccess: (newSessionVersion: number) => void;
  onCancel: () => void;
}

export const ForcePasswordChangeModal: React.FC<ForcePasswordChangeModalProps> = ({
  username,
  displayName,
  oldPassword,
  sessionVersion,
  onSuccess,
  onCancel,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 4) {
      setError('Nowe hasło musi mieć minimum 4 znaki.');
      return;
    }
    if (newPassword === oldPassword) {
      setError('Nowe hasło musi być inne niż poprzednie.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Podane hasła nie są identyczne.');
      return;
    }

    setBusy(true);
    try {
      const nextVersion = await completeForcedPasswordChange(
        username,
        newPassword,
        sessionVersion
      );
      onSuccess(nextVersion);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nie udało się zapisać nowego hasła. Sprawdź połączenie z internetem.'
      );
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1300] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0D1016] border border-[#273041] rounded-2xl shadow-2xl overflow-hidden anim-scale-in">
        <div className="px-6 py-5 bg-[#0A0C10] border-b border-[#1E2533] flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-[#F5B700]/15 border border-[#F5B700]/40 text-[#F5B700] shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-white leading-tight">
              Wymagana zmiana hasła
            </h2>
            <p className="text-xs text-slate-400">
              Administrator wymusił reset hasła dla konta{' '}
              <span className="font-semibold text-slate-200">{displayName}</span>{' '}
              (<span className="font-mono text-[#F5B700]">{username}</span>).
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">
            Aby przejść do gry, ustaw nowe hasło. Będzie ono zapisane w formie zaszyfrowanego skrótu SHA-256 z losową solą.
          </p>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Nowe hasło</span>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showNew ? 'text' : 'password'}
                autoFocus
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 4 znaki"
                className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#12161F] border border-[#273041] text-white rounded-xl focus:outline-none focus:border-[#F5B700] transition-colors placeholder:text-slate-600"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 transition-colors"
                aria-label={showNew ? 'Ukryj hasło' : 'Pokaż hasło'}
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Powtórz nowe hasło</span>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Wpisz ponownie nowe hasło"
                className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#12161F] border border-[#273041] text-white rounded-xl focus:outline-none focus:border-[#F5B700] transition-colors placeholder:text-slate-600"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 transition-colors"
                aria-label={showConfirm ? 'Ukryj hasło' : 'Pokaż hasło'}
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-950/50 border border-red-800/70 text-xs font-medium text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="px-4 py-2.5 text-xs font-semibold bg-[#12161F] border border-[#273041] text-slate-300 hover:text-white rounded-xl inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              Anuluj
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex-1 py-2.5 px-4 text-sm font-bold bg-[#F5B700] text-[#050608] rounded-xl hover:bg-[#fbbf24] disabled:opacity-65 transition-all inline-flex items-center justify-center gap-2"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Zapisywanie...
                </>
              ) : (
                'Zapisz hasło i wejdź do gry'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
