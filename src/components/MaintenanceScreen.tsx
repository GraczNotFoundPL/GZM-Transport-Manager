import React, { useState } from 'react';
import { Clock, LogOut, Wrench } from 'lucide-react';
import { SystemStatusDoc, exitApplication } from '../services/remoteService';

interface MaintenanceScreenProps {
  status: SystemStatusDoc;
  onWebExit?: () => void;
}

export const MaintenanceScreen: React.FC<MaintenanceScreenProps> = ({
  status,
  onWebExit,
}) => {
  const [exitedWeb, setExitedWeb] = useState(false);

  const handleExit = async () => {
    await exitApplication(() => {
      setExitedWeb(true);
      onWebExit?.();
    });
  };

  return (
    <div className="min-h-screen w-full bg-[#050608] text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-2xl bg-[#0D1016] border border-[#F5B700]/40 p-8 shadow-2xl text-center space-y-6">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F5B700]/15 border border-[#F5B700]/40 flex items-center justify-center">
          <Wrench className="w-7 h-7 text-[#F5B700]" />
        </div>

        <div className="space-y-2">
          <div className="font-mono text-xs font-bold tracking-wider uppercase text-[#F5B700]">
            Transport GZM Manager
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            {status.maintenanceTitle || 'Przerwa techniczna'}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
            {status.maintenanceMessage ||
              'Trwają prace konserwacyjne. Rozgrywka została tymczasowo wstrzymana.'}
          </p>
        </div>

        {status.maintenanceEta && (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#12161F] border border-[#273041] text-xs font-mono text-slate-200">
            <Clock className="w-3.5 h-3.5 text-[#F5B700]" />
            <span>Przewidywany powrót: {status.maintenanceEta}</span>
          </div>
        )}

        <div className="pt-2 space-y-3">
          <button
            type="button"
            onClick={handleExit}
            className="w-full py-3 px-5 rounded-xl bg-[#F5B700] hover:bg-[#fbbf24] text-[#050608] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Wyjdź z gry
          </button>

          {exitedWeb && (
            <p className="text-xs text-slate-400">
              Możesz teraz bezpiecznie zamknąć tę kartę przeglądarki.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
