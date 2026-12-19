import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  Plus,
  Users,
  Clock,
  Navigation,
  Megaphone,
  Gauge,
  X,
  Construction,
  ChevronUp,
  ChevronDown,
  Trash2,
  CheckCircle2,
  ArrowRight,
  Route,
  Loader2,
  Search,
  Sparkles,
  MapPin,
  Ticket,
  RefreshCw,
} from 'lucide-react';
import {
  ActiveBusState,
  ActiveIncident,
  BusStop,
  DetourRoute,
  GameState,
  StreetClosureReason,
} from '../types/transit';
import { BUS_CATALOG, STREET_CLOSURE_REASON_LABELS } from '../data/catalog';
import {
  doesGeometryIntersectClosure,
  formatClock,
  getClosureRequirements,
  getTrafficLevel,
} from '../services/simulationEngine';
import { calculateRoadRoute, distanceKm } from '../services/osmService';
import { TransitMap } from './TransitMap';
import { CustomStopInput, CustomStopModal } from './CustomStopModal';
import { SipDepartureBoard } from './SipDepartureBoard';

interface MapWorkspaceProps {
  state: GameState;
  activeBuses: ActiveBusState[];
  simStateRef: React.MutableRefObject<GameState | null>;
  simPaused: boolean;
  simSpeed: number;
  onAddCustomStop: (data: CustomStopInput) => BusStop;
  onTriggerIncident: () => void;
  onTriggerStreetClosure: (reason: StreetClosureReason) => void;
  onTriggerMassEvent: () => void;
  onTriggerReplacementBus: () => void;
  onQuickCreateReplacementLine: (incident: ActiveIncident) => void;
  onSaveDetour: (
    incidentId: string,
    lineId: string,
    directionId: string,
    detour: DetourRoute
  ) => void;
  onResolveIncident: (id: string) => void;
  onOpenAnnouncements: (incidentId: string) => void;
}

