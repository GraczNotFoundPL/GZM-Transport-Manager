import React, { useState } from 'react';
import { Wrench, ShoppingCart, Trash2, Users, Zap, Fuel, Gauge, Droplets } from 'lucide-react';
import { BusModel, GameState } from '../types/transit';
import { BUS_CATALOG } from '../data/catalog';
import { formatPln } from '../services/simulationEngine';
import { BusBlueprintSvg } from './BusBlueprintSvg';

interface FleetViewProps {
  state: GameState;
  onBuyBus: (model: BusModel) => void;
  onRepairBus: (busId: string) => void;
  onWashBus: (busId: string) => void;
  onWashAllBuses: () => void;
  onSellBus: (busId: string) => void;
}

export const FleetView: React.FC<FleetViewProps> = ({
  state,
  onBuyBus,
  onRepairBus,
  onWashBus,
  onWashAllBuses,
  onSellBus,
}) => {
  const [section, setSection] = useState<'depot' | 'market'>('depot');

  const assignmentMap = new Map<string, string>();
  for (const line of state.lines) {
    for (const brig of line.brigades) {
      if (brig.busId) assignmentMap.set(brig.busId, `${line.number} / ${brig.code}`);
    }
  }

  const WASH_PRICE = 350;
  const dirtyBusesCount = state.buses.filter((b) => (b.cleanliness ?? 100) < 98).length;
  const washAllCost = dirtyBusesCount * WASH_PRICE;

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-6 bg-[#050608] text-slate-100 anim-enter">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Flota i zajezdnia GZM</h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Zarządzaj stanem technicznym pojazdów i kupuj nowe autobusy do obsługi brygad.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {section === 'depot' && dirtyBusesCount > 0 && (
              <button
                type="button"
                disabled={state.cash < washAllCost}
                onClick={onWashAllBuses}
                className="px-3.5 py-2 text-xs font-semibold bg-[#12161F] border border-sky-700/60 text-sky-300 rounded-lg hover:bg-sky-950/50 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Droplets className="w-3.5 h-3.5" />
                Umyj całą flotę ({dirtyBusesCount} · {formatPln(washAllCost)})
              </button>
            )}
            <div className="flex items-center gap-1 p-1 bg-[#12161F] border border-[#1E2533] rounded-lg">
              <button
                type="button"
                onClick={() => setSection('depot')}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  section === 'depot'
                    ? 'bg-[#F5B700] text-[#050608]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Zajezdnia ({state.buses.length})
              </button>
              <button
                type="button"
                onClick={() => setSection('market')}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  section === 'market'
                    ? 'bg-[#F5B700] text-[#050608]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                Salon taboru
              </button>
            </div>
          </div>
        </div>

        {section === 'depot' ? (
          <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#12161F] border-b border-[#1E2533] text-xs text-slate-400">
                  <tr>
                    <th className="text-left px-5 py-3 font-semibold">Nr taborowy</th>
                    <th className="text-left px-5 py-3 font-semibold">Model pojazdu</th>
                    <th className="text-left px-5 py-3 font-semibold">Brygada</th>
                    <th className="text-right px-5 py-3 font-semibold">Pojemność</th>
                    <th className="text-right px-5 py-3 font-semibold">Przebieg</th>
                    <th className="text-right px-5 py-3 font-semibold">Stan tech.</th>
                    <th className="text-right px-5 py-3 font-semibold">Czystość</th>
                    <th className="text-right px-5 py-3 font-semibold">Akcje</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2533]">
                  {state.buses.map((bus) => {
                    const model = BUS_CATALOG.find((m) => m.id === bus.modelId) ?? BUS_CATALOG[1];
                    const assigned = assignmentMap.get(bus.id);
                    const repairCost = Math.max(0, Math.round((100 - bus.condition) * 420));
                    const cleanVal = Math.round(bus.cleanliness ?? 100);
                    const resellValue = Math.round(
                      model.price * (0.45 + (bus.condition / 100) * 0.25)
                    );
                    return (
                      <tr key={bus.id} className="hover:bg-[#12161F] transition-colors">
                        <td className="px-5 py-3.5 font-mono font-bold text-[#F5B700]">
                          {bus.fleetNumber}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-white">{model.model}</div>
                          <div className="text-xs text-slate-400">
                            {model.lengthMeters}m · {model.operatingCostPerKm.toFixed(2)} zł/km
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs font-mono text-slate-300">
                          {assigned ?? <span className="text-slate-500">Rezerwa w zajezdni</span>}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-300">
                          {model.capacity} pas.
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-300">
                          {Math.round(bus.mileageKm).toLocaleString('pl-PL')} km
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span
                            className={`font-mono font-bold tabular-nums ${
                              bus.condition >= 80
                                ? 'text-emerald-400'
                                : bus.condition >= 50
                                ? 'text-[#F5B700]'
                                : 'text-red-400'
                            }`}
                          >
                            {Math.round(bus.condition)}%
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex flex-col items-end gap-1">
                            <span
                              className={`font-mono font-bold tabular-nums text-xs ${
                                cleanVal >= 75
                                  ? 'text-sky-300'
                                  : cleanVal >= 45
                                  ? 'text-[#F5B700]'
                                  : 'text-red-400'
                              }`}
                            >
                              {cleanVal}%
                            </span>
                            <div className="w-14 h-1.5 bg-[#1B2230] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  cleanVal >= 75
                                    ? 'bg-sky-400'
                                    : cleanVal >= 45
                                    ? 'bg-[#F5B700]'
                                    : 'bg-red-500'
                                }`}
                                style={{ width: `${cleanVal}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {cleanVal < 98 && (
                              <button
                                type="button"
                                disabled={state.cash < WASH_PRICE}
                                onClick={() => onWashBus(bus.id)}
                                className="px-2.5 py-1.5 text-xs font-semibold bg-[#12161F] border border-sky-700/60 text-sky-300 rounded-lg hover:bg-sky-950/50 disabled:opacity-40 inline-flex items-center gap-1"
                              >
                                <Droplets className="w-3 h-3" />
                                Myjnia ({formatPln(WASH_PRICE)})
                              </button>
                            )}
                            {bus.condition < 96 && (
                              <button
                                type="button"
                                disabled={state.cash < repairCost}
                                onClick={() => onRepairBus(bus.id)}
                                className="px-2.5 py-1.5 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:bg-[#263042] disabled:opacity-40 inline-flex items-center gap-1"
                              >
                                <Wrench className="w-3 h-3 text-[#F5B700]" />
                                Serwis ({formatPln(repairCost)})
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSellBus(bus.id)}
                              className="px-2.5 py-1.5 text-xs font-medium text-red-400 hover:bg-red-950/40 rounded-lg inline-flex items-center gap-1"
                              title={`Sprzedaj za ${formatPln(resellValue)}`}
                            >
                              <Trash2 className="w-3 h-3" />
                              Sprzedaj
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {BUS_CATALOG.map((model) => {
              const canAfford = state.cash >= model.price;
              const isElectric =
                model.busClass === 'electric' || model.busClass === 'electric_articulated';
              return (
                <div
                  key={model.id}
                  className="bg-[#0D1016] border border-[#1E2533] rounded-xl overflow-hidden flex flex-col hover:border-[#334155] transition-colors"
                >
                  <div className="aspect-[16/9] bg-[#0A0D13] relative overflow-hidden border-b border-[#1E2533]">
                    <BusBlueprintSvg
                      busClass={model.busClass}
                      lengthMeters={model.lengthMeters}
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                        <span>{model.manufacturer}</span>
                        <span className="font-mono tabular-nums">{model.lengthMeters} m</span>
                      </div>
                      <h3 className="text-lg font-bold text-white">{model.model}</h3>
                      <p className="text-xs text-slate-400 leading-relaxed">{model.description}</p>

                      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#1E2533] text-xs">
                        <div>
                          <div className="text-slate-500 flex items-center gap-1">
                            <Users className="w-3 h-3" /> Miejsca
                          </div>
                          <div className="font-mono font-bold tabular-nums text-white mt-0.5">
                            {model.capacity}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 flex items-center gap-1">
                            {isElectric ? <Zap className="w-3 h-3" /> : <Fuel className="w-3 h-3" />}{' '}
                            Koszt/km
                          </div>
                          <div className="font-mono font-bold tabular-nums text-white mt-0.5">
                            {model.operatingCostPerKm.toFixed(2)} zł
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 flex items-center gap-1">
                            <Gauge className="w-3 h-3" /> Eko
                          </div>
                          <div className="font-mono font-bold tabular-nums text-white mt-0.5">
                            {model.ecoScore}/100
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#1E2533] flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] text-slate-500">Cena katalogowa</div>
                        <div className="text-base font-mono font-bold tabular-nums text-[#F5B700]">
                          {formatPln(model.price)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyBus(model)}
                        className="px-4 py-2 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                      >
                        Kup pojazd
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
