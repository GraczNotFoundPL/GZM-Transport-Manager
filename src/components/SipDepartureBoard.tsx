import React, { useMemo } from 'react';
import { Monitor, X, Clock, AlertTriangle } from 'lucide-react';
import { BusStop, GameState } from '../types/transit';
import { formatClock, getStopDeparturesSip } from '../services/simulationEngine';

interface SipDepartureBoardProps {
  stop: BusStop;
  state: GameState;
  onClose: () => void;
}

export const SipDepartureBoard: React.FC<SipDepartureBoardProps> = ({
  stop,
  state,
  onClose,
}) => {
  const departures = useMemo(
    () => getStopDeparturesSip(stop.id, state, 7),
    [stop.id, state.timeMinutes, state.lines, state.incidents]
  );

  const servingLines = useMemo(
    () =>
      state.lines.filter((l) =>
        l.directions.some((d) => d.stops.some((s) => s.stopId === stop.id))
      ),
    [state.lines, stop.id]
  );

  const activeWarning = useMemo(
    () =>
      state.incidents.find(
        (i) =>
          !i.resolved &&
          (i.affectedStopIds.includes(stop.id) ||
            (i.type === 'replacement_bus' &&
              servingLines.some((l) => i.affectedLineIds.includes(l.id))))
      ) ?? null,
    [state.incidents, stop.id, servingLines]
  );

  return (
    <div className="absolute bottom-4 right-4 z-[420] w-[340px] sm:w-[372px] bg-[#07090D]/98 backdrop-blur border border-[#F5B700]/50 rounded-xl shadow-2xl overflow-hidden anim-scale-in">
      {/* SDIP Header Bar */}
      <div className="px-4 py-2.5 bg-[#0A0C10] border-b border-[#1E2533] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-[#F5B700] tracking-wider uppercase">
            <Monitor className="w-3.5 h-3.5 shrink-0" />
            <span>SDIP / SIP · {stop.isCustom ? 'Własny' : stop.stopCode || 'GTFS'}</span>
          </div>
          <div className="text-sm font-extrabold text-white truncate mt-0.5">
            {stop.name}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2 py-0.5 rounded bg-[#12161F] border border-[#273041] font-mono text-xs font-bold text-[#F5B700] tabular-nums inline-flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {formatClock(state.timeMinutes)}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-md"
            aria-label="Zamknij tablicę SIP"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Amber LED Departure Board */}
      <div className="p-3 bg-[#050608]">
        <div className="grid grid-cols-[54px_1fr_56px] gap-2 px-2 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-500 border-b border-[#1E2533]">
          <span>Linia</span>
          <span>Kierunek</span>
          <span className="text-right">Odjazd</span>
        </div>

        {departures.length === 0 ? (
          <div className="py-6 px-3 text-center space-y-1">
            <div className="font-mono text-xs font-bold text-[#F5B700]/80">
              BRAK PLANOWYCH ODJAZDÓW
            </div>
            <div className="text-[11px] text-slate-400">
              {servingLines.length === 0
                ? 'Żadna aktywna linia nie obsługuje tego przystanku.'
                : 'Brak kursów w ciągu najbliższych 3 godzin.'}
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[#141923]">
            {departures.map((dep) => {
              const isNow = dep.etaMin === 0;
              return (
                <div
                  key={dep.id}
                  className="grid grid-cols-[54px_1fr_56px] gap-2 items-center px-2 py-2 font-mono text-xs"
                >
                  <div className="flex items-center gap-1">
                    <span
                      className="px-1.5 py-0.5 rounded font-extrabold text-[11px] leading-none"
                      style={{
                        backgroundColor:
                          dep.lineType === 'replacement'
                            ? '#EF4444'
                            : dep.lineType === 'special'
                            ? '#38BDF8'
                            : dep.lineColor,
                        color:
                          dep.lineType === 'regular' &&
                          dep.lineColor.toUpperCase() === '#F5B700'
                            ? '#050608'
                            : dep.lineType === 'special'
                            ? '#050608'
                            : '#FFFFFF',
                      }}
                    >
                      {dep.lineNumber}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[#FDE047] font-semibold truncate text-[12px]">
                      {dep.headsign}
                    </div>
                    {dep.lineType === 'replacement' && (
                      <div className="text-[9px] text-red-400 font-bold leading-none mt-0.5">
                        KOMUNIKACJA ZASTĘPCZA
                      </div>
                    )}
                    {dep.lineType === 'special' && (
                      <div className="text-[9px] text-sky-400 font-bold leading-none mt-0.5">
                        KURS SPECJALNY
                      </div>
                    )}
                  </div>
                  <div className="text-right tabular-nums">
                    <div
                      className={`font-bold text-[12px] ${
                        isNow ? 'text-emerald-400 animate-pulse' : 'text-[#F5B700]'
                      }`}
                    >
                      {isNow ? 'TERAZ' : `${dep.etaMin} min`}
                    </div>
                    <div className="text-[9px] text-slate-500">
                      {dep.clockStr}
                      {dep.delayMin > 0 && (
                        <span className="text-red-400 ml-1">+{dep.delayMin}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Warning ticker or stop metadata footer */}
      {activeWarning ? (
        <div className="px-3 py-2 bg-red-950/60 border-t border-red-800/70 text-[11px] text-red-200 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
          <span className="truncate font-semibold">{activeWarning.title}</span>
        </div>
      ) : (
        <div className="px-3.5 py-2 bg-[#0A0C10] border-t border-[#1E2533] flex items-center justify-between gap-2 text-[11px] text-slate-400">
          <span className="truncate">
            {stop.cityName ? `${stop.cityName} · ` : ''}
            {stop.street ?? '—'}
          </span>
          <span className="font-mono tabular-nums text-slate-300 shrink-0">
            Popyt {stop.demand.toFixed(1)}× · {stop.shelter ? 'Wiata' : 'Bez wiaty'}
          </span>
        </div>
      )}
    </div>
  );
};