export const MapWorkspace: React.FC<MapWorkspaceProps> = ({
  state,
  activeBuses,
  simStateRef,
  simPaused,
  simSpeed,
  onAddCustomStop,
  onTriggerIncident,
  onTriggerStreetClosure,
  onTriggerMassEvent,
  onTriggerReplacementBus,
  onQuickCreateReplacementLine,
  onSaveDetour,
  onResolveIncident,
  onOpenAnnouncements,
}) => {
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);
  const [selectedStop, setSelectedStop] = useState<BusStop | null>(null);
  const [addStopMode, setAddStopMode] = useState(false);
  const [closureMenuOpen, setClosureMenuOpen] = useState(false);
  const [pendingCoords, setPendingCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lon: number;
    zoom?: number;
    seq: number;
  } | null>(null);

  // Interactive per-direction Detour Editor state
  const [detourIncidentId, setDetourIncidentId] = useState<string | null>(null);
  const [detourReqIdx, setDetourReqIdx] = useState(0);
  const [detourStopIds, setDetourStopIds] = useState<string[]>([]);
  const [detourCalcLoading, setDetourCalcLoading] = useState(false);
  const [detourPreview, setDetourPreview] = useState<{
    geometry: [number, number][];
    segmentDistancesKm: number[];
    segmentMinutes: number[];
    totalDistanceKm: number;
    totalMinutes: number;
    routedViaOsrm: boolean;
  } | null>(null);
  const [detourStopSearch, setDetourStopSearch] = useState('');
  const routeReqSeqRef = useRef(0);

  const stopsMap = useMemo(
    () => new Map(state.stops.map((s) => [s.id, s])),
    [state.stops]
  );

  const traffic = getTrafficLevel(state.timeMinutes);
  const activeIncidents = state.incidents.filter((i) => !i.resolved);
  const unannouncedIncidents = activeIncidents.filter((i) => !i.announced);
  const selectedBus = selectedBusId
    ? activeBuses.find((b) => b.brigadeId === selectedBusId) ?? null
    : null;

  const detourIncident = detourIncidentId
    ? activeIncidents.find((i) => i.id === detourIncidentId) ?? null
    : null;

  const detourRequirements = useMemo(
    () => (detourIncident ? getClosureRequirements(detourIncident, state.lines) : []),
    [detourIncident, state.lines]
  );

  const currentReq = detourRequirements[detourReqIdx] ?? detourRequirements[0] ?? null;
  const closedStopSet = useMemo(
    () => new Set(detourIncident?.affectedStopIds ?? []),
    [detourIncident]
  );

  // Close detour editor if incident gets resolved
  useEffect(() => {
    if (detourIncidentId && !detourIncident) {
      setDetourIncidentId(null);
      setDetourStopIds([]);
      setDetourPreview(null);
    }
  }, [detourIncidentId, detourIncident]);

  // Load initial stops whenever switching to a (line, direction) inside detour editor
  useEffect(() => {
    if (!detourIncident || !currentReq) return;
    const saved = detourIncident.detours?.[currentReq.line.id]?.[currentReq.direction.id];
    if (saved) {
      setDetourStopIds(saved.stops.map((s) => s.stopId));
    } else {
      // Pre-fill with original safe stops (skipping closed ones) so player immediately sees what to detour around
      const safeOriginal = currentReq.direction.stops
        .map((s) => s.stopId)
        .filter((id) => !closedStopSet.has(id));
      setDetourStopIds(safeOriginal);
    }
  }, [detourIncident?.id, currentReq?.line.id, currentReq?.direction.id]);

  // Recalculate live detour polyline via OSRM whenever detourStopIds changes
  useEffect(() => {
    if (!detourIncident || !currentReq) {
      setDetourPreview(null);
      return;
    }
    const orderedStops = detourStopIds
      .map((id) => stopsMap.get(id))
      .filter((s): s is BusStop => Boolean(s));

    if (orderedStops.length < 2) {
      setDetourPreview(null);
      return;
    }

    const seq = ++routeReqSeqRef.current;
    setDetourCalcLoading(true);
    calculateRoadRoute(orderedStops).then((res) => {
      if (seq !== routeReqSeqRef.current) return;
      setDetourPreview(res);
      setDetourCalcLoading(false);
    });
  }, [detourStopIds, detourIncident?.id, currentReq?.direction.id]);

  const detourHasClosedStop = useMemo(
    () => detourStopIds.some((id) => closedStopSet.has(id)),
    [detourStopIds, closedStopSet]
  );

  const detourIntersectsClosure = useMemo(() => {
    if (!detourIncident || !detourPreview || detourPreview.geometry.length < 2) return false;
    return doesGeometryIntersectClosure(detourPreview.geometry, detourIncident, 0.85);
  }, [detourIncident, detourPreview]);

  const detourPreviewValid =
    detourStopIds.length >= 2 && !detourHasClosedStop && !detourIntersectsClosure;

  const openDetourEditor = (inc: ActiveIncident, reqIndex?: number) => {
    const reqs = getClosureRequirements(inc, state.lines);
    let targetIdx = reqIndex ?? reqs.findIndex((r) => !r.hasDetour);
    if (targetIdx < 0) targetIdx = 0;
    setDetourIncidentId(inc.id);
    setDetourReqIdx(targetIdx);
    setAddStopMode(false);
    setClosureMenuOpen(false);
    setSelectedBusId(null);
    setSelectedStop(null);
    setDetourStopSearch('');
    setFocusTarget({ lat: inc.lat, lon: inc.lon, zoom: 14, seq: Date.now() });
  };

  const handleDetourStopToggle = (stop: BusStop) => {
    setDetourStopIds((prev) => {
      if (prev.includes(stop.id)) {
        return prev;
      }
      // Smart insert: if the detour already has >= 2 stops, insert between the pair of stops
      // closest to the clicked stop (so clicking a side-street stop inserts it in the middle of the detour!)
      if (prev.length >= 2) {
        let bestInsert = prev.length;
        let bestDelta = Infinity;
        for (let i = 0; i < prev.length - 1; i++) {
          const a = stopsMap.get(prev[i]);
          const b = stopsMap.get(prev[i + 1]);
          if (!a || !b) continue;
          const direct = distanceKm(a.lat, a.lon, b.lat, b.lon);
          const via =
            distanceKm(a.lat, a.lon, stop.lat, stop.lon) +
            distanceKm(stop.lat, stop.lon, b.lat, b.lon);
          const delta = via - direct;
          if (delta < bestDelta) {
            bestDelta = delta;
            bestInsert = i + 1;
          }
        }
        // If clicking near an endpoint makes more sense, append
        if (bestDelta < 2.2) {
          const next = [...prev];
          next.splice(bestInsert, 0, stop.id);
          return next;
        }
      }
      return [...prev, stop.id];
    });
  };

  const handleMoveDetourStop = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= detourStopIds.length) return;
    setDetourStopIds((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleSaveCurrentDetour = async () => {
    if (!detourIncident || !currentReq || detourStopIds.length < 2 || detourHasClosedStop) return;
    const orderedStops = detourStopIds
      .map((id) => stopsMap.get(id))
      .filter((s): s is BusStop => Boolean(s));
    if (orderedStops.length < 2) return;

    const calc =
      detourPreview ?? (await calculateRoadRoute(orderedStops));

    const origStopIds = new Set(currentReq.direction.stops.map((s) => s.stopId));
    const newStopIds = new Set(detourStopIds);
    const skippedStopIds = currentReq.direction.stops
      .map((s) => s.stopId)
      .filter((id) => !newStopIds.has(id));
    const addedStopIds = detourStopIds.filter((id) => !origStopIds.has(id));

    const detour: DetourRoute = {
      stops: orderedStops.map((s, idx) => ({
        stopId: s.id,
        segmentDistanceKm: calc.segmentDistancesKm[idx] ?? 0,
        segmentMinutes: calc.segmentMinutes[idx] ?? 0,
        dwellSeconds: 20,
      })),
      geometry: calc.geometry,
      totalDistanceKm: calc.totalDistanceKm,
      totalMinutes: calc.totalMinutes,
      routedViaOsrm: calc.routedViaOsrm,
      skippedStopIds,
      addedStopIds,
    };

    onSaveDetour(detourIncident.id, currentReq.line.id, currentReq.direction.id, detour);

    // Advance sequentially to the next incomplete direction!
    const nextIncomplete = detourRequirements.findIndex(
      (r, idx) =>
        idx !== detourReqIdx &&
        !(
          r.line.id === currentReq.line.id &&
          r.direction.id === currentReq.direction.id
        ) &&
        !r.hasDetour
    );
    if (nextIncomplete >= 0) {
      setDetourReqIdx(nextIncomplete);
    } else if (detourReqIdx < detourRequirements.length - 1) {
      setDetourReqIdx(detourReqIdx + 1);
    } else {
      setDetourIncidentId(null);
      setDetourPreview(null);
    }
  };

  const quickNearbyStops = useMemo(() => {
    if (!detourIncident) return [];
    const q = detourStopSearch.trim().toLowerCase();
    return state.stops
      .filter((s) => {
        if (closedStopSet.has(s.id) || detourStopIds.includes(s.id)) return false;
        if (q) {
          return (
            s.name.toLowerCase().includes(q) ||
            (s.street ?? '').toLowerCase().includes(q) ||
            (s.cityName ?? '').toLowerCase().includes(q)
          );
        }
        return distanceKm(s.lat, s.lon, detourIncident.lat, detourIncident.lon) <= 3.5;
      })
      .sort(
        (a, b) =>
          distanceKm(a.lat, a.lon, detourIncident.lat, detourIncident.lon) -
          distanceKm(b.lat, b.lon, detourIncident.lat, detourIncident.lon)
      )
      .slice(0, 8);
  }, [detourIncident, detourStopSearch, state.stops, closedStopSet, detourStopIds]);

  const handleMapClick = (lat: number, lon: number) => {
    setClosureMenuOpen(false);
    if (addStopMode) {
      setPendingCoords({ lat, lon });
      return;
    }
    if (detourIncident) return;
    setSelectedBusId(null);
    setSelectedStop(null);
  };

  const handleConfirmCustomStop = (data: CustomStopInput) => {
    const newStop = onAddCustomStop(data);
    setPendingCoords(null);
    setAddStopMode(false);
    if (detourIncident && currentReq) {
      // Automatically add newly created temporary/custom stop into the active detour sequence
      setDetourStopIds((prev) => {
        if (prev.includes(newStop.id)) return prev;
        if (prev.length >= 2) {
          let bestInsert = prev.length;
          let bestDelta = Infinity;
          for (let i = 0; i < prev.length - 1; i++) {
            const a = stopsMap.get(prev[i]);
            const b = stopsMap.get(prev[i + 1]);
            if (!a || !b) continue;
            const delta =
              distanceKm(a.lat, a.lon, newStop.lat, newStop.lon) +
              distanceKm(newStop.lat, newStop.lon, b.lat, b.lon) -
              distanceKm(a.lat, a.lon, b.lat, b.lon);
            if (delta < bestDelta) {
              bestDelta = delta;
              bestInsert = i + 1;
            }
          }
          if (bestDelta < 2.2) {
            const next = [...prev];
            next.splice(bestInsert, 0, newStop.id);
            return next;
          }
        }
        return [...prev, newStop.id];
      });
    }
  };

  const cityCenter: [number, number] = state.city
    ? [state.city.lat, state.city.lon]
    : [50.2649, 19.0238];

  const primaryClosurePending = activeIncidents.find((inc) => {
    if (!inc.requiresDetour) return false;
    const reqs = getClosureRequirements(inc, state.lines);
    return reqs.some((r) => !r.hasDetour);
  });

  const primaryBannerIncident = primaryClosurePending ?? unannouncedIncidents[0] ?? null;

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 h-full overflow-hidden anim-enter">
      {/* Main interactive OSM Klasyczna map */}
      <div className="relative flex-1 min-h-[420px] h-full">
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
          addStopMode={addStopMode}
          highlightedLineId={detourIncident && currentReq ? currentReq.line.id : null}
          highlightedDirectionId={detourIncident && currentReq ? currentReq.direction.id : null}
          editableStopIds={detourIncident ? detourStopIds : []}
          detourPreviewGeometry={detourIncident ? detourPreview?.geometry ?? null : null}
          detourOriginalGeometry={
            detourIncident && currentReq ? currentReq.direction.geometry : null
          }
          detourClosedStopIds={detourIncident ? detourIncident.affectedStopIds : []}
          detourPreviewValid={detourPreviewValid}
          onMapClick={handleMapClick}
          onStopClick={(s) => {
            if (detourIncident && currentReq) {
              handleDetourStopToggle(s);
              return;
            }
            setSelectedStop(s);
            setSelectedBusId(null);
          }}
          onBusClick={(b) => {
            if (detourIncident) return;
            setSelectedBusId(b.brigadeId);
            setSelectedStop(null);
          }}
          focusTarget={focusTarget}
        />

        {/* Top-left map toolbar */}
        <div className="absolute top-3 left-14 z-[400] flex flex-wrap items-center gap-2">
          {!detourIncident ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setAddStopMode((v) => !v);
                  setPendingCoords(null);
                  setClosureMenuOpen(false);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border shadow-lg transition-all flex items-center gap-1.5 whitespace-nowrap ${
                  addStopMode
                    ? 'bg-[#10B981] text-[#050608] border-[#10B981]'
                    : 'bg-[#0D1016]/95 text-white border-[#273041] hover:border-[#F5B700]'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                {addStopMode ? 'Kliknij na mapie, aby dodać' : 'Utwórz niestandardowy przystanek'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setClosureMenuOpen(false);
                  onTriggerIncident();
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#273041] bg-[#0D1016]/95 text-white hover:border-[#F5B700] shadow-lg transition-all flex items-center gap-1.5 whitespace-nowrap"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-[#F5B700]" />
                Wywołaj zdarzenie
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setClosureMenuOpen((v) => !v)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border shadow-lg transition-all flex items-center gap-1.5 whitespace-nowrap ${
                    closureMenuOpen
                      ? 'bg-red-600 text-white border-red-500'
                      : 'bg-[#0D1016]/95 text-white border-[#273041] hover:border-red-500'
                  }`}
                >
                  <Construction className="w-3.5 h-3.5 text-red-400" />
                  Zamknij ulicę
                </button>
                {closureMenuOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-56 bg-[#0D1016] border border-[#273041] rounded-xl shadow-2xl p-1.5 space-y-1 anim-scale-in z-[460]">
                    <div className="px-2 py-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
                      Powód zamknięcia ulicy
                    </div>
                    {(
                      [
                        { id: 'roadworks', label: 'Remont drogi', desc: 'Przebudowa / asfalt' },
                        { id: 'sudden', label: 'Nagłe zamknięcie', desc: 'Awaria / akcja służb' },
                        { id: 'event', label: 'Wydarzenie masowe', desc: 'Marsz / koncert / bieg' },
                      ] as Array<{ id: StreetClosureReason; label: string; desc: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setClosureMenuOpen(false);
                          onTriggerStreetClosure(opt.id);
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#1A2030] transition-colors"
                      >
                        <div className="text-xs font-bold text-white">{opt.label}</div>
                        <div className="text-[11px] text-slate-400">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setClosureMenuOpen(false);
                  onTriggerMassEvent();
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#273041] bg-[#0D1016]/95 text-sky-300 hover:border-sky-400 shadow-lg transition-all flex items-center gap-1.5 whitespace-nowrap"
              >
                <Ticket className="w-3.5 h-3.5" />
                Wydarzenie masowe
              </button>

              <button
                type="button"
                onClick={() => {
                  setClosureMenuOpen(false);
                  onTriggerReplacementBus();
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#273041] bg-[#0D1016]/95 text-red-300 hover:border-red-400 shadow-lg transition-all flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Awaria tramwaju (Z)
              </button>
            </>
          ) : (
            <div className="px-3.5 py-2 rounded-xl bg-[#0D1016]/95 border border-[#38BDF8]/80 shadow-2xl flex flex-wrap items-center gap-2.5 text-xs text-white">
              <Route className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span>
                {addStopMode ? (
                  <strong className="text-[#10B981]">
                    Kliknij miejsce na mapie, aby postawić przystanek tymczasowy
                  </strong>
                ) : (
                  <>
                    Tryb objazdu:{' '}
                    <strong className="text-[#38BDF8]">
                      {currentReq
                        ? `Linia ${currentReq.line.number} · Kier. ${currentReq.direction.code}`
                        : 'Brak linii'}
                    </strong>{' '}
                    — klikaj przystanki na mapie
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  setAddStopMode((v) => !v);
                  setPendingCoords(null);
                }}
                className={`px-2 py-0.5 text-[11px] font-bold rounded border flex items-center gap-1 ${
                  addStopMode
                    ? 'bg-[#10B981] text-[#050608] border-[#10B981]'
                    : 'border-[#10B981]/60 text-[#10B981] hover:bg-[#10B981]/10'
                }`}
              >
                <MapPin className="w-3 h-3" />
                {addStopMode ? 'Anuluj' : 'Utwórz niestandardowy przystanek'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDetourIncidentId(null);
                  setDetourPreview(null);
                  setAddStopMode(false);
                }}
                className="ml-1 px-2 py-0.5 text-[11px] rounded border border-[#2E3A50] text-slate-300 hover:text-white"
              >
                Wyjdź
              </button>
            </div>
          )}
        </div>

        {/* Active closure / unannounced incident banner overlay */}
        {!detourIncident && primaryBannerIncident && (
          <div className="absolute top-14 left-14 right-4 max-w-xl z-[400] bg-[#0D1016]/95 border border-red-600/80 rounded-xl p-3.5 shadow-2xl flex flex-wrap sm:flex-nowrap items-start justify-between gap-3 anim-scale-in">
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-semibold text-red-400 flex items-center gap-1.5">
                {primaryBannerIncident.requiresDetour ? (
                  <Construction className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {primaryBannerIncident.requiresDetour
                    ? `Zamknięcie ulicy · ${
                        STREET_CLOSURE_REASON_LABELS[primaryBannerIncident.closureReason ?? 'sudden']
                      }`
                    : 'Nowe utrudnienie w GZM'}
                </span>
              </div>
              <div className="text-sm font-semibold text-white truncate">
                {primaryBannerIncident.title}
              </div>
              <div className="text-xs text-slate-400 truncate">
                {primaryBannerIncident.streetName}
                {primaryBannerIncident.requiresDetour
                  ? (() => {
                      const reqs = getClosureRequirements(primaryBannerIncident, state.lines);
                      const done = reqs.filter((r) => r.hasDetour).length;
                      return ` · Objazdy: ${done}/${reqs.length} kierunków`;
                    })()
                  : ' · Pasażerowie czekają na grafikę'}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {primaryBannerIncident.type === 'replacement_bus' && (
                <button
                  type="button"
                  onClick={() => onQuickCreateReplacementLine(primaryBannerIncident)}
                  className="px-3 py-1.5 text-xs font-bold bg-red-600 text-white rounded-lg hover:bg-red-500 transition-colors whitespace-nowrap flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Utwórz linię Z
                </button>
              )}
              {primaryBannerIncident.requiresDetour &&
                getClosureRequirements(primaryBannerIncident, state.lines).length > 0 && (
                  <button
                    type="button"
                    onClick={() => openDetourEditor(primaryBannerIncident)}
                    className="px-3 py-1.5 text-xs font-bold bg-[#38BDF8] text-[#050608] rounded-lg hover:bg-sky-300 transition-colors whitespace-nowrap flex items-center gap-1.5"
                  >
                    <Route className="w-3.5 h-3.5" />
                    Wyznacz objazdy
                  </button>
                )}
              {!primaryBannerIncident.announced && (
                <button
                  type="button"
                  onClick={() => onOpenAnnouncements(primaryBannerIncident.id)}
                  className="px-3 py-1.5 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24] transition-colors whitespace-nowrap flex items-center gap-1.5"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  Grafika
                </button>
              )}
            </div>
          </div>
        )}

        {/* Centered custom stop configuration modal */}
        {pendingCoords && (
          <CustomStopModal
            coords={pendingCoords}
            defaultName={`Przystanek GZM #${state.stops.length + 1}`}
            defaultCity={state.city?.name.split('—')[0].trim() || 'Katowice'}
            contextHint={
              detourIncident && currentReq
                ? `Po utworzeniu przystanek zostanie automatycznie dodany do objazdu linii ${currentReq.line.number} (kier. ${currentReq.direction.code}).`
                : undefined
            }
            onCancel={() => {
              setPendingCoords(null);
              setAddStopMode(false);
            }}
            onConfirm={handleConfirmCustomStop}
          />
        )}

        {/* Selected bus telemetry card */}
        {!detourIncident && selectedBus && (
          <div className="absolute bottom-4 right-4 z-[420] w-80 bg-[#0D1016]/95 backdrop-blur border border-[#273041] rounded-xl p-4 shadow-2xl space-y-3 anim-scale-in">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="px-2 py-0.5 rounded text-xs font-mono font-extrabold"
                    style={{
                      backgroundColor: selectedBus.lineColor,
                      color: selectedBus.lineColor.toUpperCase() === '#F5B700' ? '#050608' : '#FFFFFF',
                    }}
                  >
                    {selectedBus.lineNumber}
                  </span>
                  <span className="text-xs font-mono text-slate-400">
                    Kierunek {selectedBus.directionCode}
                  </span>
                  {selectedBus.onDetour && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/40">
                      OBJAZD
                    </span>
                  )}
                  {selectedBus.blockedNoDetour && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/40">
                      ZABLOKOWANE
                    </span>
                  )}
                </div>
                <div className="text-sm font-bold text-white mt-1">{selectedBus.headsign}</div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBusId(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const bus = state.buses.find((b) => b.id === selectedBus.busId);
              const model = bus ? BUS_CATALOG.find((m) => m.id === bus.modelId) : null;
              const driver = selectedBus.driverId
                ? state.drivers.find((d) => d.id === selectedBus.driverId)
                : null;
              return (
                <>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1E2533] text-center">
                    <div>
                      <div className="text-[11px] text-slate-400">Prędkość</div>
                      <div className="text-sm font-mono font-bold tabular-nums text-white">
                        {selectedBus.speedKmh} km/h
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">Pasażerowie</div>
                      <div className="text-sm font-mono font-bold tabular-nums text-white">
                        {selectedBus.passengers}/{selectedBus.capacity}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">Odchyłka</div>
                      <div
                        className={`text-sm font-mono font-bold tabular-nums ${
                          selectedBus.delayMin >= 5
                            ? 'text-red-400'
                            : selectedBus.delayMin >= 2
                            ? 'text-[#F5B700]'
                            : 'text-emerald-400'
                        }`}
                      >
                        {selectedBus.delayMin > 0 ? `+${selectedBus.delayMin} min` : '0 min'}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-slate-300 space-y-1 pt-2 border-t border-[#1E2533]">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Status</span>
                      <span className="font-medium text-white truncate">
                        {selectedBus.statusText}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Następny przystanek</span>
                      <span className="font-medium text-white truncate">
                        {selectedBus.nextStopName} ({selectedBus.nextStopEtaMin} min)
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Pojazd</span>
                      <span className="font-medium text-white truncate">
                        {bus?.fleetNumber} · {model?.model}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Kierowca</span>
                      <span className="font-medium text-white truncate">
                        {driver ? `${driver.firstName} ${driver.lastName}` : 'Brak obsady'}
                      </span>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* Selected stop SDIP / SIP electronic departure board */}
        {!detourIncident && selectedStop && !selectedBus && (
          <SipDepartureBoard
            stop={selectedStop}
            state={state}
            onClose={() => setSelectedStop(null)}
          />
        )}
      </div>

      {/* Right Sidebar: Either normal Dispatch OR interactive Per-Direction Detour Editor */}
      {detourIncident ? (
        <aside className="w-full lg:w-[390px] xl:w-[420px] bg-[#0A0C10] border-t lg:border-t-0 lg:border-l border-[#38BDF8]/50 flex flex-col min-h-0 max-h-[420px] lg:max-h-none overflow-hidden shrink-0">
          {/* Header */}
          <div className="p-4 border-b border-[#1E2533] bg-[#0D1016] space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#38BDF8] flex items-center gap-1.5">
                  <Route className="w-3.5 h-3.5" />
                  Kreator objazdów ·{' '}
                  {STREET_CLOSURE_REASON_LABELS[detourIncident.closureReason ?? 'sudden']}
                </div>
                <h2 className="text-sm font-bold text-white truncate mt-0.5">
                  {detourIncident.title}
                </h2>
                <div className="text-[11px] text-slate-400 truncate">
                  {detourIncident.streetName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetourIncidentId(null);
                  setDetourPreview(null);
                }}
                className="p-1 text-slate-400 hover:text-white rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step-by-step Queue of ALL affected lines & directions */}
            {detourRequirements.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Wyznacz objazd po kolei dla każdego kierunku:</span>
                  <span className="font-mono font-bold text-[#38BDF8]">
                    {detourRequirements.filter((r) => r.hasDetour).length}/{detourRequirements.length}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {detourRequirements.map((req, idx) => {
                    const active = idx === detourReqIdx;
                    return (
                      <button
                        key={`${req.line.id}-${req.direction.id}`}
                        type="button"
                        onClick={() => setDetourReqIdx(idx)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 transition-all ${
                          active
                            ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-white'
                            : req.hasDetour
                            ? 'border-emerald-700/70 bg-emerald-950/40 text-emerald-300'
                            : 'border-[#273041] bg-[#12161F] text-slate-300 hover:border-red-500/60'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-sm shrink-0"
                          style={{ backgroundColor: req.line.color }}
                        />
                        <span className="font-mono">
                          {req.line.number}·{req.direction.code}
                        </span>
                        {req.hasDetour ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <AlertTriangle className="w-3 h-3 text-amber-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {currentReq ? (
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {/* Current direction card */}
              <div className="p-3 rounded-xl bg-[#12161F] border border-[#1E2533] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="px-2 py-0.5 rounded text-xs font-mono font-extrabold shrink-0"
                      style={{
                        backgroundColor: currentReq.line.color,
                        color:
                          currentReq.line.color.toUpperCase() === '#F5B700'
                            ? '#050608'
                            : '#FFFFFF',
                      }}
                    >
                      {currentReq.line.number}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        Kierunek {currentReq.direction.code} → {currentReq.direction.headsign}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        Oryg.: {currentReq.direction.totalDistanceKm} km ·{' '}
                        {currentReq.direction.totalMinutes} min
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick actions */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const safeOriginal = currentReq.direction.stops
                        .map((s) => s.stopId)
                        .filter((id) => !closedStopSet.has(id));
                      setDetourStopIds(safeOriginal);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-[#1B2230] border border-[#2E3A50] text-[#F5B700] rounded-lg hover:bg-[#263042] flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    Pomiń zamknięte
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetourStopIds([])}
                    className="px-2.5 py-1 text-[11px] font-medium bg-[#12161F] border border-[#273041] text-slate-300 rounded-lg hover:text-white"
                  >
                    Wyczyść trasę
                  </button>
                  {detourCalcLoading && (
                    <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-[#38BDF8]">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      OSRM...
                    </span>
                  )}
                </div>
              </div>

              {/* Validation & metrics banner */}
              <div
                className={`p-2.5 rounded-lg border text-xs space-y-1 ${
                  detourStopIds.length < 2
                    ? 'bg-[#12161F] border-[#273041] text-slate-400'
                    : detourHasClosedStop
                    ? 'bg-red-950/40 border-red-700/70 text-red-300'
                    : detourIntersectsClosure
                    ? 'bg-amber-950/40 border-amber-700/70 text-amber-200'
                    : 'bg-emerald-950/35 border-emerald-700/70 text-emerald-300'
                }`}
              >
                {detourStopIds.length < 2 ? (
                  <div>Klikaj przystanki na mapie (min. 2), aby wyznaczyć objazd.</div>
                ) : detourHasClosedStop ? (
                  <div>Usuń zamknięte przystanki oznaczone na czerwono z trasy objazdu.</div>
                ) : detourIntersectsClosure ? (
                  <div>
                    Uwaga: droga OSRM nadal przecina zamknięty odcinek. Kliknij boczny przystanek na mapie, aby ominąć blokadę.
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    Objazd omija zamknięty odcinek!
                  </div>
                )}
                {detourPreview && (
                  <div className="font-mono text-[11px] text-slate-200">
                    Objazd: {detourPreview.totalDistanceKm} km · {detourPreview.totalMinutes} min{' '}
                    <span className="text-slate-400">
                      ({detourPreview.totalMinutes - currentReq.direction.totalMinutes >= 0 ? '+' : ''}
                      {detourPreview.totalMinutes - currentReq.direction.totalMinutes} min względem planu)
                    </span>
                  </div>
                )}
              </div>

              {/* Detour stop list */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Przystanki na objeździe ({detourStopIds.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAddStopMode((v) => !v);
                      setPendingCoords(null);
                    }}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded border flex items-center gap-1 whitespace-nowrap ${
                      addStopMode
                        ? 'bg-[#10B981] text-[#050608] border-[#10B981]'
                        : 'border-[#10B981]/50 text-[#10B981] hover:bg-[#10B981]/10'
                    }`}
                  >
                    <MapPin className="w-3 h-3" />
                    {addStopMode ? 'Kliknij na mapie...' : 'Utwórz niestandardowy przystanek'}
                  </button>
                </div>
                {detourStopIds.length === 0 ? (
                  <div className="p-3 rounded-lg border border-dashed border-[#273041] text-[11px] text-slate-500 text-center">
                    Brak przystanków — kliknij na mapie lub użyj „Pomiń zamknięte”.
                  </div>
                ) : (
                  <div className="space-y-1 max-h-52 overflow-y-auto pr-0.5">
                    {detourStopIds.map((id, idx) => {
                      const st = stopsMap.get(id);
                      const isClosed = closedStopSet.has(id);
                      const isNew = !currentReq.direction.stops.some((s) => s.stopId === id);
                      return (
                        <div
                          key={`${id}-${idx}`}
                          className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-2 text-xs ${
                            isClosed
                              ? 'border-red-700/80 bg-red-950/35 text-red-200'
                              : isNew
                              ? 'border-sky-700/60 bg-sky-950/25 text-white'
                              : 'border-[#1E2533] bg-[#12161F] text-slate-200'
                          }`}
                        >
                          <span className="font-mono font-bold text-[11px] text-[#38BDF8] w-5 shrink-0">
                            {idx + 1}.
                          </span>
                          <span className="truncate flex-1">{st?.name ?? id}</span>
                          {isClosed && (
                            <span className="text-[9px] font-bold px-1 rounded bg-red-600 text-white shrink-0">
                              ZAMKN.
                            </span>
                          )}
                          {isNew && !isClosed && (
                            <span className="text-[9px] font-bold px-1 rounded bg-sky-600 text-white shrink-0">
                              +OBJ
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveDetourStop(idx, -1)}
                            className="p-0.5 text-slate-400 hover:text-white disabled:opacity-25"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === detourStopIds.length - 1}
                            onClick={() => handleMoveDetourStop(idx, 1)}
                            className="p-0.5 text-slate-400 hover:text-white disabled:opacity-25"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDetourStopIds((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-0.5 text-slate-400 hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Quick add nearby stops */}
              <div className="space-y-1.5 pt-1 border-t border-[#1E2533]">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={detourStopSearch}
                    onChange={(e) => setDetourStopSearch(e.target.value)}
                    placeholder="Szukaj przystanku objazdowego..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#12161F] border border-[#273041] rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {quickNearbyStops.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleDetourStopToggle(s)}
                      className="px-2 py-1 text-[11px] bg-[#12161F] hover:bg-[#1B2230] border border-[#273041] hover:border-[#38BDF8] text-slate-300 rounded-md truncate max-w-full"
                    >
                      + {s.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 p-5 flex items-center justify-center text-center text-xs text-slate-400">
              Żadna aktywna linia nie przecina tego zamkniętego odcinka.
            </div>
          )}

          {/* Save & Next Direction Footer */}
          {currentReq && (
            <div className="p-4 border-t border-[#1E2533] bg-[#0D1016] space-y-2">
              <button
                type="button"
                disabled={detourStopIds.length < 2 || detourHasClosedStop || detourCalcLoading}
                onClick={handleSaveCurrentDetour}
                className="w-full py-2.5 px-4 text-xs font-bold bg-[#38BDF8] text-[#050608] rounded-xl hover:bg-sky-300 disabled:opacity-45 transition-all flex items-center justify-center gap-2"
              >
                <span>
                  {detourRequirements.filter(
                    (r, i) => i !== detourReqIdx && !r.hasDetour
                  ).length > 0
                    ? 'Zapisz objazd i następny kierunek'
                    : 'Zapisz objazd i zakończ'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </aside>
      ) : (
        <aside className="w-full lg:w-80 xl:w-96 bg-[#0A0C10] border-t lg:border-t-0 lg:border-l border-[#1E2533] flex flex-col min-h-0 max-h-[340px] lg:max-h-none overflow-hidden shrink-0">
          <div className="p-4 border-b border-[#1E2533] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">Dyspozytornia GZM</h2>
              <span className="text-xs text-[#F5B700] tabular-nums font-mono">
                {state.stops.length} przyst.
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-[#12161F] border border-[#1E2533]">
                <div className="text-slate-400 flex items-center gap-1">
                  <Gauge className="w-3.5 h-3.5 text-[#F5B700]" /> Ruch drogowy
                </div>
                <div className="font-semibold text-white mt-1 truncate">{traffic.label}</div>
                <div className="font-mono tabular-nums text-slate-400 mt-0.5">
                  Popyt ×{traffic.factor.toFixed(2)}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#12161F] border border-[#1E2533]">
                <div className="text-slate-400 flex items-center gap-1">
                  <Bus className="w-3.5 h-3.5 text-[#F5B700]" /> Na trasie
                </div>
                <div className="font-semibold text-white mt-1 font-mono tabular-nums">
                  {activeBuses.length} / {state.buses.length} poj.
                </div>
                <div className="text-slate-400 mt-0.5 truncate">
                  {state.settings.smoothFps ? 'Animacja 60 FPS' : 'Tryb oszczędny'}
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#1E2533]">
            {activeIncidents.length > 0 && (
              <div className="p-4 space-y-2.5">
                <div className="text-xs font-semibold text-red-400">
                  Aktywne zdarzenia ({activeIncidents.length})
                </div>
                {activeIncidents.map((inc: ActiveIncident) => {
                  const reqs = inc.requiresDetour
                    ? getClosureRequirements(inc, state.lines)
                    : [];
                  const doneCount = reqs.filter((r) => r.hasDetour).length;
                  return (
                    <div
                      key={inc.id}
                      className="p-3 rounded-lg border border-red-800/60 bg-red-950/30 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setFocusTarget({
                              lat: inc.lat,
                              lon: inc.lon,
                              zoom: 15,
                              seq: Date.now(),
                            })
                          }
                          className="text-left text-xs font-semibold text-white hover:text-[#F5B700]"
                        >
                          {inc.title}
                        </button>
                        <span className="text-[11px] font-mono tabular-nums text-red-400 shrink-0">
                          +{inc.delayPenaltyMin}m
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {inc.streetName} · od {formatClock(inc.startedAtMin)}
                      </div>

                      {inc.requiresDetour && (
                        <div className="space-y-1.5 pt-1 border-t border-red-900/50">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-300 font-medium">
                              Objazdy kierunków:
                            </span>
                            <span
                              className={`font-mono font-bold ${
                                reqs.length === 0 || doneCount === reqs.length
                                  ? 'text-emerald-400'
                                  : 'text-amber-300'
                              }`}
                            >
                              {doneCount}/{reqs.length}
                            </span>
                          </div>
                          {reqs.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {reqs.map((r, rIdx) => (
                                <button
                                  key={`${r.line.id}-${r.direction.id}`}
                                  type="button"
                                  onClick={() => openDetourEditor(inc, rIdx)}
                                  className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold flex items-center gap-1 ${
                                    r.hasDetour
                                      ? 'border-emerald-700/70 bg-emerald-950/50 text-emerald-300'
                                      : 'border-amber-600/70 bg-amber-950/40 text-amber-200 hover:bg-amber-900/50'
                                  }`}
                                >
                                  <span>
                                    {r.line.number}·{r.direction.code}
                                  </span>
                                  <span>{r.hasDetour ? '✓' : '!'}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {inc.type === 'mass_event' && (
                        <div className="text-[11px] text-sky-300 font-semibold">
                          Wzrost popytu: +{Math.round((inc.demandBoostFactor ?? 0.5) * 100)}% pasażerów
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {inc.type === 'replacement_bus' && (
                          <button
                            type="button"
                            onClick={() => onQuickCreateReplacementLine(inc)}
                            className="px-2.5 py-1 text-[11px] font-bold bg-red-600 text-white rounded hover:bg-red-500"
                          >
                            Utwórz linię Z
                          </button>
                        )}
                        {inc.requiresDetour && reqs.length > 0 && (
                          <button
                            type="button"
                            onClick={() => openDetourEditor(inc)}
                            className="px-2.5 py-1 text-[11px] font-bold bg-[#38BDF8] text-[#050608] rounded hover:bg-sky-300"
                          >
                            {doneCount < reqs.length ? 'Wyznacz objazd' : 'Edytuj objazdy'}
                          </button>
                        )}
                        {!inc.announced ? (
                          <button
                            type="button"
                            onClick={() => onOpenAnnouncements(inc.id)}
                            className="px-2.5 py-1 text-[11px] font-bold bg-[#F5B700] text-[#050608] rounded hover:bg-[#fbbf24]"
                          >
                            Grafika GZM
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-emerald-400">
                            Wysłano
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onResolveIncident(inc.id)}
                          className="px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white rounded border border-[#2E3A50] ml-auto"
                        >
                          Zakończ
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="p-4 space-y-2.5">
              <div className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                <span>Aktywne brygady w ruchu</span>
                <span className="font-mono tabular-nums text-slate-500">{activeBuses.length}</span>
              </div>

              {activeBuses.length === 0 ? (
                <div className="p-4 rounded-lg bg-[#12161F] border border-[#1E2533] text-xs text-slate-400 space-y-1">
                  <div className="font-semibold text-white">
                    Brak autobusów o {formatClock(state.timeMinutes)}
                  </div>
                  <p>
                    Przewiń czas do godzin 06:00–22:00 lub dodaj kursy w zakładce Linie i Brygady.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {activeBuses.map((bus) => {
                    const selected = selectedBusId === bus.brigadeId;
                    return (
                      <button
                        key={`${bus.brigadeId}-${bus.tripId}`}
                        type="button"
                        onClick={() => {
                          setSelectedBusId(bus.brigadeId);
                          setSelectedStop(null);
                          setFocusTarget({
                            lat: bus.lat,
                            lon: bus.lon,
                            zoom: 14,
                            seq: Date.now(),
                          });
                        }}
                        className={`w-full text-left p-2.5 rounded-lg border transition-all duration-150 ${
                          selected
                            ? 'border-[#F5B700] bg-[#F5B700]/10'
                            : 'border-[#1E2533] hover:border-[#334155] bg-[#12161F]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="px-1.5 py-0.5 rounded text-[11px] font-mono font-extrabold shrink-0"
                              style={{
                                backgroundColor: bus.lineColor,
                                color:
                                  bus.lineColor.toUpperCase() === '#F5B700'
                                    ? '#050608'
                                    : '#FFFFFF',
                              }}
                            >
                              {bus.lineNumber}
                            </span>
                            <span className="text-xs font-semibold text-white truncate">
                              {bus.headsign}
                            </span>
                            {bus.onDetour && (
                              <span className="text-[9px] font-bold px-1 rounded bg-sky-500/20 text-sky-300 shrink-0">
                                OBJ
                              </span>
                            )}
                            {bus.blockedNoDetour && (
                              <span className="text-[9px] font-bold px-1 rounded bg-red-500/25 text-red-300 shrink-0">
                                STOP
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                              bus.delayMin >= 5
                                ? 'text-red-400'
                                : bus.delayMin >= 2
                                ? 'text-[#F5B700]'
                                : 'text-emerald-400'
                            }`}
                          >
                            {bus.delayMin > 0 ? `+${bus.delayMin}m` : '0m'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400 font-mono tabular-nums">
                          <span className="flex items-center gap-1 truncate">
                            <Navigation className="w-3 h-3 shrink-0" />
                            {bus.nextStopName}
                          </span>
                          <span className="flex items-center gap-1 ml-auto shrink-0">
                            <Users className="w-3 h-3" />
                            {bus.passengers}/{bus.capacity}
                          </span>
                          <span className="flex items-center gap-1 shrink-0">
                            <Clock className="w-3 h-3" />
                            {bus.speedKmh}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-300">Twoje linie GZM</div>
              <div className="space-y-1.5">
                {state.lines.map((line) => (
                  <div
                    key={line.id}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-[#1E2533] last:border-b-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: line.color }}
                      />
                      <span className="font-mono font-bold text-white">{line.number}</span>
                      <span className="text-slate-400 truncate">{line.name}</span>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                      {line.directions.length}k · {line.brigades.length}b
                    </span>
                  </div>
                ))}
                {state.lines.length === 0 && (
                  <div className="text-xs text-slate-500">
                    Brak linii — utwórz pierwszą w zakładce Linie.
                  </div>
                )}
              </div>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};
