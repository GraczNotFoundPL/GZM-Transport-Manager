import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Route,
  CalendarClock,
  RefreshCw,
  ArrowLeftRight,
  Loader2,
  AlertCircle,
  Eye,
  Wand2,
  X,
  MapPin,
} from 'lucide-react';
import {
  ActiveBusState,
  Brigade,
  BusLine,
  BusStop,
  GameState,
  RouteDirection,
} from '../types/transit';
import { BUS_CATALOG, LINE_COLORS } from '../data/catalog';
import { calculateRoadRoute } from '../services/osmService';
import {
  findTripConflicts,
  formatClock,
  generateTripsWithHeadway,
  getClosedStreetStopsMap,
  getStopTimetableForTrip,
} from '../services/simulationEngine';
import { TransitMap } from './TransitMap';
import { CustomStopInput, CustomStopModal } from './CustomStopModal';

interface LinesEditorViewProps {
  state: GameState;
  activeBuses: ActiveBusState[];
  simStateRef: React.MutableRefObject<GameState | null>;
  simPaused: boolean;
  simSpeed: number;
  initialSelectedLineId?: string | null;
  onConsumeInitialLine?: () => void;
  onUpdateLines: (lines: BusLine[]) => void;
  onAddCustomStop: (data: CustomStopInput) => BusStop;
}

type EditorSubTab = 'directions' | 'brigades';

