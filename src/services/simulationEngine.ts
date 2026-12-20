import {
  ActiveBusState,
  ActiveIncident,
  Brigade,
  BrigadeTrip,
  BusLine,
  BusStop,
  CityConfig,
  DEFAULT_SETTINGS,
  DetourRoute,
  DifficultyMode,
  Driver,
  GameState,
  OwnedBus,
  RouteDirection,
  StreetClosureReason,
} from '../types/transit';
import {
  BUS_CATALOG,
  generateDriverCandidate,
  INCIDENT_TEMPLATES,
  STREET_CLOSURE_TEMPLATES,
} from '../data/catalog';
import { distanceKm } from './osmService';

export function formatClock(minutes: number): string {
  const m = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatClockFull(minutes: number): string {
  const totalSeconds = Math.floor((((minutes % 1440) + 1440) % 1440) * 60);
  const hh = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSeconds % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function formatPln(amount: number): string {
  return new Intl.NumberFormat('pl-PL', {
    style: 'currency',
    currency: 'PLN',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function getTrafficLevel(timeMinutes: number): {
  label: string;
  factor: number;
  speedMultiplier: number;
} {
  const hour = (timeMinutes % 1440) / 60;
  if (hour >= 7 && hour < 9.25) {
    return { label: 'Szczyt poranny (DTŚ)', factor: 1.48, speedMultiplier: 0.68 };
  }
  if (hour >= 15.5 && hour < 18.25) {
    return { label: 'Szczyt popołudniowy', factor: 1.56, speedMultiplier: 0.62 };
  }
  if (hour >= 9.25 && hour < 15.5) {
    return { label: 'Ruch umiarkowany', factor: 1.05, speedMultiplier: 0.92 };
  }
  if (hour >= 18.25 && hour < 22) {
    return { label: 'Ruch spokojny', factor: 0.78, speedMultiplier: 1.06 };
  }
  return { label: 'Ruch nocny', factor: 0.45, speedMultiplier: 1.18 };
}

export function getDemandMultiplier(
  timeMinutes: number,
  ticketPrice: number,
  satisfaction: number,
  ridershipBoost: number
): number {
  const traffic = getTrafficLevel(timeMinutes);
  const priceElasticity = Math.max(0.45, Math.min(1.45, 1 + (4.2 - ticketPrice) * 0.14));
  const satFactor = Math.max(0.55, Math.min(1.3, 0.65 + (satisfaction / 100) * 0.65));
  return Math.max(0.25, traffic.factor * priceElasticity * satFactor * (1 + ridershipBoost));
}

export function calculateBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const rLat1 = (lat1 * Math.PI) / 180;
  const rLat2 = (lat2 * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(rLat2);
  const x =
    Math.cos(rLat1) * Math.sin(rLat2) - Math.sin(rLat1) * Math.cos(rLat2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function generateTripsWithHeadway(
  directionAId: string,
  durationA: number,
  directionBId: string | null,
  durationB: number,
  startMin: number,
  endMin: number,
  layoverMin: number,
  brigadeOffsetIndex = 0,
  brigadeCount = 1,
  headwayMin = 20
): BrigadeTrip[] {
  const trips: BrigadeTrip[] = [];
  let cursor = startMin + brigadeOffsetIndex * headwayMin;
  let useA = true;
  let safety = 0;

  while (cursor < endMin && safety < 80) {
    safety++;
    if (useA || !directionBId) {
      trips.push({
        id: `trip-${Math.random().toString(36).slice(2, 9)}`,
        directionId: directionAId,
        departureMin: Math.round(cursor),
        arrivalMin: Math.round(cursor + durationA),
      });
      if (directionBId) {
        cursor += durationA + layoverMin;
        useA = false;
      } else {
        cursor += Math.max(durationA + layoverMin, headwayMin * brigadeCount);
      }
    } else {
      trips.push({
        id: `trip-${Math.random().toString(36).slice(2, 9)}`,
        directionId: directionBId,
        departureMin: Math.round(cursor),
        arrivalMin: Math.round(cursor + durationB),
      });
      const minNext = cursor + durationB + layoverMin;
      const desiredSpacing = Math.max(
        headwayMin * brigadeCount,
        durationA + durationB + layoverMin * 2
      );
      cursor = Math.max(
        minNext,
        startMin + brigadeOffsetIndex * headwayMin + Math.floor(safety / 2) * desiredSpacing
      );
      useA = true;
    }
  }
  return trips;
}

export function findTripConflicts(brigade: Brigade): Set<string> {
  const sorted = [...brigade.trips].sort((a, b) => a.departureMin - b.departureMin);
  const conflicts = new Set<string>();
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].departureMin < sorted[i - 1].arrivalMin) {
      conflicts.add(sorted[i].id);
      conflicts.add(sorted[i - 1].id);
    }
  }
  return conflicts;
}

export function getStopTimetableForTrip(
  trip: BrigadeTrip,
  direction: RouteDirection,
  stopsMap: Map<string, BusStop>
): Array<{
  stopName: string;
  stopId: string;
  timeStr: string;
  minute: number;
  distanceKm: number;
}> {
  let cursor = trip.departureMin;
  let dist = 0;
  return direction.stops.map((entry, idx) => {
    if (idx > 0) {
      cursor += entry.segmentMinutes;
      dist += entry.segmentDistanceKm;
    }
    const stop = stopsMap.get(entry.stopId);
    return {
      stopId: entry.stopId,
      stopName: stop?.name ?? `Przystanek #${idx + 1}`,
      timeStr: formatClock(cursor),
      minute: cursor,
      distanceKm: Number(dist.toFixed(2)),
    };
  });
}

// Compute cumulative distance table once per polyline for constant-speed smooth driving!
const polyLengthCache = new WeakMap<[number, number][], { cumDist: number[]; total: number }>();

function getPolylineMetric(geometry: [number, number][]): { cumDist: number[]; total: number } {
  const cached = polyLengthCache.get(geometry);
  if (cached) return cached;
  const cumDist: number[] = [0];
  let total = 0;
  for (let i = 1; i < geometry.length; i++) {
    const seg = distanceKm(
      geometry[i - 1][0],
      geometry[i - 1][1],
      geometry[i][0],
      geometry[i][1]
    );
    total += seg;
    cumDist.push(total);
  }
  const res = { cumDist, total: Math.max(0.0001, total) };
  polyLengthCache.set(geometry, res);
  return res;
}

export function interpolatePolylineByDistance(
  geometry: [number, number][],
  progress: number
): {
  lat: number;
  lon: number;
  bearing: number;
  segIdx: number;
} {
  if (geometry.length === 0) return { lat: 0, lon: 0, bearing: 0, segIdx: 0 };
  if (geometry.length === 1)
    return { lat: geometry[0][0], lon: geometry[0][1], bearing: 0, segIdx: 0 };

  const clamped = Math.max(0, Math.min(1, progress));
  const { cumDist, total } = getPolylineMetric(geometry);
  const target = clamped * total;

  // Binary search for segment containing target distance
  let lo = 0;
  let hi = cumDist.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumDist[mid] <= target) lo = mid;
    else hi = mid;
  }

  const segStart = cumDist[lo];
  const segLen = Math.max(0.000001, cumDist[lo + 1] - segStart);
  const localT = Math.max(0, Math.min(1, (target - segStart) / segLen));
  const p1 = geometry[lo];
  const p2 = geometry[lo + 1] ?? p1;

  return {
    lat: p1[0] + (p2[0] - p1[0]) * localT,
    lon: p1[1] + (p2[1] - p1[1]) * localT,
    bearing: calculateBearing(p1[0], p1[1], p2[0], p2[1]),
    segIdx: lo,
  };
}

/**
 * Pure function taking an exact floating-point `timeMinutesOverride`
 * so the 60 FPS requestAnimationFrame loop in TransitMap can glide buses smoothly!
 */
export function computeActiveBuses(
  state: GameState,
  timeMinutesOverride?: number
): ActiveBusState[] {
  const now = timeMinutesOverride ?? state.timeMinutes;
  const active: ActiveBusState[] = [];
  const stopsMap = new Map(state.stops.map((s) => [s.id, s]));
  const busMap = new Map(state.buses.map((b) => [b.id, b]));
  const driverMap = new Map(state.drivers.map((d) => [d.id, d]));
  const traffic = getTrafficLevel(now);
  const activeIncidents = state.incidents.filter((i) => !i.resolved);

  for (const line of state.lines) {
    if (!line.active) continue;
    for (const brigade of line.brigades) {
      if (!brigade.busId) continue;
      const bus = busMap.get(brigade.busId);
      if (!bus || (bus.inMaintenanceUntilDay !== null && bus.inMaintenanceUntilDay > state.day))
        continue;
      const model = BUS_CATALOG.find((m) => m.id === bus.modelId) ?? BUS_CATALOG[1];
      const driver = brigade.driverId ? driverMap.get(brigade.driverId) : null;

      const trip = brigade.trips.find((t) => now >= t.departureMin && now <= t.arrivalMin + 14);
      if (!trip) continue;

      const rawDir = line.directions.find((d) => d.id === trip.directionId);
      if (!rawDir || rawDir.geometry.length < 2) continue;

      // Check if player saved a detour for this (line, direction) on any active incident
      const detourIncident = activeIncidents.find(
        (inc) => Boolean(inc.detours?.[line.id]?.[rawDir.id])
      );
      const savedDetour = detourIncident?.detours?.[line.id]?.[rawDir.id] ?? null;

      // Check if an un-detoured street closure blocks this exact direction
      const blockingClosure = !savedDetour
        ? activeIncidents.find(
            (inc) =>
              inc.requiresDetour &&
              isDirectionBlockedByIncident(rawDir, inc)
          ) ?? null
        : null;

      const dirGeometry = savedDetour && savedDetour.geometry.length >= 2
        ? savedDetour.geometry
        : rawDir.geometry;
      const dirStops = savedDetour && savedDetour.stops.length >= 2
        ? savedDetour.stops
        : rawDir.stops;
      const dirDistanceKm = savedDetour ? savedDetour.totalDistanceKm : rawDir.totalDistanceKm;

      const scheduledDuration = Math.max(1, trip.arrivalMin - trip.departureMin);
      const rawElapsed = now - trip.departureMin;

      const reliabilityFactor = driver ? 0.65 + (driver.reliability / 100) * 0.5 : 0.72;
      const delaySensitivity = 1 / reliabilityFactor;

      const lineIncident = !savedDetour
        ? activeIncidents.find((inc) => inc.affectedLineIds.includes(line.id))
        : null;
      const baseTrafficDelay = Math.max(
        0,
        (traffic.factor - 1.0) * scheduledDuration * 0.14 * delaySensitivity
      );
      const progressEstimate = Math.min(1, rawElapsed / scheduledDuration);

      const detourExtraMin = savedDetour
        ? Math.max(1, savedDetour.totalMinutes - rawDir.totalMinutes)
        : 0;
      const incidentDelay = savedDetour
        ? detourExtraMin
        : blockingClosure
        ? blockingClosure.delayPenaltyMin
        : lineIncident
        ? lineIncident.delayPenaltyMin * Math.min(1, progressEstimate * 1.4)
        : 0;
      const effectiveDelayMin = Math.round(baseTrafficDelay + incidentDelay);

      const adjustedDuration = scheduledDuration + baseTrafficDelay + incidentDelay;
      let progress = Math.max(0, Math.min(1, rawElapsed / adjustedDuration));

      if (rawElapsed > adjustedDuration) continue;

      // If blocked by a closed street with NO detour yet, halt visually right before the closure zone!
      let haltedAtClosure = false;
      if (blockingClosure) {
        const hitIdx = dirGeometry.findIndex(
          (pt) =>
            distanceKm(pt[0], pt[1], blockingClosure.lat, blockingClosure.lon) * 1000 <=
            blockingClosure.radiusMeters * 1.05
        );
        if (hitIdx > 1) {
          const stopFrac = Math.max(0.05, (hitIdx - 1) / Math.max(1, dirGeometry.length - 1));
          if (progress >= stopFrac) {
            progress = stopFrac;
            haltedAtClosure = true;
          }
        }
      }

      const pos = interpolatePolylineByDistance(dirGeometry, progress);

      const inIncidentZone = !savedDetour && activeIncidents.some(
        (inc) => distanceKm(pos.lat, pos.lon, inc.lat, inc.lon) * 1000 <= inc.radiusMeters
      );

      const stopCount = dirStops.length;
      const nextStopIdx = Math.min(
        stopCount - 1,
        Math.max(1, Math.ceil(progress * (stopCount - 1)))
      );
      const nextStopEntry = dirStops[nextStopIdx];
      const nextStop = nextStopEntry ? stopsMap.get(nextStopEntry.stopId) : null;
      const stopFraction = nextStopIdx / Math.max(1, stopCount - 1) - progress;
      const atStop = !haltedAtClosure && Math.abs(stopFraction) < 0.018 && progress > 0.03 && progress < 0.97;
      const nextStopEtaMin = Math.max(0, Math.round(stopFraction * adjustedDuration));

      const demand = getDemandMultiplier(
        now,
        state.policies.ticketPrice,
        state.satisfaction,
        state.ridershipBoost
      );
      const activeMassBoost = activeIncidents
        .filter(
          (i) =>
            i.type === 'mass_event' &&
            (i.demandBoostFactor ?? 0) > 0 &&
            (distanceKm(pos.lat, pos.lon, i.lat, i.lon) * 1000 <= i.radiusMeters * 3 ||
              line.lineType === 'special' ||
              i.affectedLineIds.includes(line.id))
        )
        .reduce((acc, i) => acc + (i.demandBoostFactor ?? 0.35), 0);

      const archCurve = Math.sin(progress * Math.PI);
      const stopDemand = nextStop?.demand ?? 1.2;
      const occupancyRatio = Math.min(
        0.99,
        Math.max(0.1, archCurve * 0.54 * demand * stopDemand * (1 + activeMassBoost))
      );
      const passengers = Math.round(model.capacity * occupancyRatio);

      const avgRouteSpeed = (dirDistanceKm / Math.max(1, adjustedDuration)) * 60;
      const speedKmh = atStop || haltedAtClosure
        ? 0
        : Math.max(
            10,
            Math.min(
              model.maxSpeedKmh,
              Math.round(avgRouteSpeed * (inIncidentZone ? 0.35 : traffic.speedMultiplier) * 1.15)
            )
          );

      active.push({
        brigadeId: brigade.id,
        lineId: line.id,
        lineNumber: line.number,
        lineColor: line.color,
        directionId: rawDir.id,
        directionCode: rawDir.code,
        headsign: rawDir.headsign,
        tripId: trip.id,
        busId: bus.id,
        driverId: driver?.id ?? null,
        lat: pos.lat,
        lon: pos.lon,
        bearing: pos.bearing,
        speedKmh,
        progress,
        delayMin: effectiveDelayMin,
        passengers,
        capacity: model.capacity,
        nextStopName: nextStop?.name ?? rawDir.headsign,
        nextStopEtaMin,
        atStop,
        inIncidentZone,
        onDetour: Boolean(savedDetour),
        blockedNoDetour: Boolean(blockingClosure),
        currentSegmentIndex: pos.segIdx,
        statusText: haltedAtClosure
          ? 'Zablokowane — brak objazdu!'
          : savedDetour
          ? 'Na objeździe'
          : blockingClosure
          ? 'Brak wyznaczonego objazdu'
          : atStop
          ? 'Wymiana pasażerów'
          : inIncidentZone
          ? 'W strefie utrudnień'
          : effectiveDelayMin >= 5
          ? 'Opóźniony'
          : 'Planowo',
      });
    }
  }

  return active;
}

export function doesGeometryIntersectClosure(
  geometry: [number, number][],
  incident: ActiveIncident,
  radiusScale = 0.88
): boolean {
  const limitMeters = incident.radiusMeters * radiusScale;
  for (let i = 0; i < geometry.length; i++) {
    const pt = geometry[i];
    if (distanceKm(pt[0], pt[1], incident.lat, incident.lon) * 1000 <= limitMeters) {
      return true;
    }
  }
  return false;
}

export function isDirectionBlockedByIncident(
  dir: RouteDirection,
  incident: ActiveIncident
): boolean {
  if (dir.stops.some((s) => incident.affectedStopIds.includes(s.stopId))) {
    return true;
  }
  return doesGeometryIntersectClosure(dir.geometry, incident, 1.0);
}

export interface ClosureDetourRequirement {
  line: BusLine;
  direction: RouteDirection;
  hasDetour: boolean;
  detour?: DetourRoute;
}

export function getClosureRequirements(
  incident: ActiveIncident,
  lines: BusLine[]
): ClosureDetourRequirement[] {
  const reqs: ClosureDetourRequirement[] = [];
  for (const line of lines) {
    if (!line.active) continue;
    for (const dir of line.directions) {
      if (dir.stops.length < 2) continue;
      const blocked = isDirectionBlockedByIncident(dir, incident);
      const saved = incident.detours?.[line.id]?.[dir.id];
      if (blocked || saved) {
        reqs.push({
          line,
          direction: dir,
          hasDetour: Boolean(saved),
          detour: saved,
        });
      }
    }
  }
  return reqs;
}

function normalizeStreetName(raw?: string): string {
  return (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/^(ul\.|al\.|pl\.|os\.)\s*/i, '')
    .replace(/\s+/g, ' ');
}

function pointToSegmentDistanceMeters(
  lat: number,
  lon: number,
  a: [number, number],
  b: [number, number]
): number {
  const mPerDegLat = 111320;
  const mPerDegLon = 111320 * Math.cos((lat * Math.PI) / 180);
  const px = (lon - a[1]) * mPerDegLon;
  const py = (lat - a[0]) * mPerDegLat;
  const dx = (b[1] - a[1]) * mPerDegLon;
  const dy = (b[0] - a[0]) * mPerDegLat;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    return Math.hypot(px, py);
  }
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
  return Math.hypot(px - t * dx, py - t * dy);
}

/**
 * Returns ONLY stops lying directly on an actively closed street
 * (ignoring stops on nearby open streets, traffic jams, mass events, or tram breakdowns).
 */
export function getClosedStreetStopsMap(
  incidents: ActiveIncident[],
  stops: BusStop[]
): Map<string, string> {
  const result = new Map<string, string>();
  const stopsById = new Map(stops.map((s) => [s.id, s]));

  for (const inc of incidents) {
    if (inc.resolved) continue;
    if (inc.type !== 'street_closure' && !inc.requiresDetour) continue;

    const label = inc.streetName || inc.title;
    const isFallbackStreetName =
      !inc.streetName || inc.streetName.toLowerCase().startsWith('ul. w rejonie');
    const incStreetNorm = isFallbackStreetName ? '' : normalizeStreetName(inc.streetName);
    const segments = inc.blockedSegments ?? [];

    for (const stopId of inc.affectedStopIds) {
      const stop = stopsById.get(stopId);
      if (!stop) continue;

      const isAnchorStop = distanceKm(stop.lat, stop.lon, inc.lat, inc.lon) * 1000 <= 20;
      const stopStreetNorm = normalizeStreetName(stop.street);
      const matchesStreet =
        Boolean(incStreetNorm) && Boolean(stopStreetNorm) && stopStreetNorm === incStreetNorm;

      let nearBlockedSegment = false;
      if (segments.length > 0 && !matchesStreet && !isAnchorStop) {
        for (const seg of segments) {
          for (let i = 0; i < seg.length - 1; i++) {
            if (pointToSegmentDistanceMeters(stop.lat, stop.lon, seg[i], seg[i + 1]) <= 60) {
              nearBlockedSegment = true;
              break;
            }
          }
          if (nearBlockedSegment) break;
        }
      }

      if (
        isAnchorStop ||
        matchesStreet ||
        nearBlockedSegment ||
        (segments.length === 0 && !incStreetNorm)
      ) {
        result.set(stopId, label);
      }
    }
  }

  return result;
}

export function spawnStreetClosureIncident(
  state: GameState,
  reason?: StreetClosureReason
): ActiveIncident | null {
  if (state.stops.length < 3) return null;
  const reasons: StreetClosureReason[] = ['roadworks', 'sudden', 'event'];
  const chosenReason: StreetClosureReason =
    reason ?? reasons[Math.floor(Math.random() * reasons.length)];
  const template = STREET_CLOSURE_TEMPLATES[chosenReason];

  const activeLines = state.lines.filter(
    (l) => l.active && l.directions.some((d) => d.stops.length >= 3)
  );

  let stop: BusStop = state.stops[Math.floor(Math.random() * state.stops.length)];
  const blockedSegments: [number, number][][] = [];
  const radiusMeters = chosenReason === 'event' ? 420 : chosenReason === 'roadworks' ? 360 : 320;
  let affectedStopIds: string[] = [];

  if (activeLines.length > 0) {
    const chosenLine = activeLines[Math.floor(Math.random() * activeLines.length)];
    const validDirs = chosenLine.directions.filter((d) => d.stops.length >= 3);
    const chosenDir = validDirs[Math.floor(Math.random() * validDirs.length)];
    // Prefer an interior stop so player can actually route a detour around it!
    const pickIdx = 1 + Math.floor(Math.random() * Math.max(1, chosenDir.stops.length - 2));
    const entry = chosenDir.stops[pickIdx];
    stop = state.stops.find((s) => s.id === entry.stopId) ?? stop;

    // Slice actual road polyline segment passing through the closure zone
    if (chosenDir.geometry.length >= 2) {
      const seg: [number, number][] = [];
      for (const pt of chosenDir.geometry) {
        if (distanceKm(pt[0], pt[1], stop.lat, stop.lon) * 1000 <= radiusMeters * 1.15) {
          seg.push(pt);
        }
      }
      if (seg.length >= 2) {
        blockedSegments.push(seg);
      }
    }
  } else {
    // No lines yet: create a realistic closed street segment between stop and its nearest neighbor
    const nearest = [...state.stops]
      .filter((s) => s.id !== stop.id)
      .sort(
        (a, b) =>
          distanceKm(stop.lat, stop.lon, a.lat, a.lon) -
          distanceKm(stop.lat, stop.lon, b.lat, b.lon)
      )[0];
    if (nearest) {
      blockedSegments.push([
        [stop.lat, stop.lon],
        [nearest.lat, nearest.lon],
      ]);
    }
  }

  // Fallback segment if polyline was sparse
  if (blockedSegments.length === 0) {
    blockedSegments.push([
      [stop.lat - 0.002, stop.lon - 0.0025],
      [stop.lat + 0.002, stop.lon + 0.0025],
    ]);
  }

  // Mark ONLY stops directly on the closed street (street name match, anchor stop, or <=60m from blocked segment)
  const fallbackStreetName = !stop.street;
  const targetStreetNorm = (stop.street ?? '')
    .trim()
    .toLowerCase()
    .replace(/^(ul\.|al\.|pl\.|os\.)\s*/i, '')
    .replace(/\s+/g, ' ');
  affectedStopIds = state.stops
    .filter((s) => {
      const distM = distanceKm(stop.lat, stop.lon, s.lat, s.lon) * 1000;
      if (distM > radiusMeters * 0.92) return false;
      if (s.id === stop.id || distM <= 20) return true;
      const sStreetNorm = (s.street ?? '')
        .trim()
        .toLowerCase()
        .replace(/^(ul\.|al\.|pl\.|os\.)\s*/i, '')
        .replace(/\s+/g, ' ');
      if (!fallbackStreetName && sStreetNorm && sStreetNorm === targetStreetNorm) return true;
      for (const seg of blockedSegments) {
        for (let i = 0; i < seg.length - 1; i++) {
          if (pointToSegmentDistanceMeters(s.lat, s.lon, seg[i], seg[i + 1]) <= 60) {
            return true;
          }
        }
      }
      return false;
    })
    .map((s) => s.id);
  if (!affectedStopIds.includes(stop.id)) {
    affectedStopIds.push(stop.id);
  }

  const affectedLineIds = new Set<string>();
  for (const l of state.lines) {
    if (!l.active) continue;
    for (const d of l.directions) {
      const stopsHit = d.stops.some((e) => affectedStopIds.includes(e.stopId));
      const geoHit = d.geometry.some(
        (pt) => distanceKm(pt[0], pt[1], stop.lat, stop.lon) * 1000 <= radiusMeters
      );
      if (stopsHit || geoHit) {
        affectedLineIds.add(l.id);
      }
    }
  }

  return {
    id: `cls-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'street_closure',
    severity: template.severity,
    title: template.title,
    description: template.description,
    streetName: stop.street || `ul. w rejonie ${stop.name}`,
    lat: stop.lat,
    lon: stop.lon,
    radiusMeters,
    affectedLineIds: Array.from(affectedLineIds),
    affectedStopIds,
    delayPenaltyMin: template.delayPenaltyMin,
    speedMultiplier: template.speedMultiplier,
    startedAtDay: state.day,
    startedAtMin: Math.floor(state.timeMinutes),
    durationMinutes: template.durationMinutes,
    resolved: false,
    announced: false,
    requiresDetour: true,
    closureReason: chosenReason,
    blockedSegments,
    detours: {},
  };
}

export function spawnMassEventIncident(state: GameState): ActiveIncident | null {
  if (state.stops.length < 3) return null;
  const venues = [
    {
      title: 'Koncert w Spodku (Katowice)',
      description: 'Tłumy fanów zmierzają pod Spodek. Duży skok popytu — warto uruchomić kursy specjalne lub dodatkowe brygady.',
      streetName: 'al. Korfantego / Rondo Ziętka',
      lat: 50.2661,
      lon: 19.0254,
      boost: 0.65,
    },
    {
      title: 'Mecz na Stadionie Śląskim (Chorzów)',
      description: 'Dziesiątki tysięcy kibiców dojeżdżają na Stadion Śląski. Zapewnij wzmocnienie komunikacji w kierunku Chorzowa.',
      streetName: 'ul. Katowicka / Park Śląski',
      lat: 50.2882,
      lon: 18.9726,
      boost: 0.8,
    },
    {
      title: 'Festiwal w Parku Śląskim',
      description: 'Duże wydarzenie plenerowe w Parku Śląskim zwiększa obciążenie pobliskich linii autobusowych.',
      streetName: 'al. Różana / Park Śląski',
      lat: 50.2815,
      lon: 18.985,
      boost: 0.55,
    },
    {
      title: 'Gala w Arenie Gliwice',
      description: 'Wieczorne wydarzenie masowe w Gliwicach generuje wzmożony ruch pasażerski.',
      streetName: 'ul. Akademicka / Arena Gliwice',
      lat: 50.2837,
      lon: 18.6852,
      boost: 0.6,
    },
  ];
  const venue = venues[Math.floor(Math.random() * venues.length)];
  const nearbyStopIds = state.stops
    .filter((s) => distanceKm(s.lat, s.lon, venue.lat, venue.lon) <= 1.8)
    .slice(0, 8)
    .map((s) => s.id);
  const affectedLineIds = state.lines
    .filter((l) =>
      l.directions.some((d) => d.stops.some((e) => nearbyStopIds.includes(e.stopId)))
    )
    .map((l) => l.id);

  return {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'mass_event',
    severity: 'medium',
    title: venue.title,
    description: venue.description,
    streetName: venue.streetName,
    lat: venue.lat,
    lon: venue.lon,
    radiusMeters: 620,
    affectedLineIds,
    affectedStopIds: nearbyStopIds,
    delayPenaltyMin: 3,
    speedMultiplier: 0.82,
    startedAtDay: state.day,
    startedAtMin: Math.floor(state.timeMinutes),
    durationMinutes: 180,
    resolved: false,
    announced: false,
    demandBoostFactor: venue.boost,
    suggestedLinePrefix: 'S',
  };
}

export function spawnReplacementBusIncident(state: GameState): ActiveIncident | null {
  if (state.stops.length < 3) return null;
  const corridors = [
    {
      title: 'Awaria sieci tramwajowej — Centrum Katowic',
      description: 'Wstrzymany ruch tramwajów. Zalecane pilne uruchomienie autobusowej komunikacji zastępczej (linia Z).',
      streetName: 'ul. 3 Maja / Rynek / Zawodzie',
      lat: 50.2588,
      lon: 19.0216,
    },
    {
      title: 'Wykolejenie tramwaju — Bytom / Chorzów',
      description: 'Przerwa w ruchu tramwajowym na głównej trasie. Uruchom komunikację zastępczą Z dla pasażerów.',
      streetName: 'ul. Katowicka / pl. Sikorskiego',
      lat: 50.347,
      lon: 18.923,
    },
    {
      title: 'Zerwana sieć trakcyjna — Sosnowiec',
      description: 'Awarie zasilania w Sosnowcu. Podstaw autobusy zastępcze linii Z na wyłączonym odcinku.',
      streetName: 'ul. 3 Maja / Dworzec PKP',
      lat: 50.2797,
      lon: 19.1277,
    },
  ];
  const cor = corridors[Math.floor(Math.random() * corridors.length)];
  const nearbyStopIds = state.stops
    .filter((s) => distanceKm(s.lat, s.lon, cor.lat, cor.lon) <= 1.6)
    .slice(0, 8)
    .map((s) => s.id);
  const affectedLineIds = state.lines
    .filter((l) =>
      l.directions.some((d) => d.stops.some((e) => nearbyStopIds.includes(e.stopId)))
    )
    .map((l) => l.id);

  return {
    id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'replacement_bus',
    severity: 'high',
    title: cor.title,
    description: cor.description,
    streetName: cor.streetName,
    lat: cor.lat,
    lon: cor.lon,
    radiusMeters: 480,
    affectedLineIds,
    affectedStopIds: nearbyStopIds,
    delayPenaltyMin: 6,
    speedMultiplier: 0.72,
    startedAtDay: state.day,
    startedAtMin: Math.floor(state.timeMinutes),
    durationMinutes: 150,
    resolved: false,
    announced: false,
    suggestedLinePrefix: 'Z',
  };
}

export interface SipDepartureItem {
  id: string;
  lineNumber: string;
  lineColor: string;
  lineType: 'regular' | 'replacement' | 'special';
  headsign: string;
  scheduledMin: number;
  etaMin: number;
  delayMin: number;
  clockStr: string;
}

/**
 * Computes real-time upcoming departures for the SDIP / SIP electronic stop board.
 */
export function getStopDeparturesSip(
  stopId: string,
  state: GameState,
  maxItems = 6
): SipDepartureItem[] {
  const now = state.timeMinutes;
  const items: SipDepartureItem[] = [];
  const activeIncidents = state.incidents.filter((i) => !i.resolved);

  for (const line of state.lines) {
    if (!line.active) continue;
    const hasLineDelay = activeIncidents.some((i) => i.affectedLineIds.includes(line.id));
    for (const dir of line.directions) {
      const stopIdx = dir.stops.findIndex((s) => s.stopId === stopId);
      if (stopIdx < 0) continue;

      let offsetMin = 0;
      for (let i = 1; i <= stopIdx; i++) {
        offsetMin += dir.stops[i]?.segmentMinutes ?? 2;
      }

      for (const brig of line.brigades) {
        for (const trip of brig.trips) {
          if (trip.directionId !== dir.id) continue;
          const scheduled = trip.departureMin + offsetMin;
          const delay = hasLineDelay ? 3 : 0;
          const effective = scheduled + delay;
          const eta = effective - now;
          if (eta >= -1 && eta <= 180) {
            items.push({
              id: `${line.id}-${brig.id}-${trip.id}`,
              lineNumber: line.number,
              lineColor: line.color,
              lineType: line.lineType ?? 'regular',
              headsign: dir.headsign,
              scheduledMin: scheduled,
              etaMin: Math.max(0, Math.round(eta)),
              delayMin: delay,
              clockStr: formatClock(effective),
            });
          }
        }
      }
    }
  }

  items.sort((a, b) => a.etaMin - b.etaMin);
  return items.slice(0, maxItems);
}

export function spawnRandomIncident(state: GameState): ActiveIncident | null {
  if (state.stops.length < 3) return null;
  const roll = Math.random();
  // Mix street closures, mass events, and tram replacement bus emergencies!
  if (roll < 0.34) {
    return spawnStreetClosureIncident(state);
  }
  if (roll < 0.48) {
    return spawnMassEventIncident(state);
  }
  if (roll < 0.6) {
    return spawnReplacementBusIncident(state);
  }
  const template = INCIDENT_TEMPLATES[Math.floor(Math.random() * INCIDENT_TEMPLATES.length)];
  const activeLines = state.lines.filter((l) => l.active && l.directions.length > 0);
  const poolLines = activeLines.length > 0 ? activeLines : state.lines;

  let stop: BusStop = state.stops[Math.floor(Math.random() * state.stops.length)];
  let affectedStopIds: string[] = [stop.id];
  const affectedLineIds = new Set<string>();

  if (poolLines.length > 0) {
    const chosenLine = poolLines[Math.floor(Math.random() * poolLines.length)];
    const firstDir = chosenLine.directions[0];
    const stopEntries = firstDir?.stops ?? [];
    if (stopEntries.length > 0) {
      const chosenEntry =
        stopEntries.length > 2
          ? stopEntries[1 + Math.floor(Math.random() * (stopEntries.length - 2))]
          : stopEntries[0];
      stop = state.stops.find((s) => s.id === chosenEntry?.stopId) ?? stop;
      affectedStopIds = stopEntries.slice(0, 5).map((e) => e.stopId).filter(Boolean);
    }
    affectedLineIds.add(chosenLine.id);
    for (const l of state.lines) {
      if (l.directions.some((d) => d.stops.some((e) => e.stopId === stop.id))) {
        affectedLineIds.add(l.id);
      }
    }
  } else {
    // Pick nearby stops even before the user creates their first line
    const nearby = [...state.stops]
      .sort(
        (a, b) =>
          distanceKm(stop.lat, stop.lon, a.lat, a.lon) -
          distanceKm(stop.lat, stop.lon, b.lat, b.lon)
      )
      .slice(0, 4)
      .map((s) => s.id);
    affectedStopIds = nearby;
  }

  return {
    id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: template.type,
    severity: template.severity,
    title: template.title,
    description: template.description,
    streetName: stop.street || `rejon ${stop.name}`,
    lat: stop.lat,
    lon: stop.lon,
    radiusMeters: template.severity === 'high' ? 460 : template.severity === 'medium' ? 320 : 210,
    affectedLineIds: Array.from(affectedLineIds),
    affectedStopIds,
    delayPenaltyMin: template.delayPenaltyMin,
    speedMultiplier: template.speedMultiplier,
    startedAtDay: state.day,
    startedAtMin: Math.floor(state.timeMinutes),
    durationMinutes: template.durationMinutes,
    resolved: false,
    announced: false,
  };
}

export async function createInitialCityState(
  city: CityConfig,
  stops: BusStop[],
  difficulty: DifficultyMode,
  gtfsSource: string
): Promise<GameState> {
  const startingCash =
    difficulty === 'sandbox' ? 12000000 : difficulty === 'challenge' ? 780000 : 1450000;

  const starterBuses: OwnedBus[] = [
    {
      id: 'bus-1',
      fleetNumber: 'ZTM-101',
      modelId: 'std-diesel-12',
      condition: 96,
      cleanliness: 100,
      mileageKm: 18420,
      purchasedDay: 1,
      inMaintenanceUntilDay: null,
      fuelLevel: 90,
    },
    {
      id: 'bus-2',
      fleetNumber: 'ZTM-102',
      modelId: 'hybrid-12',
      condition: 98,
      cleanliness: 100,
      mileageKm: 9240,
      purchasedDay: 1,
      inMaintenanceUntilDay: null,
      fuelLevel: 94,
    },
    {
      id: 'bus-3',
      fleetNumber: 'ZTM-103',
      modelId: 'electric-12',
      condition: 100,
      cleanliness: 100,
      mileageKm: 4120,
      purchasedDay: 1,
      inMaintenanceUntilDay: null,
      fuelLevel: 96,
    },
  ];

  const starterDrivers: Driver[] = [
    {
      ...generateDriverCandidate('drv-1', 1),
      reliability: 86,
      stressResistance: 82,
      hasArticulatedLicense: true,
    },
    { ...generateDriverCandidate('drv-2', 1), reliability: 80, stressResistance: 84 },
    { ...generateDriverCandidate('drv-3', 1), reliability: 77, stressResistance: 76 },
  ];

  const candidatePool: Driver[] = Array.from({ length: 6 }, (_, i) =>
    generateDriverCandidate(`cand-${Date.now()}-${i}`)
  );

  // Start with ZERO lines — player builds their own network from scratch with the tutorial!
  return {
    initialized: true,
    city,
    gtfsSource,
    day: 1,
    timeMinutes: 7 * 60 + 30,
    cash: startingCash,
    loanBalance: 0,
    satisfaction: 75,
    reputation: 74,
    stops,
    lines: [],
    buses: starterBuses,
    drivers: starterDrivers,
    candidatePool,
    incidents: [],
    announcements: [],
    transactions: [
      {
        id: 'tx-init',
        day: 1,
        minute: 360,
        category: 'subsidy',
        description: `Kapitał startowy Transport GZM Manager — ${city.name}`,
        amount: startingCash,
      },
    ],
    dailyStats: [],
    policies: {
      ticketPrice: 4.4,
      maintenanceBudget: 'standard',
      driverBonusPercent: 5,
    },
    settings: { ...DEFAULT_SETTINGS },
    todayRevenue: 0,
    todayExpenses: 0,
    todayPassengers: 0,
    todayKm: 0,
    todayOnTimeSamples: 0,
    todayTotalSamples: 0,
    totalPassengersServed: 0,
    ridershipBoost: 0,
    ticketInspectorsCount: 0,
    todayFareFines: 0,
  };
}
