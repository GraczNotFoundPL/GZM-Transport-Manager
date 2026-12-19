import React, { useState } from 'react';
import { Sparkles, Check } from 'lucide-react';
import { CURRENT_RELEASE_NOTES } from '../constants/version';

interface WhatsNewModalProps {
  onClose: (dontShowAgain: boolean) => void;
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({ onClose }) => {
  const [dontShowAgain, setDontShowAgain] = useState(false);

  return (
    <div className="fixed inset-0 z-[1550] bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-[#0D1016] border border-[#F5B700]/45 shadow-2xl overflow-hidden anim-scale-in">
        <div className="px-6 py-5 bg-[#0A0C10] border-b border-[#1E2533] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#F5B700]">
              <Sparkles className="w-3.5 h-3.5" />
              WERSJA v{CURRENT_RELEASE_NOTES.version} · {CURRENT_RELEASE_NOTES.dateLabel}
            </div>
            <h2 className="text-xl font-extrabold text-white tracking-tight">
              {CURRENT_RELEASE_NOTES.title}
            </h2>
            <p className="text-xs text-slate-400">
              {CURRENT_RELEASE_NOTES.subtitle}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-[#F5B700] text-[#050608] font-mono text-xs font-extrabold shrink-0">
            v{CURRENT_RELEASE_NOTES.version}
          </span>
        </div>

        <div className="p-6 max-h-[55vh] overflow-y-auto space-y-3">
          {CURRENT_RELEASE_NOTES.items.map((item) => (
            <div
              key={item.title}
              className="p-3.5 rounded-xl bg-[#12161F] border border-[#273041] space-y-1"
            >
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded bg-[#F5B700]/15 text-[#F5B700] border border-[#F5B700]/30 font-mono text-[10px] font-bold">
                  {item.tag}
                </span>
                <span className="text-sm font-bold text-white">{item.title}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed pl-0.5">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        <div className="px-6 py-4 bg-[#0A0C10] border-t border-[#1E2533] flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="w-4 h-4 accent-[#F5B700]"
            />
            <span>Nie pokazuj ponownie</span>
          </label>

          <button
            type="button"
            onClick={() => onClose(dontShowAgain)}
            className="px-6 py-2.5 rounded-xl bg-[#F5B700] hover:bg-[#fbbf24] text-[#050608] font-bold text-sm inline-flex items-center gap-1.5 transition-colors"
          >
            <Check className="w-4 h-4" />
            Okej
          </button>
        </div>
      </div>
    </div>
  );
};
