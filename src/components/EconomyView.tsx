import React from 'react';
import { Landmark, TrendingUp, TrendingDown, ShieldCheck, UserPlus, UserMinus } from 'lucide-react';
import { GameState, PolicySettings } from '../types/transit';
import { formatClock, formatPln } from '../services/simulationEngine';

interface EconomyViewProps {
  state: GameState;
  onUpdatePolicies: (policies: PolicySettings) => void;
  onTakeLoan: (amount: number) => void;
  onRepayLoan: (amount: number) => void;
  onHireInspector: () => void;
  onFireInspector: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  tickets: 'Bilety pasażerskie',
  subsidy: 'Dopłata ZTM / kapitał',
  fuel: 'Paliwo i energia',
  salaries: 'Wynagrodzenia kadry',
  maintenance: 'Serwis i utrzymanie',
  wash: 'Myjnia zajezdni',
  bus_purchase: 'Zakup pojazdu',
  bus_sale: 'Sprzedaż pojazdu',
  bonus: 'Premia reputacyjna',
  fine: 'Kary i odsetki',
  fare_fine: 'Mandaty za brak biletu',
  loan: 'Kredyt bankowy',
};

const INSPECTOR_DAILY_SALARY = 240;

export const EconomyView: React.FC<EconomyViewProps> = ({
  state,
  onUpdatePolicies,
  onTakeLoan,
  onRepayLoan,
  onHireInspector,
  onFireInspector,
}) => {
  const inspectorsCount = state.ticketInspectorsCount ?? 0;
  const evasionPct = Math.max(2, 14 - inspectorsCount * 2);
  const todayFines = state.todayFareFines ?? 0;
  const todayProfit = state.todayRevenue - state.todayExpenses;
  const onTimePct =
    state.todayTotalSamples > 0
      ? Math.round((state.todayOnTimeSamples / state.todayTotalSamples) * 100)
      : 100;

  const chartDays = [
    ...state.dailyStats.slice(-6),
    {
      day: state.day,
      revenue: state.todayRevenue,
      expenses: state.todayExpenses,
      passengers: state.todayPassengers,
      kmDriven: state.todayKm,
      onTimePercent: onTimePct,
      avgSatisfaction: state.satisfaction,
    },
  ];
  const maxBarValue = Math.max(10000, ...chartDays.flatMap((d) => [d.revenue, d.expenses]));

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-6 bg-[#050608] text-slate-100 anim-enter">
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Ekonomia i budżet przewoźnika</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Analizuj przychody z biletów i dopłat metropolitalnych oraz zarządzaj polityką cenową.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-4">
            <div className="text-xs text-slate-400">Saldo bieżące</div>
            <div className="text-2xl font-mono font-bold tabular-nums text-[#F5B700] mt-1">
              {formatPln(state.cash)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
              Zadłużenie: {formatPln(state.loanBalance)}
            </div>
          </div>

          <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-4">
            <div className="text-xs text-slate-400">Bilans dzisiejszy (Dzień {state.day})</div>
            <div
              className={`text-2xl font-mono font-bold tabular-nums mt-1 flex items-center gap-1.5 ${
                todayProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {todayProfit >= 0 ? (
                <TrendingUp className="w-5 h-5" />
              ) : (
                <TrendingDown className="w-5 h-5" />
              )}
              {formatPln(todayProfit)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
              +{formatPln(state.todayRevenue)} / -{formatPln(state.todayExpenses)}
            </div>
          </div>

          <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-4">
            <div className="text-xs text-slate-400">Przewiezieni dzisiaj</div>
            <div className="text-2xl font-mono font-bold tabular-nums text-white mt-1">
              {state.todayPassengers.toLocaleString('pl-PL')}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
              Łącznie: {state.totalPassengersServed.toLocaleString('pl-PL')} pas.
            </div>
          </div>

          <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-4">
            <div className="text-xs text-slate-400">Zadowolenie / Punktualność</div>
            <div className="text-2xl font-mono font-bold tabular-nums text-white mt-1">
              {Math.round(state.satisfaction)}% · {onTimePct}%
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
              Dzisiaj: {state.todayKm.toFixed(1)} km
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Przychody i koszty według dni</h2>
              <div className="flex items-center gap-4 text-xs text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#F5B700]" /> Przychody
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-600" /> Koszty
                </span>
              </div>
            </div>

            <div className="h-56 flex items-end justify-around gap-4 pt-4 border-b border-[#1E2533]">
              {chartDays.map((d) => {
                const revH = Math.max(4, Math.round((d.revenue / maxBarValue) * 180));
                const expH = Math.max(4, Math.round((d.expenses / maxBarValue) * 180));
                return (
                  <div key={d.day} className="flex flex-col items-center gap-2 flex-1 max-w-[80px]">
                    <div className="flex items-end gap-1.5 h-[184px]">
                      <div
                        className="w-5 bg-[#F5B700] rounded-t-sm transition-all duration-500"
                        style={{ height: `${revH}px` }}
                        title={`Przychody: ${formatPln(d.revenue)}`}
                      />
                      <div
                        className="w-5 bg-slate-600 rounded-t-sm transition-all duration-500"
                        style={{ height: `${expH}px` }}
                        title={`Koszty: ${formatPln(d.expenses)}`}
                      />
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">Dzień {d.day}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="xl:col-span-5 space-y-5">
            <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4">
              <h2 className="text-sm font-bold text-white">Polityka cenowa i serwisowa</h2>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">Cena biletu GZM</span>
                  <span className="font-mono font-bold text-[#F5B700] tabular-nums">
                    {state.policies.ticketPrice.toFixed(2)} zł
                  </span>
                </div>
                <input
                  type="range"
                  min={2.5}
                  max={8.0}
                  step={0.1}
                  value={state.policies.ticketPrice}
                  onChange={(e) =>
                    onUpdatePolicies({
                      ...state.policies,
                      ticketPrice: Number(e.target.value),
                    })
                  }
                  className="w-full"
                />
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>2,50 zł (więcej pas.)</span>
                  <span>8,00 zł (mniejszy popyt)</span>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#1E2533]">
                <div className="text-xs font-semibold text-slate-300">Standard serwisu taboru</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'economy', label: 'Oszczędny' },
                    { id: 'standard', label: 'Standardowy' },
                    { id: 'premium', label: 'Rozszerzony' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdatePolicies({
                          ...state.policies,
                          maintenanceBudget: opt.id as PolicySettings['maintenanceBudget'],
                        })
                      }
                      className={`py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                        state.policies.maintenanceBudget === opt.id
                          ? 'bg-[#F5B700] text-[#050608] border-[#F5B700]'
                          : 'bg-[#12161F] text-slate-300 border-[#273041] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#F5B700]" />
                  Kontrolerzy biletów
                </h2>
                <span className="font-mono text-xs font-bold text-[#F5B700] tabular-nums">
                  {inspectorsCount} os.
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2 rounded-lg bg-[#12161F] border border-[#1E2533]">
                  <div className="text-[10px] text-slate-400">Jazda na gapę</div>
                  <div className={`font-mono font-bold tabular-nums mt-0.5 ${evasionPct <= 4 ? 'text-emerald-400' : evasionPct <= 8 ? 'text-[#F5B700]' : 'text-red-400'}`}>
                    {evasionPct}%
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#12161F] border border-[#1E2533]">
                  <div className="text-[10px] text-slate-400">Mandaty dziś</div>
                  <div className="font-mono font-bold tabular-nums text-emerald-400 mt-0.5">
                    +{formatPln(todayFines)}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#12161F] border border-[#1E2533]">
                  <div className="text-[10px] text-slate-400">Koszt dzienny</div>
                  <div className="font-mono font-bold tabular-nums text-slate-200 mt-0.5">
                    {formatPln(inspectorsCount * INSPECTOR_DAILY_SALARY)}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                Każdy kontroler obniża jazdę bez biletu o 2% (min. 2%) i generuje wpływy z mandatów.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={state.cash < 1500}
                  onClick={onHireInspector}
                  className="px-3 py-1.5 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24] disabled:opacity-40 inline-flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Zatrudnij (1 500 zł)
                </button>
                <button
                  type="button"
                  disabled={inspectorsCount <= 0}
                  onClick={onFireInspector}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:bg-[#263042] disabled:opacity-40 inline-flex items-center gap-1.5"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  Zwolnij 1 os.
                </button>
              </div>
            </div>

            <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Landmark className="w-4 h-4 text-[#F5B700]" />
                Linia kredytowa
              </h2>
              <p className="text-xs text-slate-400">
                Aktualny dług:{' '}
                <strong className="font-mono text-white">{formatPln(state.loanBalance)}</strong>.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onTakeLoan(300000)}
                  className="px-3 py-1.5 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24]"
                >
                  Pożycz 300 000 zł
                </button>
                <button
                  type="button"
                  disabled={
                    state.loanBalance <= 0 || state.cash < Math.min(300000, state.loanBalance)
                  }
                  onClick={() => onRepayLoan(Math.min(300000, state.loanBalance))}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:bg-[#263042] disabled:opacity-40"
                >
                  Spłać do 300 000 zł
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-[#1E2533] flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">Dziennik operacji finansowych</h2>
            <span className="text-xs font-mono text-slate-500">
              Ostatnie {Math.min(30, state.transactions.length)} wpisów
            </span>
          </div>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-xs">
              <thead className="bg-[#12161F] text-slate-400 border-b border-[#1E2533] sticky top-0">
                <tr>
                  <th className="text-left px-5 py-2.5 font-semibold">Czas</th>
                  <th className="text-left px-5 py-2.5 font-semibold">Kategoria</th>
                  <th className="text-left px-5 py-2.5 font-semibold">Opis</th>
                  <th className="text-right px-5 py-2.5 font-semibold">Kwota</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2533]">
                {state.transactions.slice(0, 30).map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#12161F]">
                    <td className="px-5 py-2.5 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      Dzień {tx.day}, {formatClock(tx.minute)}
                    </td>
                    <td className="px-5 py-2.5 text-slate-400 whitespace-nowrap">
                      {CATEGORY_LABELS[tx.category] ?? tx.category}
                    </td>
                    <td className="px-5 py-2.5 text-slate-200">{tx.description}</td>
                    <td
                      className={`px-5 py-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                        tx.amount >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {tx.amount >= 0 ? '+' : ''}
                      {formatPln(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
