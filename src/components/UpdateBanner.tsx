import React from 'react';
import { Download, Sparkles, X } from 'lucide-react';
import { APP_VERSION } from '../constants/version';

interface UpdateBannerProps {
  latestVersion: string;
  downloadUrl?: string;
  onDismiss: () => void;
}

export const UpdateBanner: React.FC<UpdateBannerProps> = ({
  latestVersion,
  downloadUrl,
  onDismiss,
}) => {
  return (
    <div className="bg-[#171208] border-b border-[#F5B700]/60 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0 z-[590]">
      <div className="flex items-center gap-2 text-[#fde68a]">
        <Sparkles className="w-4 h-4 text-[#F5B700] shrink-0" />
        <span>
          Dostępna jest nowa wersja <strong>v{latestVersion}</strong> (aktualna: v{APP_VERSION}).
        </span>
      </div>
      <div className="flex items-center gap-2">
        {downloadUrl && (
          <a
            href={downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1 rounded-lg bg-[#F5B700] hover:bg-[#fbbf24] text-[#050608] font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Pobierz aktualizację
          </a>
        )}
        <button
          type="button"
          onClick={onDismiss}
          className="p-1 rounded-md text-slate-400 hover:text-white"
          aria-label="Zamknij powiadomienie o aktualizacji"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
