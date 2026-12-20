import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, User, Loader2, ShieldCheck, AlertTriangle } from 'lucide-react';
import { AuthSession, verifyOperatorCredentials } from '../data/authUsers';
import { verifyBetaAccountRemote } from '../services/remoteService';
import { GzmNetworkPanel } from './GzmNetworkPanel';
import { ForcePasswordChangeModal } from './ForcePasswordChangeModal';

interface LoginScreenProps {
  onLogin: (session: AuthSession, remember: boolean) => void;
  notice?: string | null;
  onClearNotice?: () => void;
}

interface PendingResetState {
  session: AuthSession;
  remember: boolean;
  oldPassword: string;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLogin,
  notice,
  onClearNotice,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingReset, setPendingReset] = useState<PendingResetState | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Wprowadź login betatestera oraz hasło.');
      return;
    }
    setError(null);
    onClearNotice?.();
    setSubmitting(true);

    try {
      const remote = await verifyBetaAccountRemote(username, password);
      if (remote.status === 'ok') {
        if (remote.session.mustChangePassword) {
          setSubmitting(false);
          setPendingReset({
            session: remote.session,
            remember,
            oldPassword: password,
          });
          return;
        }
        onLogin(remote.session, remember);
        return;
      }
      if (remote.status === 'blocked') {
        setSubmitting(false);
        setError('To konto zostało zablokowane przez administratora.');
        return;
      }
      if (remote.status === 'invalid') {
        setSubmitting(false);
        setError('Nieprawidłowy login lub hasło betatestera.');
        return;
      }
    } catch {
      // Offline or Firestore unreachable — fall back cleanly to built-in accounts
    }

    const session = verifyOperatorCredentials(username, password);
    if (!session) {
      setSubmitting(false);
      setError('Nieprawidłowy login lub hasło betatestera.');
      return;
    }
    onLogin(session, remember);
  };

  const handleResetSuccess = (newSessionVersion: number) => {
    if (!pendingReset) return;
    const finalized: AuthSession = {
      ...pendingReset.session,
      mustChangePassword: false,
      sessionVersion: newSessionVersion,
    };
    const shouldRemember = pendingReset.remember;
    setPendingReset(null);
    setPassword('');
    onLogin(finalized, shouldRemember);
  };

  const handleResetCancel = () => {
    setPendingReset(null);
    setPassword('');
  };

  return (
    <div className="min-h-screen bg-[#050608] text-slate-100 flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-5xl bg-[#0D1016] border border-[#1E2533] rounded-2xl overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12 items-stretch anim-scale-in">
        {/* Left visual panel — pure vector GZM schematic */}
        <div className="lg:col-span-6 relative min-h-[240px] lg:min-h-[540px] bg-[#07090D] overflow-hidden flex flex-col justify-between p-7 lg:p-9">
          <GzmNetworkPanel />

          <div className="relative flex items-center gap-2.5">
            <span className="text-lg font-extrabold tracking-tight text-white">
              Transport GZM <span className="text-[#F5B700]">Manager</span>
            </span>
          </div>

          <div className="relative space-y-2.5 pt-16">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#F5B700]">
              <ShieldCheck className="w-4 h-4" />
              ZAMKNIĘTE BETATESTY
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-white leading-tight">
              Dostęp dla zaproszonych betatesterów
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-md">
              Wersja rozwojowa symulatora komunikacji miejskiej Metropolii GZM udostępniana wyłącznie wybranym osobom do testów.
            </p>
          </div>
        </div>

        {/* Right login form */}
        <div className="lg:col-span-6 p-7 lg:p-10 flex flex-col justify-center">
          <div className="max-w-sm w-full mx-auto space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold text-white tracking-tight">
                Logowanie betatestera
              </h2>
              <p className="text-sm text-slate-400">
                Wprowadź login i hasło przekazane do udziału w testach.
              </p>
            </div>

            {notice && (
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-950/50 border border-[#F5B700]/60 text-xs font-medium text-[#fde68a] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#F5B700]" />
                <span>{notice}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">
                  Login betatestera
                </span>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Wpisz login"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#12161F] border border-[#273041] text-white rounded-xl focus:outline-none focus:border-[#F5B700] transition-colors placeholder:text-slate-600"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">
                  Hasło
                </span>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#12161F] border border-[#273041] text-white rounded-xl focus:outline-none focus:border-[#F5B700] transition-colors placeholder:text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 transition-colors"
                    aria-label={showPassword ? 'Ukryj hasło' : 'Pokaż hasło'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-4 h-4 accent-[#F5B700]"
                />
                <span>Zapamiętaj sesję na tym urządzeniu</span>
              </label>

              {error && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-950/50 border border-red-800/70 text-xs font-medium text-red-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-bold bg-[#F5B700] text-[#050608] rounded-xl hover:bg-[#fbbf24] disabled:opacity-65 transition-all flex items-center justify-center gap-2 shadow-lg"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Weryfikacja...
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    Zaloguj jako betatester
                  </>
                )}
              </button>
            </form>

            <div className="pt-4 border-t border-[#1E2533] text-[11px] text-slate-500 leading-relaxed">
              Dostęp wyłącznie w ramach zamkniętych betatestów. Samodzielna rejestracja nie jest dostępna.
            </div>
          </div>
        </div>
      </div>

      {pendingReset && (
        <ForcePasswordChangeModal
          username={pendingReset.session.username}
          displayName={pendingReset.session.displayName}
          oldPassword={pendingReset.oldPassword}
          sessionVersion={pendingReset.session.sessionVersion ?? 1}
          onSuccess={handleResetSuccess}
          onCancel={handleResetCancel}
        />
      )}
    </div>
  );
};
