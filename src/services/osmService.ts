import { BusStop } from '../types/transit';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface RouteCalculationResult {
  geometry: [number, number][];
  segmentDistancesKm: number[];
  segmentMinutes: number[];
  totalDistanceKm: number;
  totalMinutes: number;
  routedViaOsrm: boolean;
}

export async function calculateRoadRoute(orderedStops: BusStop[]): Promise<RouteCalculationResult> {
  if (orderedStops.length < 2) {
    return {
      geometry: orderedStops.map((s) => [s.lat, s.lon]),
      segmentDistancesKm: orderedStops.map(() => 0),
      segmentMinutes: orderedStops.map(() => 0),
      totalDistanceKm: 0,
      totalMinutes: 0,
      routedViaOsrm: false,
    };
  }

  const coords = orderedStops.map((s) => `${s.lon.toFixed(6)},${s.lat.toFixed(6)}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error('OSRM unavailable');
    const json = (await res.json()) as {
      code: string;
      routes?: Array<{
        distance: number;
        duration: number;
        geometry: { coordinates: [number, number][] };
        legs: Array<{ distance: number; duration: number }>;
      }>;
    };
    const route = json.routes?.[0];
    if (json.code !== 'Ok' || !route) throw new Error('No route');

    const geometry: [number, number][] = route.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
    const segmentDistancesKm: number[] = [0];
    const segmentMinutes: number[] = [0];
    let totalKm = 0;
    let totalMin = 0;

    for (const leg of route.legs) {
      const km = Number((leg.distance / 1000).toFixed(2));
      const mins = Math.max(1, Math.round((leg.duration / 60) * 1.45 + 0.55));
      segmentDistancesKm.push(km);
      segmentMinutes.push(mins);
      totalKm += km;
      totalMin += mins;
    }

    return {
      geometry,
      segmentDistancesKm,
      segmentMinutes,
      totalDistanceKm: Number(totalKm.toFixed(2)),
      totalMinutes: totalMin,
      routedViaOsrm: true,
    };
  } catch {
    // Graceful interpolated polyline fallback with extra density for smooth 60 FPS driving
    const geometry: [number, number][] = [];
    const segmentDistancesKm: number[] = [0];
    const segmentMinutes: number[] = [0];
    let totalKm = 0;
    let totalMin = 0;

    for (let i = 0; i < orderedStops.length; i++) {
      const cur = orderedStops[i];
      if (i === 0) {
        geometry.push([cur.lat, cur.lon]);
        continue;
      }
      const prev = orderedStops[i - 1];
      const straightKm = haversineKm(prev.lat, prev.lon, cur.lat, cur.lon);
      const km = Number((straightKm * 1.28).toFixed(2));
      const mins = Math.max(2, Math.round(km * 3.1 + 0.6));
      segmentDistancesKm.push(km);
      segmentMinutes.push(mins);
      totalKm += km;
      totalMin += mins;

      const steps = 16;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        geometry.push([prev.lat + (cur.lat - prev.lat) * t, prev.lon + (cur.lon - prev.lon) * t]);
      }
    }

    return {
      geometry,
      segmentDistancesKm,
      segmentMinutes,
      totalDistanceKm: Number(totalKm.toFixed(2)),
      totalMinutes: totalMin,
      routedViaOsrm: false,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  return haversineKm(lat1, lon1, lat2, lon2);
}
