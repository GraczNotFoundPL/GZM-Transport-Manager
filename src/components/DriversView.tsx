import React, { useState } from 'react';
import { RefreshCw, UserPlus, UserMinus } from 'lucide-react';
import { Driver, GameState } from '../types/transit';
import { formatPln } from '../services/simulationEngine';

interface DriversViewProps {
  state: GameState;
  onHireDriver: (driver: Driver) => void;
  onFireDriver: (driverId: string) => void;
  onRefreshCandidates: () => void;
}

export const DriversView: React.FC<DriversViewProps> = ({
  state,
  onHireDriver,
  onFireDriver,
  onRefreshCandidates,
}) => {
  const [section, setSection] = useState<'roster' | 'market'>('roster');

  const assignmentMap = new Map<string, string>();
  for (const line of state.lines) {
    for (const brig of line.brigades) {
      if (brig.driverId) assignmentMap.set(brig.driverId, `${line.number} / ${brig.code}`);
    }
  }

  const dailyPayroll = state.drivers.reduce((acc, d) => acc + d.dailySalary, 0);

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-6 bg-[#050608] text-slate-100 anim-enter">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Kadry i kierowcy GZM</h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Zatrudniaj kierowców z uprawnieniami kat. D / 18m. Dzienne wynagrodzenia:{' '}
              <span className="font-mono font-bold text-[#F5B700] tabular-nums">
                {formatPln(dailyPayroll)}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#12161F] border border-[#1E2533] rounded-lg">
            <button
              type="button"
              onClick={() => setSection('roster')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                section === 'roster'
                  ? 'bg-[#F5B700] text-[#050608]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Zatrudnieni ({state.drivers.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('market')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                section === 'market'
                  ? 'bg-[#F5B700] text-[#050608]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Rekrutacja ({state.candidatePool.length})
            </button>
          </div>
        </div>

        {section === 'roster' ? (
          <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#12161F] border-b border-[#1E2533] text-xs text-slate-400">
                  <tr>
                    <th className="text-left px-5 py-3 font-semibold">Kierowca</th>
                    <th className="text-left px-5 py-3 font-semibold">Uprawnienia</th>
                    <th className="text-left px-5 py-3 font-semibold">Brygada</th>
                    <th className="text-right px-5 py-3 font-semibold">Punktualność</th>
                    <th className="text-right px-5 py-3 font-semibold">Eko-jazda</th>
                    <th className="text-right px-5 py-3 font-semibold">Stawka / dzień</th>
                    <th className="text-right px-5 py-3 font-semibold">Akcja</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2533]">
                  {state.drivers.map((drv) => {
                    const assigned = assignmentMap.get(drv.id);
                    return (
                      <tr key={drv.id} className="hover:bg-[#12161F]">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-white">
                            {drv.firstName} {drv.lastName}
                          </div>
                          <div className="text-xs text-slate-400">
                            {drv.age} lat · {drv.experienceYears} lat stażu
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-300">
                          {drv.hasArticulatedLicense ? 'Kat. D + przegub 18m' : 'Kat. D (do 12m)'}
                        </td>
                        <td className="px-5 py-3.5 text-xs font-mono text-slate-300">
                          {assigned ?? <span className="text-slate-500">Rezerwa</span>}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums font-bold text-white">
                          {drv.reliability}%
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-300">
                          {drv.ecoDriving}%
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums font-bold text-[#F5B700]">
                          {formatPln(drv.dailySalary)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => onFireDriver(drv.id)}
                            className="px-2.5 py-1.5 text-xs font-medium text-red-400 hover:bg-red-950/40 rounded-lg inline-flex items-center gap-1"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                            Zwolnij
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs text-slate-400">
                Opłata rekrutacyjna:{' '}
                <span className="font-mono font-semibold text-white">3 500 zł</span>
              </div>
              <button
                type="button"
                disabled={state.cash < 2000}
                onClick={onRefreshCandidates}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#12161F] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700] disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Odśwież ogłoszenia (2 000 zł)
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {state.candidatePool.map((cand) => (
                <div
                  key={cand.id}
                  className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#334155] transition-colors"
                >
                  <div className="space-y-3">
                    <div>
                      <div className="text-base font-bold text-white">
                        {cand.firstName} {cand.lastName}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {cand.age} lat · {cand.experienceYears} lat stażu ·{' '}
                        {cand.hasArticulatedLicense ? 'Kat. D + 18m' : 'Kat. D (12m)'}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-[#1E2533]">
                      <div>
                        <div className="text-slate-500">Punktualność</div>
                        <div className="font-mono font-bold tabular-nums text-white mt-0.5">
                          {cand.reliability}%
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Stres</div>
                        <div className="font-mono font-bold tabular-nums text-white mt-0.5">
                          {cand.stressResistance}%
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Eko-jazda</div>
                        <div className="font-mono font-bold tabular-nums text-white mt-0.5">
                          {cand.ecoDriving}%
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#1E2533] flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-slate-500">Stawka / dzień</div>
                      <div className="text-sm font-mono font-bold tabular-nums text-[#F5B700]">
                        {formatPln(cand.dailySalary)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={state.cash < 3500}
                      onClick={() => onHireDriver(cand)}
                      className="px-3.5 py-2 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24] disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Zatrudnij
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
