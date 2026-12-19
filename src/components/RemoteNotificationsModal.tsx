import React from 'react';
import { Bell, ExternalLink, Info, AlertTriangle, Sparkles, X } from 'lucide-react';
import { BroadcastNotification } from '../services/remoteService';

interface RemoteNotificationsModalProps {
  notifications: BroadcastNotification[];
  onDismissAll: () => void;
}

const KIND_META = {
  update: {
    label: 'AKTUALIZACJA',
    badgeClass: 'bg-[#F5B700]/15 text-[#F5B700] border-[#F5B700]/40',
    icon: Sparkles,
  },
  info: {
    label: 'INFORMACJA',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    icon: Info,
  },
  warning: {
    label: 'WAŻNE',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    icon: AlertTriangle,
  },
  urgent: {
    label: 'PILNE',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/40',
    icon: AlertTriangle,
  },
} as const;

export const RemoteNotificationsModal: React.FC<RemoteNotificationsModalProps> = ({
  notifications,
  onDismissAll,
}) => {
  if (notifications.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[1500] bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#0D1016] border border-[#273041] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#0A0C10] border-b border-[#1E2533] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#F5B700]/15 border border-[#F5B700]/40 flex items-center justify-center">
              <Bell className="w-4 h-4 text-[#F5B700]" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Powiadomienia projektu ({notifications.length})
              </h2>
              <p className="text-[11px] text-slate-400">Komunikaty od autora dla betatesterów</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissAll}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1E2533]"
            aria-label="Zamknij"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[60vh] overflow-y-auto space-y-3">
          {notifications.map((item) => {
            const meta = KIND_META[item.kind];
            const Icon = meta.icon;
            return (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#12161F] border border-[#273041] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono font-bold ${meta.badgeClass}`}
                  >
                    <Icon className="w-3 h-3" />
                    {meta.label}
                    {item.version ? ` · v${item.version}` : ''}
                  </span>
                  {item.createdAt && (
                    <span className="text-[11px] font-mono text-slate-500">
                      {item.createdAt.toLocaleString('pl-PL', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                </div>
                <div className="text-sm font-bold text-white">{item.title}</div>
                <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                  {item.message}
                </p>
                {item.downloadUrl && (
                  <a
                    href={item.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 mt-1 text-xs font-bold text-[#F5B700] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Pobierz nową wersję
                  </a>
                )}
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3.5 bg-[#0A0C10] border-t border-[#1E2533] flex justify-end">
          <button
            type="button"
            onClick={onDismissAll}
            className="px-4 py-2 rounded-lg bg-[#F5B700] hover:bg-[#fbbf24] text-[#050608] text-xs font-bold transition-colors"
          >
            Rozumiem
          </button>
        </div>
      </div>
    </div>
  );
};
