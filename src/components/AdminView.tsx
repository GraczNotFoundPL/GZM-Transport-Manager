import React, { useState } from 'react';
import {
  Shield,
  Wallet,
  Clock,
  AlertTriangle,
  Construction,
  Wrench,
  Bus,
  Users,
  Download,
  RotateCcw,
  CheckCircle2,
  BookOpen,
  Droplets,
  Ticket,
  RefreshCw,
} from 'lucide-react';
import { GameState, StreetClosureReason } from '../types/transit';
import { AUTHORIZED_OPERATORS } from '../data/authUsers';
import { formatClock, formatPln } from '../services/simulationEngine';
import { RemoteControlPanel } from './RemoteControlPanel';

interface AdminViewProps {
  state: GameState;
  onAddCash: (amount: number) => void;
  onClearLoan: () => void;
  onMaxSatisfaction: () => void;
  onSetTime: (minutes: number, advanceDay?: boolean) => void;
  onTriggerIncident: () => void;
  onTriggerStreetClosure: (reason: StreetClosureReason) => void;
  onTriggerMassEvent: () => void;
  onTriggerReplacementBus: () => void;
  onResolveAllIncidents: () => void;
  onRepairAllBuses: () => void;
  onWashAllBuses: () => void;
  onGrantBus: (modelId: string) => void;
  onFreeRefreshCandidates: () => void;
  onRestartTutorial: () => void;
  onResetSave: () => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  state,
  onAddCash,
  onClearLoan,
  onMaxSatisfaction,
  onSetTime,
  onTriggerIncident,
  onTriggerStreetClosure,
  onTriggerMassEvent,
  onTriggerReplacementBus,
  onResolveAllIncidents,
  onRepairAllBuses,
  onWashAllBuses,
  onGrantBus,
  onFreeRefreshCandidates,
  onRestartTutorial,
  onResetSave,
}) => {
  const [customAmount, setCustomAmount] = useState('500000');

  const activeIncidentsCount = state.incidents.filter((i) => !i.resolved).length;
  const totalBrigades = state.lines.reduce((acc, l) => acc + l.brigades.length, 0);

  const handleExportSave = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transport-gzm-save-dzien-${state.day}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-6 bg-[#050608] text-slate-100 anim-enter">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#F5B700] mb-1">
              <Shield className="w-3.5 h-3.5" />
              UPRAWNIENIA ADMINISTRATORA
            </div>
            <h1 className="text-2xl font-bold text-white">Narzędzia administratorskie</h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Panel testowy do szybkiej symulacji ekonomii, czasu, zamknięć ulic i zarządzania zapisem.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-3 py-1.5 rounded-lg bg-[#0D1016] border border-[#1E2533] text-slate-300">
              Dzień {state.day} · {formatClock(state.timeMinutes)}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-[#0D1016] border border-[#1E2533] text-[#F5B700] font-bold">
              {formatPln(state.cash)}
            </span>
          </div>
        </div>

        {/* Summary metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Przystanki GTFS', value: state.stops.length },
            { label: 'Linie / brygady', value: `${state.lines.length} / ${totalBrigades}` },
            { label: 'Aktywne zdarzenia', value: activeIncidentsCount },
            { label: 'Zadowolenie', value: `${Math.round(state.satisfaction)}%` },
          ].map((m) => (
            <div
              key={m.label}
              className="p-4 rounded-xl bg-[#0D1016] border border-[#1E2533]"
            >
              <div className="text-xs text-slate-400">{m.label}</div>
              <div className="text-xl font-mono font-bold text-white mt-1 tabular-nums">
                {m.value}
              </div>
            </div>
          ))}
        </div>

        {/* Live Remote Control: Maintenance Mode & Broadcast Notifications */}
        <RemoteControlPanel />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Economy */}
          <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#F5B700]" />
              Budżet i zadowolenie
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onAddCash(100000)}
                className="px-3 py-1.5 text-xs font-bold bg-[#1B2230] border border-[#2E3A50] text-emerald-300 rounded-lg hover:bg-[#263042]"
              >
                +100 000 zł
              </button>
              <button
                type="button"
                onClick={() => onAddCash(1000000)}
                className="px-3 py-1.5 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24]"
              >
                +1 000 000 zł
              </button>
              <button
                type="button"
                onClick={onClearLoan}
                disabled={state.loanBalance <= 0}
                className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:bg-[#263042] disabled:opacity-40"
              >
                Wyzeruj kredyt ({formatPln(state.loanBalance)})
              </button>
              <button
                type="button"
                onClick={onMaxSatisfaction}
                className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-sky-300 rounded-lg hover:bg-[#263042]"
              >
                Zadowolenie 100%
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = Number(customAmount);
                if (Number.isFinite(val) && val !== 0) onAddCash(val);
              }}
              className="flex gap-2"
            >
              <input
                type="number"
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                className="flex-1 px-3 py-1.5 text-xs font-mono bg-[#12161F] border border-[#273041] rounded-lg text-white"
                placeholder="Własna kwota (np. 500000 lub -50000)"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-bold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700]"
              >
                Zmień saldo
              </button>
            </form>
          </div>

          {/* Time Control */}
          <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#F5B700]" />
              Skok w czasie
            </h2>
            <div className="flex flex-wrap gap-2">
              {[
                { label: '06:00 (Start)', min: 360 },
                { label: '08:00 (Szczyt rano)', min: 480 },
                { label: '12:00 (Południe)', min: 720 },
                { label: '16:30 (Szczyt popołud.)', min: 990 },
                { label: '21:00 (Wieczór)', min: 1260 },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => onSetTime(t.min)}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-slate-200 rounded-lg hover:border-[#F5B700]"
                >
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onSetTime(360, true)}
                className="px-3 py-1.5 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24]"
              >
                + Następny dzień (06:00)
              </button>
            </div>
          </div>

          {/* Incidents & Closures */}
          <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Construction className="w-4 h-4 text-[#F5B700]" />
              Zdarzenia i zamknięcia ulic
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onTriggerIncident}
                className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700] inline-flex items-center gap-1.5"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-[#F5B700]" />
                Losowe zdarzenie
              </button>
              <button
                type="button"
                onClick={() => onTriggerStreetClosure('roadworks')}
                className="px-3 py-1.5 text-xs font-semibold bg-red-950/50 border border-red-800/70 text-red-200 rounded-lg hover:bg-red-900/60"
              >
                Zamknięcie: Remont
              </button>
              <button
                type="button"
                onClick={() => onTriggerStreetClosure('sudden')}
                className="px-3 py-1.5 text-xs font-semibold bg-red-950/50 border border-red-800/70 text-red-200 rounded-lg hover:bg-red-900/60"
              >
                Zamknięcie: Nagłe
              </button>
              <button
                type="button"
                onClick={() => onTriggerStreetClosure('event')}
                className="px-3 py-1.5 text-xs font-semibold bg-red-950/50 border border-red-800/70 text-red-200 rounded-lg hover:bg-red-900/60"
              >
                Zamknięcie: Wydarzenie
              </button>
              <button
                type="button"
                onClick={onTriggerMassEvent}
                className="px-3 py-1.5 text-xs font-semibold bg-sky-950/50 border border-sky-700/70 text-sky-200 rounded-lg hover:bg-sky-900/60 inline-flex items-center gap-1.5"
              >
                <Ticket className="w-3.5 h-3.5" />
                Wydarzenie masowe
              </button>
              <button
                type="button"
                onClick={onTriggerReplacementBus}
                className="px-3 py-1.5 text-xs font-semibold bg-red-950/50 border border-red-800/70 text-red-200 rounded-lg hover:bg-red-900/60 inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Awaria tramwaju (Z)
              </button>
              <button
                type="button"
                onClick={onResolveAllIncidents}
                disabled={activeIncidentsCount === 0}
                className="px-3 py-1.5 text-xs font-semibold bg-emerald-950/50 border border-emerald-700/70 text-emerald-300 rounded-lg hover:bg-emerald-900/60 disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Zakończ wszystkie ({activeIncidentsCount})
              </button>
            </div>
          </div>

          {/* Fleet & Drivers */}
          <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Bus className="w-4 h-4 text-[#F5B700]" />
              Tabor i kadra (testowe)
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onRepairAllBuses}
                className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-emerald-300 rounded-lg hover:bg-[#263042] inline-flex items-center gap-1.5"
              >
                <Wrench className="w-3.5 h-3.5" />
                Napraw całą flotę (100%)
              </button>
              <button
                type="button"
                onClick={onWashAllBuses}
                className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-sky-300 rounded-lg hover:bg-[#263042] inline-flex items-center gap-1.5"
              >
                <Droplets className="w-3.5 h-3.5" />
                Umyj całą flotę (100%)
              </button>
              <button
                type="button"
                onClick={() => onGrantBus('electric-12')}
                className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700]"
              >
                + Darmowy elektryk 12m
              </button>
              <button
                type="button"
                onClick={() => onGrantBus('art-electric-18')}
                className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700]"
              >
                + Darmowy przegub 18m
              </button>
              <button
                type="button"
                onClick={onFreeRefreshCandidates}
                className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-sky-300 rounded-lg hover:bg-[#263042] inline-flex items-center gap-1.5"
              >
                <Users className="w-3.5 h-3.5" />
                Nowi kandydaci (0 zł)
              </button>
            </div>
          </div>
        </div>

        {/* Save tools & Beta testers list */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#F5B700]" />
              Uprawnieni betatesterzy ({AUTHORIZED_OPERATORS.length})
            </h2>
            <div className="divide-y divide-[#1E2533] text-xs">
              {AUTHORIZED_OPERATORS.map((acc) => (
                <div key={acc.username} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-mono font-bold text-white">{acc.username}</span>
                    <span className="text-slate-400 ml-2">{acc.displayName}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-semibold ${
                      acc.isAdmin
                        ? 'bg-[#F5B700]/15 text-[#F5B700] border border-[#F5B700]/30'
                        : 'bg-[#12161F] text-slate-300 border border-[#273041]'
                    }`}
                  >
                    {acc.role}
                  </span>
                </div>
              ))}
            </div>
            <div className="text-[11px] text-slate-500">
              Aby dodać lub usunąć konto, edytuj plik <span className="font-mono text-slate-300">src/data/authUsers.ts</span>.
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-white">Zapis i diagnostyka</h2>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleExportSave}
                  className="px-3.5 py-2 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700] flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#F5B700]" />
                  Eksportuj zapis gry (JSON)
                </button>
                <button
                  type="button"
                  onClick={onRestartTutorial}
                  className="px-3.5 py-2 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700] flex items-center justify-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#F5B700]" />
                  Uruchom samouczek ponownie
                </button>
                <button
                  type="button"
                  onClick={onResetSave}
                  className="px-3.5 py-2 text-xs font-semibold bg-red-950/60 border border-red-800/70 text-red-300 rounded-lg hover:bg-red-900/60 flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Resetuj zapis i wróć do konfiguratora
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