export const LinesEditorView: React.FC<LinesEditorViewProps> = ({
  state,
  activeBuses,
  simStateRef,
  simPaused,
  simSpeed,
  initialSelectedLineId,
  onConsumeInitialLine,
  onUpdateLines,
  onAddCustomStop,
}) => {
  const [selectedLineId, setSelectedLineId] = useState<string>(
    initialSelectedLineId ?? state.lines[0]?.id ?? ''
  );
  const [subTab, setSubTab] = useState<EditorSubTab>('directions');
  const [selectedDirId, setSelectedDirId] = useState<string>(
    state.lines[0]?.directions[0]?.id ?? ''
  );
  const [selectedBrigadeId, setSelectedBrigadeId] = useState<string>(
    state.lines[0]?.brigades[0]?.id ?? ''
  );
  const [routingBusy, setRoutingBusy] = useState(false);

  const [showNewLine, setShowNewLine] = useState(false);
  const [newLineNum, setNewLineNum] = useState('');
  const [newLineName, setNewLineName] = useState('');
  const [newLineColor, setNewLineColor] = useState(LINE_COLORS[1]);
  const [newLineType, setNewLineType] = useState<'regular' | 'replacement' | 'special'>('regular');

  useEffect(() => {
    if (!initialSelectedLineId) return;
    const found = state.lines.find((l) => l.id === initialSelectedLineId);
    if (found) {
      setSelectedLineId(found.id);
      setSelectedDirId(found.directions[0]?.id ?? '');
      setSelectedBrigadeId(found.brigades[0]?.id ?? '');
      setSubTab('directions');
    }
    onConsumeInitialLine?.();
  }, [initialSelectedLineId]);

  const [newTripDirId, setNewTripDirId] = useState('');
  const [newTripHour, setNewTripHour] = useState('08');
  const [newTripMin, setNewTripMin] = useState('00');

  const [genStart, setGenStart] = useState('06:00');
  const [genEnd, setGenEnd] = useState('22:00');
  const [genHeadway, setGenHeadway] = useState(20);
  const [genLayover, setGenLayover] = useState(6);

  const [previewTripId, setPreviewTripId] = useState<string | null>(null);
  const [addStopMode, setAddStopMode] = useState(false);
  const [pendingStopCoords, setPendingStopCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [blockedStopNotice, setBlockedStopNotice] = useState<string | null>(null);
  const blockedNoticeTimerRef = React.useRef<number | null>(null);

  const stopsMap = useMemo(() => new Map(state.stops.map((s) => [s.id, s])), [state.stops]);
  const closedStreetStopMap = useMemo(
    () => getClosedStreetStopsMap(state.incidents, state.stops),
    [state.incidents, state.stops]
  );
  const closedStreetStopIds = useMemo(
    () => Array.from(closedStreetStopMap.keys()),
    [closedStreetStopMap]
  );

  useEffect(() => {
    return () => {
      if (blockedNoticeTimerRef.current) {
        window.clearTimeout(blockedNoticeTimerRef.current);
      }
    };
  }, []);

  const selectedLine = state.lines.find((l) => l.id === selectedLineId) ?? state.lines[0] ?? null;
  const selectedDir =
    selectedLine?.directions.find((d) => d.id === selectedDirId) ??
    selectedLine?.directions[0] ??
    null;
  const selectedBrigade =
    selectedLine?.brigades.find((b) => b.id === selectedBrigadeId) ??
    selectedLine?.brigades[0] ??
    null;

  const updateLine = (lineId: string, updater: (line: BusLine) => BusLine) => {
    onUpdateLines(state.lines.map((l) => (l.id === lineId ? updater(l) : l)));
  };

  const handleSelectLine = (line: BusLine) => {
    setSelectedLineId(line.id);
    setSelectedDirId(line.directions[0]?.id ?? '');
    setSelectedBrigadeId(line.brigades[0]?.id ?? '');
    setPreviewTripId(null);
  };

  const handleCreateLine = (e: React.FormEvent) => {
    e.preventDefault();
    const num = newLineNum.trim();
    if (!num) return;
    const dirAId = `dir-${Date.now()}-A`;
    const newLine: BusLine = {
      id: `line-${Date.now()}`,
      number: num,
      name:
        newLineName.trim() ||
        (newLineType === 'replacement'
          ? `Komunikacja zastępcza ${num}`
          : newLineType === 'special'
          ? `Linia specjalna ${num}`
          : `Linia ${num}`),
      color: newLineColor,
      lineType: newLineType,
      active: true,
      directions: [
        {
          id: dirAId,
          code: 'A',
          name: 'Nowy kierunek A',
          headsign: 'Brak przystanków',
          stops: [],
          geometry: [],
          totalDistanceKm: 0,
          totalMinutes: 0,
          routedViaOsrm: false,
        },
      ],
      brigades: [
        {
          id: `brig-${Date.now()}-1`,
          code: `${num}-01`,
          busId: null,
          driverId: null,
          trips: [],
        },
      ],
    };
    onUpdateLines([...state.lines, newLine]);
    setSelectedLineId(newLine.id);
    setSelectedDirId(dirAId);
    setSelectedBrigadeId(newLine.brigades[0].id);
    setShowNewLine(false);
    setNewLineNum('');
    setNewLineName('');
    setNewLineType('regular');
    setSubTab('directions');
  };

  const handleDeleteLine = (lineId: string) => {
    const next = state.lines.filter((l) => l.id !== lineId);
    onUpdateLines(next);
    if (selectedLineId === lineId) {
      const first = next[0];
      setSelectedLineId(first?.id ?? '');
      setSelectedDirId(first?.directions[0]?.id ?? '');
      setSelectedBrigadeId(first?.brigades[0]?.id ?? '');
    }
  };

  const recalculateDirectionRoute = async (
    line: BusLine,
    dirId: string,
    orderedStopIds: string[],
    extraStop?: BusStop
  ) => {
    setRoutingBusy(true);
    const orderedStops = orderedStopIds
      .map((id) => (extraStop && extraStop.id === id ? extraStop : stopsMap.get(id)))
      .filter((s): s is BusStop => Boolean(s));

    const calc = await calculateRoadRoute(orderedStops);
    const firstName = orderedStops[0]?.name;
    const lastName = orderedStops[orderedStops.length - 1]?.name;

    updateLine(line.id, (l) => ({
      ...l,
      directions: l.directions.map((d) => {
        if (d.id !== dirId) return d;
        const stops = orderedStops.map((s, idx) => ({
          stopId: s.id,
          segmentDistanceKm: calc.segmentDistancesKm[idx] ?? 0,
          segmentMinutes: calc.segmentMinutes[idx] ?? 0,
          dwellSeconds: idx === 0 || idx === orderedStops.length - 1 ? 60 : 25,
        }));
        const totalMinutes = stops.reduce((acc, s) => acc + s.segmentMinutes, 0);
        const isAutoName =
          !d.name.trim() ||
          d.name.startsWith('Nowy kierunek') ||
          d.name.startsWith('Wariant ') ||
          d.name.includes(' → ');
        const isAutoHeadsign =
          !d.headsign.trim() ||
          d.headsign === 'Brak przystanków' ||
          d.headsign === 'Kliknij przystanki na mapie';
        return {
          ...d,
          name: isAutoName && firstName && lastName ? `${firstName} → ${lastName}` : d.name,
          headsign: isAutoHeadsign && lastName ? lastName : d.headsign,
          stops,
          geometry: calc.geometry,
          totalDistanceKm: calc.totalDistanceKm,
          totalMinutes: Math.max(0, totalMinutes),
          routedViaOsrm: calc.routedViaOsrm,
        };
      }),
    }));
    setRoutingBusy(false);
  };

  const handleConfirmCustomStop = async (data: CustomStopInput) => {
    const newStop = onAddCustomStop(data);
    setPendingStopCoords(null);
    setAddStopMode(false);
    if (selectedLine && selectedDir && subTab === 'directions') {
      const nextIds = [...selectedDir.stops.map((s) => s.stopId), newStop.id];
      await recalculateDirectionRoute(selectedLine, selectedDir.id, nextIds, newStop);
    }
  };

  const handleToggleStopInDirection = async (stop: BusStop) => {
    if (!selectedLine || !selectedDir || subTab !== 'directions') return;
    const currentIds = selectedDir.stops.map((s) => s.stopId);
    const isAlreadyLast = currentIds[currentIds.length - 1] === stop.id;
    const closedStreet = closedStreetStopMap.get(stop.id);
    if (closedStreet && !isAlreadyLast) {
      setBlockedStopNotice(
        `Nie można dodać przystanku „${stop.name}” — ulica (${closedStreet}) jest obecnie zamknięta.`
      );
      if (blockedNoticeTimerRef.current) {
        window.clearTimeout(blockedNoticeTimerRef.current);
      }
      blockedNoticeTimerRef.current = window.setTimeout(() => setBlockedStopNotice(null), 4500);
      return;
    }
    setBlockedStopNotice(null);
    const nextIds = isAlreadyLast
      ? currentIds.slice(0, -1)
      : [...currentIds, stop.id];
    await recalculateDirectionRoute(selectedLine, selectedDir.id, nextIds);
  };

  const handleMoveStop = async (idx: number, delta: number) => {
    if (!selectedLine || !selectedDir) return;
    const ids = selectedDir.stops.map((s) => s.stopId);
    const target = idx + delta;
    if (target < 0 || target >= ids.length) return;
    const copy = [...ids];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    await recalculateDirectionRoute(selectedLine, selectedDir.id, copy);
  };

  const handleRemoveStop = async (idx: number) => {
    if (!selectedLine || !selectedDir) return;
    const copy = selectedDir.stops.map((s) => s.stopId).filter((_, i) => i !== idx);
    await recalculateDirectionRoute(selectedLine, selectedDir.id, copy);
  };

  const handleUpdateSegmentMinutes = (stopIdx: number, minutes: number) => {
    if (!selectedLine || !selectedDir) return;
    const val = Math.max(1, Math.min(45, minutes || 1));
    updateLine(selectedLine.id, (l) => ({
      ...l,
      directions: l.directions.map((d) => {
        if (d.id !== selectedDir.id) return d;
        const stops = d.stops.map((s, idx) =>
          idx === stopIdx ? { ...s, segmentMinutes: val } : s
        );
        const totalMinutes = stops.reduce((acc, s) => acc + s.segmentMinutes, 0);
        return { ...d, stops, totalMinutes };
      }),
    }));
  };

  const handleCreateReverseDirection = async () => {
    if (!selectedLine || !selectedDir || selectedDir.stops.length < 2) return;
    setRoutingBusy(true);
    const reversedIds = [...selectedDir.stops].reverse().map((s) => s.stopId);
    const reversedStops = reversedIds
      .map((id) => stopsMap.get(id))
      .filter((s): s is BusStop => Boolean(s));
    const calc = await calculateRoadRoute(reversedStops);
    const nextCode = selectedDir.code === 'A' ? 'B' : `${selectedDir.code}R`;
    const newDirId = `dir-${Date.now()}-${nextCode}`;
    const stops = reversedStops.map((s, idx) => ({
      stopId: s.id,
      segmentDistanceKm: calc.segmentDistancesKm[idx] ?? 0,
      segmentMinutes: calc.segmentMinutes[idx] ?? 0,
      dwellSeconds: idx === 0 || idx === reversedStops.length - 1 ? 60 : 25,
    }));
    const newDir: RouteDirection = {
      id: newDirId,
      code: nextCode,
      name: `${reversedStops[0].name} → ${reversedStops[reversedStops.length - 1].name}`,
      headsign: reversedStops[reversedStops.length - 1].name,
      stops,
      geometry: calc.geometry,
      totalDistanceKm: calc.totalDistanceKm,
      totalMinutes: Math.max(1, stops.reduce((acc, s) => acc + s.segmentMinutes, 0)),
      routedViaOsrm: calc.routedViaOsrm,
    };
    updateLine(selectedLine.id, (l) => ({
      ...l,
      directions: [...l.directions, newDir],
    }));
    setSelectedDirId(newDirId);
    setRoutingBusy(false);
  };

  const handleAddDirection = () => {
    if (!selectedLine) return;
    const codes = ['A', 'B', 'C', 'D', 'A1', 'B1'];
    const used = new Set(selectedLine.directions.map((d) => d.code));
    const code = codes.find((c) => !used.has(c)) ?? `W${selectedLine.directions.length + 1}`;
    const newDir: RouteDirection = {
      id: `dir-${Date.now()}`,
      code,
      name: `Wariant ${code}`,
      headsign: 'Kliknij przystanki na mapie',
      stops: [],
      geometry: [],
      totalDistanceKm: 0,
      totalMinutes: 0,
      routedViaOsrm: false,
    };
    updateLine(selectedLine.id, (l) => ({ ...l, directions: [...l.directions, newDir] }));
    setSelectedDirId(newDir.id);
  };

  const handleDeleteDirection = (dirId: string) => {
    if (!selectedLine || selectedLine.directions.length <= 1) return;
    const remaining = selectedLine.directions.filter((d) => d.id !== dirId);
    updateLine(selectedLine.id, (l) => ({
      ...l,
      directions: remaining,
      brigades: l.brigades.map((b) => ({
        ...b,
        trips: b.trips.filter((t) => t.directionId !== dirId),
      })),
    }));
    setSelectedDirId(remaining[0].id);
  };

  const handleAddBrigade = () => {
    if (!selectedLine) return;
    const num = String(selectedLine.brigades.length + 1).padStart(2, '0');
    const brig: Brigade = {
      id: `brig-${Date.now()}`,
      code: `${selectedLine.number}-${num}`,
      busId: null,
      driverId: null,
      trips: [],
    };
    updateLine(selectedLine.id, (l) => ({ ...l, brigades: [...l.brigades, brig] }));
    setSelectedBrigadeId(brig.id);
  };

  const handleDeleteBrigade = (brigId: string) => {
    if (!selectedLine) return;
    const next = selectedLine.brigades.filter((b) => b.id !== brigId);
    updateLine(selectedLine.id, (l) => ({ ...l, brigades: next }));
    setSelectedBrigadeId(next[0]?.id ?? '');
  };

  const handleUpdateBrigade = (brigId: string, patch: Partial<Brigade>) => {
    if (!selectedLine) return;
    updateLine(selectedLine.id, (l) => ({
      ...l,
      brigades: l.brigades.map((b) => (b.id === brigId ? { ...b, ...patch } : b)),
    }));
  };

  const handleAddSingleTrip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLine || !selectedBrigade) return;
    const dirId = newTripDirId || selectedLine.directions[0]?.id;
    const dir = selectedLine.directions.find((d) => d.id === dirId);
    if (!dir) return;
    const depMin = Number(newTripHour) * 60 + Number(newTripMin);
    const dur = Math.max(5, dir.totalMinutes);
    const newTrip = {
      id: `trip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      directionId: dir.id,
      departureMin: depMin,
      arrivalMin: depMin + dur,
    };
    const nextTrips = [...selectedBrigade.trips, newTrip].sort(
      (a, b) => a.departureMin - b.departureMin
    );
    handleUpdateBrigade(selectedBrigade.id, { trips: nextTrips });
  };

  const handleGenerateHeadwayAllBrigades = () => {
    if (
      !selectedLine ||
      selectedLine.directions.length === 0 ||
      selectedLine.brigades.length === 0
    )
      return;
    const [sh, sm] = genStart.split(':').map(Number);
    const [eh, em] = genEnd.split(':').map(Number);
    const startMin = (sh || 6) * 60 + (sm || 0);
    const endMin = (eh || 22) * 60 + (em || 0);
    const dirA = selectedLine.directions[0];
    const dirB = selectedLine.directions[1] ?? null;
    const count = selectedLine.brigades.length;

    updateLine(selectedLine.id, (l) => ({
      ...l,
      brigades: l.brigades.map((b, idx) => ({
        ...b,
        trips: generateTripsWithHeadway(
          dirA.id,
          Math.max(5, dirA.totalMinutes),
          dirB?.id ?? null,
          Math.max(5, dirB?.totalMinutes ?? 0),
          startMin,
          endMin,
          Math.max(2, genLayover),
          idx,
          count,
          Math.max(5, genHeadway)
        ),
      })),
    }));
  };

  const assignedBuses = new Map<string, string>();
  const assignedDrivers = new Map<string, string>();
  for (const l of state.lines) {
    for (const b of l.brigades) {
      if (b.busId) assignedBuses.set(b.busId, b.code);
      if (b.driverId) assignedDrivers.set(b.driverId, b.code);
    }
  }

  const cityCenter: [number, number] = state.city
    ? [state.city.lat, state.city.lon]
    : [50.2649, 19.0238];

  const previewTrip = selectedBrigade?.trips.find((t) => t.id === previewTripId) ?? null;
  const previewDir = previewTrip
    ? selectedLine?.directions.find((d) => d.id === previewTrip.directionId) ?? null
    : null;

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 h-full overflow-hidden bg-[#050608] text-slate-100 anim-enter">
      {/* Left: Lines selector */}
      <aside className="w-full lg:w-64 xl:w-72 bg-[#0A0C10] border-b lg:border-b-0 lg:border-r border-[#1E2533] flex flex-col shrink-0 max-h-[240px] lg:max-h-none">
        <div className="p-4 border-b border-[#1E2533] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Linie GZM</h2>
            <div className="text-[11px] text-slate-400">Edytor tras i brygad</div>
          </div>
          <button
            type="button"
            onClick={() => setShowNewLine((v) => !v)}
            className="px-2.5 py-1.5 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24] transition-colors flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Nowa
          </button>
        </div>

        {showNewLine && (
          <form
            onSubmit={handleCreateLine}
            className="p-3 bg-[#12161F] border-b border-[#1E2533] space-y-2.5 anim-enter"
          >
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={5}
                value={newLineNum}
                onChange={(e) => setNewLineNum(e.target.value)}
                placeholder="Nr (np. M1)"
                className="w-24 px-2.5 py-1.5 text-xs font-mono border border-[#2E3A50] rounded-md bg-[#0A0C10] text-white focus:outline-none focus:border-[#F5B700]"
                required
              />
              <input
                type="text"
                value={newLineName}
                onChange={(e) => setNewLineName(e.target.value)}
                placeholder="Nazwa linii"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-[#2E3A50] rounded-md bg-[#0A0C10] text-white focus:outline-none focus:border-[#F5B700]"
              />
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'regular', label: 'Zwykła' },
                  { id: 'replacement', label: 'Zastępcza Z' },
                  { id: 'special', label: 'Specjalna S' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setNewLineType(t.id);
                    if (t.id === 'replacement') {
                      setNewLineColor('#EF4444');
                      if (!newLineNum.trim()) setNewLineNum('Z1');
                    } else if (t.id === 'special') {
                      setNewLineColor('#38BDF8');
                      if (!newLineNum.trim()) setNewLineNum('S1');
                    }
                  }}
                  className={`py-1 text-[10px] font-bold rounded border transition-colors ${
                    newLineType === t.id
                      ? 'bg-[#F5B700] text-[#050608] border-[#F5B700]'
                      : 'bg-[#0A0C10] text-slate-300 border-[#273041] hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {LINE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewLineColor(c)}
                  className={`w-5 h-5 rounded-full transition-transform ${
                    newLineColor === c ? 'ring-2 ring-offset-1 ring-offset-[#12161F] ring-white scale-110' : ''
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Kolor ${c}`}
                />
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewLine(false)}
                className="px-2.5 py-1 text-xs text-slate-400 hover:text-white rounded-md"
              >
                Anuluj
              </button>
              <button
                type="submit"
                className="px-3 py-1 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-md"
              >
                Utwórz linię
              </button>
            </div>
          </form>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-[#1E2533]">
          {state.lines.map((line) => {
            const active = selectedLine?.id === line.id;
            return (
              <div
                key={line.id}
                onClick={() => handleSelectLine(line)}
                className={`p-3 cursor-pointer transition-colors flex items-center justify-between gap-2 ${
                  active ? 'bg-[#F5B700]/10' : 'hover:bg-[#12161F]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="px-2 py-0.5 rounded text-xs font-mono font-extrabold shrink-0"
                    style={{
                      backgroundColor: line.color,
                      color: line.color.toUpperCase() === '#F5B700' ? '#050608' : '#FFFFFF',
                    }}
                  >
                    {line.number}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                      <span className="truncate">{line.name}</span>
                      {line.lineType === 'replacement' && (
                        <span className="px-1 rounded bg-red-600/25 border border-red-600/50 text-red-300 text-[9px] font-bold shrink-0">
                          Z
                        </span>
                      )}
                      {line.lineType === 'special' && (
                        <span className="px-1 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[9px] font-bold shrink-0">
                          S
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      {line.directions.length} kier. · {line.brigades.length} bryg.
                    </div>
                  </div>
                </div>
                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() =>
                      updateLine(line.id, (l) => ({ ...l, active: !l.active }))
                    }
                    className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${
                      line.active
                        ? 'bg-emerald-950/60 text-emerald-400 border-emerald-700/60'
                        : 'bg-[#12161F] text-slate-500 border-[#273041]'
                    }`}
                  >
                    {line.active ? 'Wł.' : 'Wył.'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteLine(line.id)}
                    className="p-1 text-slate-500 hover:text-red-400 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Main Editor */}
      {!selectedLine ? (
        <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-400">
          Wybierz lub utwórz linię po lewej stronie.
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          <div className="px-5 py-3 bg-[#0A0C10] border-b border-[#1E2533] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="px-2.5 py-1 rounded-md text-sm font-mono font-extrabold"
                style={{
                  backgroundColor: selectedLine.color,
                  color: selectedLine.color.toUpperCase() === '#F5B700' ? '#050608' : '#FFFFFF',
                }}
              >
                {selectedLine.number}
              </span>
              <input
                type="text"
                value={selectedLine.name}
                onChange={(e) =>
                  updateLine(selectedLine.id, (l) => ({ ...l, name: e.target.value }))
                }
                className="text-base font-bold text-white bg-transparent border-b border-transparent hover:border-[#334155] focus:border-[#F5B700] focus:outline-none px-1"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#12161F] border border-[#1E2533] rounded-lg">
              <button
                type="button"
                onClick={() => setSubTab('directions')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  subTab === 'directions'
                    ? 'bg-[#F5B700] text-[#050608]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Route className="w-3.5 h-3.5" />
                Kierunki i trasy
              </button>
              <button
                type="button"
                onClick={() => setSubTab('brigades')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  subTab === 'brigades'
                    ? 'bg-[#F5B700] text-[#050608]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" />
                Brygady i rozkłady
              </button>
            </div>
          </div>

          {subTab === 'directions' ? (
            <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 min-h-0 overflow-hidden">
              <div className="xl:col-span-5 bg-[#0A0C10] border-b xl:border-b-0 xl:border-r border-[#1E2533] flex flex-col min-h-0 overflow-hidden">
                <div className="p-3 border-b border-[#1E2533] flex flex-wrap items-center gap-1.5">
                  {selectedLine.directions.map((dir) => {
                    const active = selectedDir?.id === dir.id;
                    return (
                      <button
                        key={dir.id}
                        type="button"
                        onClick={() => setSelectedDirId(dir.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#F5B700] text-[#050608] border-[#F5B700]'
                            : 'bg-[#12161F] text-slate-300 border-[#273041] hover:text-white'
                        }`}
                      >
                        Kierunek {dir.code} ({dir.stops.length})
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={handleAddDirection}
                    className="px-2.5 py-1.5 text-xs font-medium text-[#F5B700] hover:bg-[#F5B700]/10 rounded-lg transition-colors whitespace-nowrap"
                  >
                    + Wariant
                  </button>
                </div>

                {selectedDir && (
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-300">
                          Nazwa kierunku
                        </label>
                        {selectedLine.directions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteDirection(selectedDir.id)}
                            className="text-xs text-red-400 hover:underline"
                          >
                            Usuń kierunek
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={selectedDir.name}
                        onChange={(e) =>
                          updateLine(selectedLine.id, (l) => ({
                            ...l,
                            directions: l.directions.map((d) =>
                              d.id === selectedDir.id ? { ...d, name: e.target.value } : d
                            ),
                          }))
                        }
                        placeholder="np. Do centrum / Przez Osiedle"
                        className="w-full px-3 py-1.5 text-sm bg-[#12161F] border border-[#273041] text-white rounded-lg focus:outline-none focus:border-[#F5B700]"
                      />
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-300">
                          Kierunek na wyświetlaczu autobusu
                        </span>
                        <input
                          type="text"
                          value={selectedDir.headsign}
                          onChange={(e) =>
                            updateLine(selectedLine.id, (l) => ({
                              ...l,
                              directions: l.directions.map((d) =>
                                d.id === selectedDir.id ? { ...d, headsign: e.target.value } : d
                              ),
                            }))
                          }
                          className="w-full px-3 py-1.5 text-sm bg-[#12161F] border border-[#273041] text-white rounded-lg focus:outline-none focus:border-[#F5B700]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-[#12161F] border border-[#1E2533] text-center">
                      <div>
                        <div className="text-[11px] text-slate-400">Dystans</div>
                        <div className="text-sm font-mono font-bold tabular-nums text-white">
                          {selectedDir.totalDistanceKm.toFixed(1)} km
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Czas</div>
                        <div className="text-sm font-mono font-bold tabular-nums text-white">
                          {selectedDir.totalMinutes} min
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Geometria</div>
                        <div className="text-xs font-semibold text-[#F5B700] mt-0.5">
                          {selectedDir.routedViaOsrm ? 'OSRM Live' : 'Szacowana'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={routingBusy || selectedDir.stops.length < 2}
                        onClick={() =>
                          recalculateDirectionRoute(
                            selectedLine,
                            selectedDir.id,
                            selectedDir.stops.map((s) => s.stopId)
                          )
                        }
                        className="px-3 py-1.5 text-xs font-semibold bg-[#12161F] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {routingBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        Przelicz po drogach
                      </button>
                      <button
                        type="button"
                        disabled={routingBusy || selectedDir.stops.length < 2}
                        onClick={handleCreateReverseDirection}
                        className="px-3 py-1.5 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        Utwórz powrót
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-slate-300 flex items-center gap-2">
                          <span>Przystanki GTFS (klikaj na mapie)</span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {selectedDir.stops.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAddStopMode((v) => !v);
                            setPendingStopCoords(null);
                          }}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors flex items-center gap-1 whitespace-nowrap ${
                            addStopMode
                              ? 'bg-[#10B981] text-[#050608] border-[#10B981]'
                              : 'bg-[#12161F] text-[#10B981] border-[#10B981]/50 hover:bg-[#10B981]/10'
                          }`}
                        >
                          <MapPin className="w-3 h-3" />
                          {addStopMode ? 'Kliknij na mapie...' : 'Utwórz niestandardowy przystanek'}
                        </button>
                      </div>

                      {selectedDir.stops.length === 0 ? (
                        <div className="p-4 rounded-lg border border-dashed border-[#2E3A50] text-xs text-slate-400 text-center">
                          Kliknij przystanki GZM na mapie po prawej stronie.
                        </div>
                      ) : (
                        <div className="border border-[#1E2533] rounded-lg divide-y divide-[#1E2533]">
                          {selectedDir.stops.map((entry, idx) => {
                            const stop = stopsMap.get(entry.stopId);
                            return (
                              <div
                                key={`${entry.stopId}-${idx}`}
                                className="px-2.5 py-2 flex items-center gap-2 text-xs hover:bg-[#12161F]"
                              >
                                <span className="w-5 h-5 rounded-full bg-[#F5B700] text-[#050608] font-mono text-[10px] font-extrabold flex items-center justify-center shrink-0">
                                  {idx + 1}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="font-medium text-white truncate">
                                    {stop?.name ?? entry.stopId}
                                  </div>
                                  <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                                    {idx === 0
                                      ? 'Przystanek początkowy'
                                      : `+${entry.segmentDistanceKm.toFixed(2)} km`}
                                  </div>
                                </div>

                                {idx > 0 && (
                                  <label className="flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
                                    <input
                                      type="number"
                                      min={1}
                                      max={45}
                                      value={entry.segmentMinutes}
                                      onChange={(e) =>
                                        handleUpdateSegmentMinutes(idx, Number(e.target.value))
                                      }
                                      className="w-12 px-1.5 py-0.5 bg-[#0A0C10] border border-[#2E3A50] text-white rounded font-mono text-xs text-right tabular-nums"
                                    />
                                    min
                                  </label>
                                )}

                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMoveStop(idx, -1)}
                                    className="p-1 text-slate-500 hover:text-white disabled:opacity-30"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === selectedDir.stops.length - 1}
                                    onClick={() => handleMoveStop(idx, 1)}
                                    className="p-1 text-slate-500 hover:text-white disabled:opacity-30"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveStop(idx)}
                                    className="p-1 text-slate-500 hover:text-red-400"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="xl:col-span-7 relative min-h-[380px]">
                <TransitMap
                  center={cityCenter}
                  zoom={state.city?.zoom ?? 12}
                  stops={state.stops}
                  lines={state.lines}
                  activeBuses={activeBuses}
                  incidents={state.incidents}
                  settings={state.settings}
                  simStateRef={simStateRef}
                  simPaused={simPaused}
                  simSpeed={simSpeed}
                  highlightedLineId={selectedLine.id}
                  highlightedDirectionId={selectedDir?.id ?? null}
                  editableStopIds={selectedDir?.stops.map((s) => s.stopId) ?? []}
                  detourClosedStopIds={closedStreetStopIds}
                  addStopMode={addStopMode}
                  onStopClick={handleToggleStopInDirection}
                  onMapClick={(lat, lon) => {
                    if (addStopMode) {
                      setPendingStopCoords({ lat, lon });
                    }
                  }}
                />
                <div className="absolute top-3 left-14 z-[400] flex flex-col items-start gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="bg-[#0A0C10]/90 border border-[#273041] rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 shadow-lg">
                      {addStopMode ? (
                        <span className="text-[#10B981] font-semibold">
                          Kliknij miejsce na mapie, aby postawić niestandardowy przystanek
                        </span>
                      ) : (
                        <>
                          Edycja kierunku{' '}
                          <span className="font-mono font-bold text-[#F5B700]">
                            {selectedDir?.code}
                          </span>
                          : klikaj przystanki GTFS na mapie
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAddStopMode((v) => !v);
                        setPendingStopCoords(null);
                      }}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg border shadow-lg transition-all flex items-center gap-1.5 whitespace-nowrap ${
                        addStopMode
                          ? 'bg-[#10B981] text-[#050608] border-[#10B981]'
                          : 'bg-[#0D1016]/95 text-white border-[#273041] hover:border-[#10B981]'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      {addStopMode ? 'Anuluj stawianie' : 'Utwórz niestandardowy przystanek'}
                    </button>
                  </div>
                  {blockedStopNotice && (
                    <div className="bg-red-950/95 border border-red-600/80 text-red-100 rounded-lg px-3 py-1.5 text-xs font-medium shadow-lg flex items-center gap-2 max-w-md">
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                      <span>{blockedStopNotice}</span>
                    </div>
                  )}
                </div>

                {pendingStopCoords && (
                  <CustomStopModal
                    coords={pendingStopCoords}
                    defaultName={`Przystanek ${selectedLine.number} #${selectedDir ? selectedDir.stops.length + 1 : 1}`}
                    defaultCity={state.city?.name.split('—')[0].trim() || 'Katowice'}
                    contextHint={`Po utworzeniu przystanek zostanie automatycznie dodany do kierunku ${selectedDir?.code ?? ''} linii ${selectedLine.number}.`}
                    onCancel={() => {
                      setPendingStopCoords(null);
                      setAddStopMode(false);
                    }}
                    onConfirm={handleConfirmCustomStop}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Headway Generator */}
              <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-4 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-bold text-white mb-2 flex items-center gap-1.5">
                    <Wand2 className="w-3.5 h-3.5 text-[#F5B700]" />
                    Generator taktów dla wszystkich brygad
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    <label className="flex items-center gap-1.5">
                      Od
                      <input
                        type="time"
                        value={genStart}
                        onChange={(e) => setGenStart(e.target.value)}
                        className="px-2 py-1 bg-[#12161F] border border-[#273041] rounded font-mono text-xs text-white"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      Do
                      <input
                        type="time"
                        value={genEnd}
                        onChange={(e) => setGenEnd(e.target.value)}
                        className="px-2 py-1 bg-[#12161F] border border-[#273041] rounded font-mono text-xs text-white"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      Takt
                      <input
                        type="number"
                        min={5}
                        max={120}
                        value={genHeadway}
                        onChange={(e) => setGenHeadway(Number(e.target.value))}
                        className="w-16 px-2 py-1 bg-[#12161F] border border-[#273041] rounded font-mono text-xs text-white tabular-nums"
                      />
                      min
                    </label>
                    <label className="flex items-center gap-1.5">
                      Postój
                      <input
                        type="number"
                        min={2}
                        max={45}
                        value={genLayover}
                        onChange={(e) => setGenLayover(Number(e.target.value))}
                        className="w-14 px-2 py-1 bg-[#12161F] border border-[#273041] rounded font-mono text-xs text-white tabular-nums"
                      />
                      min
                    </label>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateHeadwayAllBrigades}
                  className="px-4 py-2 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24] whitespace-nowrap"
                >
                  Wygeneruj kursy A↔B
                </button>
              </div>

              {/* Gantt Timeline */}
              <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Wykres obiegu brygad (05:00 – 23:00)
                    </h3>
                    <div className="text-xs text-slate-400">
                      Wybierz brygadę, aby edytować obsadę i poszczególne kursy.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddBrigade}
                    className="px-3 py-1.5 text-xs font-bold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700] flex items-center gap-1 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Dodaj brygadę
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <div className="min-w-[760px] space-y-2">
                    <div className="flex items-center text-[10px] font-mono tabular-nums text-slate-500 pl-24">
                      {[5, 7, 9, 11, 13, 15, 17, 19, 21, 23].map((h) => (
                        <div key={h} className="flex-1 text-left">
                          {String(h).padStart(2, '0')}:00
                        </div>
                      ))}
                    </div>
                    {selectedLine.brigades.map((brig) => {
                      const conflicts = findTripConflicts(brig);
                      const isSel = selectedBrigade?.id === brig.id;
                      const rangeStart = 5 * 60;
                      const rangeLen = 18 * 60;
                      return (
                        <div
                          key={brig.id}
                          onClick={() => setSelectedBrigadeId(brig.id)}
                          className={`flex items-center gap-2 py-1.5 px-2 rounded-lg cursor-pointer transition-colors ${
                            isSel
                              ? 'bg-[#F5B700]/10 ring-1 ring-[#F5B700]/40'
                              : 'hover:bg-[#12161F]'
                          }`}
                        >
                          <div className="w-20 shrink-0">
                            <div className="text-xs font-mono font-bold text-white">
                              {brig.code}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {brig.trips.length} kurs.
                            </div>
                          </div>
                          <div className="flex-1 h-7 bg-[#151A26] rounded relative overflow-hidden">
                            {brig.trips.map((trip) => {
                              const dir = selectedLine.directions.find(
                                (d) => d.id === trip.directionId
                              );
                              const leftPct = Math.max(
                                0,
                                ((trip.departureMin - rangeStart) / rangeLen) * 100
                              );
                              const widthPct = Math.max(
                                0.8,
                                ((trip.arrivalMin - trip.departureMin) / rangeLen) * 100
                              );
                              const hasConflict = conflicts.has(trip.id);
                              const isDirB = dir?.code === 'B';
                              const bgColor = isDirB ? '#0D9488' : selectedLine.color;
                              const fgColor =
                                bgColor.toUpperCase() === '#F5B700' ? '#050608' : '#FFFFFF';
                              return (
                                <div
                                  key={trip.id}
                                  title={`${formatClock(trip.departureMin)}–${formatClock(trip.arrivalMin)} · Kier. ${dir?.code ?? '?'}`}
                                  style={{
                                    left: `${leftPct}%`,
                                    width: `${widthPct}%`,
                                    backgroundColor: bgColor,
                                    color: fgColor,
                                  }}
                                  className={`absolute top-1 bottom-1 rounded-sm text-[9px] font-mono font-extrabold flex items-center justify-center overflow-hidden ${
                                    hasConflict ? 'ring-2 ring-red-500' : 'opacity-95'
                                  }`}
                                >
                                  {widthPct > 2.2 ? dir?.code : ''}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {selectedBrigade && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  <div className="xl:col-span-4 bg-[#0D1016] border border-[#1E2533] rounded-xl p-4 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-white">
                          Brygada {selectedBrigade.code}
                        </h3>
                        <div className="text-xs text-slate-400">Obsada pojazdu i kierowcy</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteBrigade(selectedBrigade.id)}
                        className="text-xs text-red-400 hover:underline"
                      >
                        Usuń
                      </button>
                    </div>

                    <div className="space-y-3 text-xs">
                      <label className="block space-y-1">
                        <span className="font-semibold text-slate-300">Autobus</span>
                        <select
                          value={selectedBrigade.busId ?? ''}
                          onChange={(e) =>
                            handleUpdateBrigade(selectedBrigade.id, {
                              busId: e.target.value || null,
                            })
                          }
                          className="w-full px-3 py-2 bg-[#12161F] border border-[#273041] text-white rounded-lg"
                        >
                          <option value="">— Brak pojazdu —</option>
                          {state.buses.map((bus) => {
                            const model = BUS_CATALOG.find((m) => m.id === bus.modelId);
                            const usedBy = assignedBuses.get(bus.id);
                            const conflict = usedBy && usedBy !== selectedBrigade.code;
                            return (
                              <option key={bus.id} value={bus.id}>
                                {bus.fleetNumber} · {model?.model} ({model?.capacity} pas.)
                                {conflict ? ` [zajęty: ${usedBy}]` : ''}
                              </option>
                            );
                          })}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="font-semibold text-slate-300">Kierowca</span>
                        <select
                          value={selectedBrigade.driverId ?? ''}
                          onChange={(e) =>
                            handleUpdateBrigade(selectedBrigade.id, {
                              driverId: e.target.value || null,
                            })
                          }
                          className="w-full px-3 py-2 bg-[#12161F] border border-[#273041] text-white rounded-lg"
                        >
                          <option value="">— Brak kierowcy —</option>
                          {state.drivers.map((drv) => {
                            const usedBy = assignedDrivers.get(drv.id);
                            const conflict = usedBy && usedBy !== selectedBrigade.code;
                            return (
                              <option key={drv.id} value={drv.id}>
                                {drv.firstName} {drv.lastName}
                                {drv.hasArticulatedLicense ? ' [18m]' : ''}
                                {conflict ? ` [zajęty: ${usedBy}]` : ''}
                              </option>
                            );
                          })}
                        </select>
                      </label>

                      {(() => {
                        const bus = state.buses.find((b) => b.id === selectedBrigade.busId);
                        const model = bus ? BUS_CATALOG.find((m) => m.id === bus.modelId) : null;
                        const driver = state.drivers.find(
                          (d) => d.id === selectedBrigade.driverId
                        );
                        if (
                          model?.requiresArticulatedLicense &&
                          driver &&
                          !driver.hasArticulatedLicense
                        ) {
                          return (
                            <div className="p-2.5 rounded-lg bg-amber-950/50 border border-amber-700/60 text-amber-300 flex items-start gap-2">
                              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                              <span>Kierowca nie ma uprawnień na przegubowiec (18m).</span>
                            </div>
                          );
                        }
                        return null;
                      })()}

                      <form
                        onSubmit={handleAddSingleTrip}
                        className="pt-3 border-t border-[#1E2533] space-y-2"
                      >
                        <div className="font-semibold text-slate-300">Dodaj pojedynczy kurs</div>
                        <div className="flex gap-2">
                          <select
                            value={newTripDirId || selectedLine.directions[0]?.id || ''}
                            onChange={(e) => setNewTripDirId(e.target.value)}
                            className="flex-1 px-2 py-1.5 bg-[#12161F] border border-[#273041] text-white rounded-md text-xs"
                          >
                            {selectedLine.directions.map((d) => (
                              <option key={d.id} value={d.id}>
                                Kier. {d.code} ({d.totalMinutes} min)
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={0}
                            max={23}
                            value={newTripHour}
                            onChange={(e) => setNewTripHour(e.target.value)}
                            className="w-12 px-1.5 py-1.5 bg-[#12161F] border border-[#273041] text-white rounded-md font-mono text-xs text-center"
                          />
                          <span className="self-center font-mono">:</span>
                          <input
                            type="number"
                            min={0}
                            max={59}
                            value={newTripMin}
                            onChange={(e) => setNewTripMin(e.target.value)}
                            className="w-12 px-1.5 py-1.5 bg-[#12161F] border border-[#273041] text-white rounded-md font-mono text-xs text-center"
                          />
                        </div>
                        <button
                          type="submit"
                          className="w-full py-1.5 text-xs font-bold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700]"
                        >
                          Dodaj kurs
                        </button>
                      </form>
                    </div>
                  </div>

                  <div className="xl:col-span-8 bg-[#0D1016] border border-[#1E2533] rounded-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#1E2533] flex items-center justify-between">
                      <div className="text-sm font-bold text-white">
                        Rozkład kursów brygady {selectedBrigade.code}
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-400">
                        {selectedBrigade.trips.length} kursów
                      </span>
                    </div>
                    {selectedBrigade.trips.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        Brak kursów. Użyj generatora taktów lub dodaj pojedynczy kurs.
                      </div>
                    ) : (
                      <div className="overflow-x-auto max-h-96">
                        <table className="w-full text-xs">
                          <thead className="bg-[#12161F] text-slate-400 border-b border-[#1E2533] sticky top-0">
                            <tr>
                              <th className="text-left px-4 py-2 font-semibold">Kierunek</th>
                              <th className="text-left px-4 py-2 font-semibold">Relacja</th>
                              <th className="text-right px-4 py-2 font-semibold">Odjazd</th>
                              <th className="text-right px-4 py-2 font-semibold">Przyjazd</th>
                              <th className="text-right px-4 py-2 font-semibold">Akcje</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#1E2533]">
                            {(() => {
                              const conflicts = findTripConflicts(selectedBrigade);
                              return selectedBrigade.trips
                                .slice()
                                .sort((a, b) => a.departureMin - b.departureMin)
                                .map((trip) => {
                                  const dir = selectedLine.directions.find(
                                    (d) => d.id === trip.directionId
                                  );
                                  const isConflict = conflicts.has(trip.id);
                                  return (
                                    <tr
                                      key={trip.id}
                                      className={`hover:bg-[#12161F] ${
                                        isConflict ? 'bg-red-950/40' : ''
                                      }`}
                                    >
                                      <td className="px-4 py-2 font-mono font-bold text-[#F5B700]">
                                        {dir?.code ?? '?'}
                                        {isConflict && (
                                          <span className="ml-1.5 text-[10px] font-sans text-red-400">
                                            kolizja
                                          </span>
                                        )}
                                      </td>
                                      <td className="px-4 py-2 text-slate-300 truncate max-w-[240px]">
                                        {dir?.name ?? 'Usunięty kierunek'}
                                      </td>
                                      <td className="px-4 py-2 text-right font-mono tabular-nums font-bold text-white">
                                        {formatClock(trip.departureMin)}
                                      </td>
                                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-400">
                                        {formatClock(trip.arrivalMin)}
                                      </td>
                                      <td className="px-4 py-2 text-right whitespace-nowrap">
                                        <button
                                          type="button"
                                          onClick={() => setPreviewTripId(trip.id)}
                                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#F5B700] hover:bg-[#F5B700]/10 rounded mr-1"
                                        >
                                          <Eye className="w-3 h-3" />
                                          Rozkład
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleUpdateBrigade(selectedBrigade.id, {
                                              trips: selectedBrigade.trips.filter(
                                                (t) => t.id !== trip.id
                                              ),
                                            })
                                          }
                                          className="p-1 text-slate-500 hover:text-red-400 rounded"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                });
                            })()}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {previewTrip && previewDir && (
        <div className="fixed inset-0 z-[1000] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-[#0D1016] border border-[#273041] rounded-xl shadow-2xl w-full max-w-md overflow-hidden anim-scale-in">
            <div className="px-5 py-4 border-b border-[#1E2533] flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-mono text-[#F5B700] font-bold">
                  Linia {selectedLine?.number} · Kierunek {previewDir.code} · Brygada {selectedBrigade?.code}
                </div>
                <h3 className="text-base font-bold text-white mt-0.5">
                  Karta rozkładu przystankowego
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTripId(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-[#1E2533]">
              {getStopTimetableForTrip(previewTrip, previewDir, stopsMap).map((row, i) => (
                <div
                  key={`${row.stopId}-${i}`}
                  className="px-5 py-2.5 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-slate-500 w-4 text-right tabular-nums">
                      {i + 1}.
                    </span>
                    <span className="font-medium text-white truncate">{row.stopName}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                    <span className="text-slate-500">{row.distanceKm.toFixed(1)} km</span>
                    <span className="font-bold text-[#F5B700]">{row.timeStr}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
