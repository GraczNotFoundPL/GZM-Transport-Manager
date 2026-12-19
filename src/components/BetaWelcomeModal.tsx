import React from 'react';
import { ArrowRight, Heart, ShieldCheck } from 'lucide-react';
import { AuthSession } from '../data/authUsers';

interface BetaWelcomeModalProps {
  session: AuthSession;
  onContinue: () => void;
}

export const BetaWelcomeModal: React.FC<BetaWelcomeModalProps> = ({
  session,
  onContinue,
}) => {
  return (
    <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-[#050608]/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#0D1016] border border-[#F5B700]/65 rounded-2xl shadow-2xl overflow-hidden anim-scale-in">
        <div className="p-6 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F5B700]/15 border border-[#F5B700]/40 flex items-center justify-center">
            <Heart className="w-6 h-6 text-[#F5B700]" />
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#F5B700]">
              <ShieldCheck className="w-3.5 h-3.5" />
              BETATESTER · {session.username.toUpperCase()}
            </div>
            <h2 className="text-xl font-bold text-white">
              Dziękujemy za udział w betatestach!
            </h2>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            Cześć, <span className="font-semibold text-white">{session.displayName}</span>! Bardzo dziękujemy, że pomagasz testować <span className="font-semibold text-[#F5B700]">Transport GZM Manager</span> przed premierą.
          </p>

          <div className="p-3.5 rounded-xl bg-[#12161F] border border-[#1E2533] text-xs text-slate-400 text-left leading-relaxed">
            Przetestuj tworzenie linii i własnych przystanków, wyznaczanie objazdów przy zamknięciach ulic oraz kreator komunikatów GZM. Każda uwaga i zgłoszony błąd pomogą ulepszyć grę!
          </div>

          <button
            type="button"
            onClick={onContinue}
            className="w-full py-2.5 px-4 text-sm font-bold bg-[#F5B700] text-[#050608] rounded-xl hover:bg-[#fbbf24] transition-all flex items-center justify-center gap-2"
          >
            Przejdź do gry
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
