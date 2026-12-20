import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { ActiveBusState, ActiveIncident, BusLine, BusStop, GameSettings, GameState } from '../types/transit';
import { computeActiveBuses } from '../services/simulationEngine';

interface TransitMapProps {
  center: [number, number];
  zoom: number;
  stops: BusStop[];
  lines: BusLine[];
  activeBuses: ActiveBusState[];
  incidents: ActiveIncident[];
  settings: GameSettings;
  // Used for smooth 60 FPS requestAnimationFrame bus gliding!
  simStateRef?: React.MutableRefObject<GameState | null>;
  simPaused?: boolean;
  simSpeed?: number;
  highlightedLineId?: string | null;
  highlightedDirectionId?: string | null;
  editableStopIds?: string[];
  addStopMode?: boolean;
  onStopClick?: (stop: BusStop) => void;
  onBusClick?: (bus: ActiveBusState) => void;
  onMapClick?: (lat: number, lon: number) => void;
  focusTarget?: { lat: number; lon: number; zoom?: number; seq: number } | null;
  showAllStops?: boolean;
  detourPreviewGeometry?: [number, number][] | null;
  detourOriginalGeometry?: [number, number][] | null;
  detourClosedStopIds?: string[];
  detourPreviewValid?: boolean;
}

function getMarkerDims(size: GameSettings['busMarkerSize']): { w: number; h: number; font: number; pad: string } {
  if (size === 'sm') return { w: 40, h: 20, font: 10, pad: '2px 5px' };
  if (size === 'lg') return { w: 54, h: 26, font: 12, pad: '3px 8px' };
  return { w: 46, h: 22, font: 11, pad: '2px 6px' };
}

function buildBusHtml(bus: ActiveBusState, size: GameSettings['busMarkerSize']): string {
  const dims = getMarkerDims(size);
  const borderColor = bus.blockedNoDetour
    ? '#EF4444'
    : bus.onDetour
    ? '#38BDF8'
    : bus.inIncidentZone
    ? '#EF4444'
    : bus.delayMin >= 5
    ? '#F59E0B'
    : '#0A0C10';
  const textColor = bus.lineColor.toUpperCase() === '#F5B700' ? '#0A0C10' : '#FFFFFF';
  const statusTag = bus.blockedNoDetour
    ? `<span style="margin-left:3px;font-size:9px;background:#EF4444;color:#fff;padding:0 3px;border-radius:3px">STOP</span>`
    : bus.onDetour
    ? `<span style="margin-left:3px;font-size:9px;background:#0284C7;color:#fff;padding:0 3px;border-radius:3px">OBJ</span>`
    : bus.delayMin >= 4
    ? `<span style="margin-left:3px;font-size:9px;opacity:0.9">+${bus.delayMin}</span>`
    : '';

  return (
    `<div class="gzm-bus-badge" style="display:inline-flex;align-items:center;justify-content:center;` +
    `padding:${dims.pad};border-radius:6px;background:${bus.lineColor};border:2px solid ${borderColor};` +
    `box-shadow:0 4px 12px rgba(0,0,0,0.48);color:${textColor};font-family:'JetBrains Mono',monospace;` +
    `font-size:${dims.font}px;font-weight:800;white-space:nowrap;line-height:1.15;">` +
    `${bus.lineNumber}<span style="opacity:0.75;font-size:9px;margin-left:2px">${bus.directionCode}</span>${statusTag}` +
    `</div>`
  );
}

export const TransitMap: React.FC<TransitMapProps> = ({
  center,
  zoom,
  stops,
  lines,
  activeBuses,
  incidents,
  settings,
  simStateRef,
  simPaused = false,
  simSpeed = 5,
  highlightedLineId = null,
  highlightedDirectionId = null,
  editableStopIds = [],
  addStopMode = false,
  onStopClick,
  onBusClick,
  onMapClick,
  focusTarget = null,
  showAllStops = true,
  detourPreviewGeometry = null,
  detourOriginalGeometry = null,
  detourClosedStopIds = [],
  detourPreviewValid = true,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const linesLayerRef = useRef<L.LayerGroup | null>(null);
  const detourLayerRef = useRef<L.LayerGroup | null>(null);
  const stopsLayerRef = useRef<L.LayerGroup | null>(null);
  const stopCanvasRendererRef = useRef<L.Canvas | null>(null);
  const incidentsLayerRef = useRef<L.LayerGroup | null>(null);
  const busesLayerRef = useRef<L.LayerGroup | null>(null);
  const [viewTick, setViewTick] = React.useState(0);

  // Persistent bus markers for silky 60 FPS setLatLng() updates (zero flickering!)
  const busMarkersRef = useRef<Map<string, { marker: L.Marker; lastSig: string; bus: ActiveBusState }>>(
    new Map()
  );

  // Live refs for event callbacks and RAF loop
  const onStopClickRef = useRef(onStopClick);
  const onBusClickRef = useRef(onBusClick);
  const onMapClickRef = useRef(onMapClick);
  const simPausedRef = useRef(simPaused);
  const simSpeedRef = useRef(simSpeed);
  const settingsRef = useRef(settings);
  const virtualTimeRef = useRef<number | null>(null);
  const lastSyncTimeRef = useRef<number>(0);

  onStopClickRef.current = onStopClick;
  onBusClickRef.current = onBusClick;
  onMapClickRef.current = onMapClick;
  simPausedRef.current = simPaused;
  simSpeedRef.current = simSpeed;
  settingsRef.current = settings;

  // Initialize Leaflet map with ONLY "OSM Klasyczna" + ResizeObserver fix
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center,
      zoom,
      zoomControl: true,
      preferCanvas: false,
      fadeAnimation: true,
      zoomAnimation: true,
    });

    // ONLY OSM Klasyczna as requested!
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      crossOrigin: true,
    }).addTo(map);

    // Custom panes guarantee click priority: stops ALWAYS sit above incident zones, closed streets, and route lines!
    const linesPane = map.createPane('gzmLinesPane');
    linesPane.style.zIndex = '410';
    const incidentsPane = map.createPane('gzmIncidentsPane');
    incidentsPane.style.zIndex = '420';
    const stopsPane = map.createPane('gzmStopsPane');
    stopsPane.style.zIndex = '440';
    const incidentMarkersPane = map.createPane('gzmIncidentMarkersPane');
    incidentMarkersPane.style.zIndex = '450';

    stopCanvasRendererRef.current = L.canvas({ pane: 'gzmStopsPane', padding: 0.4 });
    linesLayerRef.current = L.layerGroup().addTo(map);
    detourLayerRef.current = L.layerGroup().addTo(map);
    incidentsLayerRef.current = L.layerGroup().addTo(map);
    stopsLayerRef.current = L.layerGroup().addTo(map);
    busesLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapClickRef.current?.(e.latlng.lat, e.latlng.lng);
    });

    // Re-render visible GTFS stops inside current viewport whenever user pans/zooms
    const triggerViewportStops = () => setViewTick((t) => t + 1);
    map.on('moveend zoomend', triggerViewportStops);

    mapRef.current = map;

    const invalidate = () => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ animate: false });
        setViewTick((t) => t + 1);
      }
    };
    const t1 = window.setTimeout(invalidate, 80);
    const t2 = window.setTimeout(invalidate, 320);
    const ro = new ResizeObserver(() => invalidate());
    ro.observe(el);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      map.off('moveend zoomend', triggerViewportStops);
      ro.disconnect();
      busMarkersRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Re-center when switching GZM starting hub
  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView(center, zoom, { animate: false });
    window.setTimeout(() => mapRef.current?.invalidateSize(), 60);
  }, [center[0], center[1]]);

  // Brightness variable on map container
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.style.setProperty('--osm-brightness', String(settings.mapBrightness / 100));
    }
  }, [settings.mapBrightness]);

  // Cursor style for adding custom stops
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.style.cursor = addStopMode ? 'crosshair' : '';
    }
  }, [addStopMode]);

  // Pan/zoom focus trigger
  useEffect(() => {
    if (!focusTarget || !mapRef.current) return;
    mapRef.current.flyTo([focusTarget.lat, focusTarget.lon], focusTarget.zoom ?? 15, {
      duration: settings.animationsEnabled ? 0.65 : 0,
    });
  }, [focusTarget, settings.animationsEnabled]);

  // Stable content signatures so 250ms simulation ticks never wipe open stop tooltips or redraw unchanged layers!
  const editableStopIdsKey = editableStopIds.join('\u001f');
  const detourClosedStopIdsKey = detourClosedStopIds.join('\u001f');
  const linesKey = React.useMemo(
    () =>
      lines
        .map((l) => {
          const dirs = l.directions
            .map(
              (d) =>
                `${d.id}:${d.code}:${d.name}:${d.totalDistanceKm}:${d.totalMinutes}:${d.geometry.length}:${d.stops
                  .map((s) => s.stopId)
                  .join(',')}`
            )
            .join(';');
          return `${l.id}:${l.number}:${l.color}:${l.active ? 1 : 0}:${dirs}`;
        })
        .join('|'),
    [lines]
  );
  const incidentsKey = React.useMemo(
    () =>
      incidents
        .filter((i) => !i.resolved)
        .map(
          (i) =>
            `${i.id}:${i.lat}:${i.lon}:${i.radiusMeters}:${i.severity}:${i.requiresDetour ? 1 : 0}:${i.title}:${i.streetName}:${i.delayPenaltyMin}:${i.blockedSegments?.length ?? 0}`
        )
        .join('|'),
    [incidents]
  );
  const detoursKey = React.useMemo(() => {
    const saved = incidents
      .filter((i) => !i.resolved && i.detours)
      .map((i) => {
        const entries = Object.entries(i.detours ?? {})
          .map(([lid, dirs]) =>
            Object.entries(dirs)
              .map(([did, d]) => `${lid}/${did}:${d.geometry.length}:${d.totalDistanceKm}:${d.totalMinutes}`)
              .join(',')
          )
          .join(';');
        return `${i.id}[${entries}]`;
      })
      .join('|');
    const prevStart = detourPreviewGeometry?.[0]?.join(',') ?? '';
    const prevEnd = detourPreviewGeometry?.[detourPreviewGeometry.length - 1]?.join(',') ?? '';
    const origLen = detourOriginalGeometry?.length ?? 0;
    return `${saved}#${detourPreviewGeometry?.length ?? 0}:${prevStart}:${prevEnd}#${origLen}#${detourPreviewValid ? 1 : 0}`;
  }, [incidents, detourPreviewGeometry, detourOriginalGeometry, detourPreviewValid]);
  const isEditingStops = editableStopIdsKey.length > 0 || Boolean(highlightedLineId);

  // Render line routes
  useEffect(() => {
    const layer = linesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const line of lines) {
      if (!line.active && line.id !== highlightedLineId) continue;
      const isLineHighlighted = !highlightedLineId || line.id === highlightedLineId;

      for (const dir of line.directions) {
        if (dir.geometry.length < 2) continue;
        const isDirHighlighted =
          !highlightedDirectionId || dir.id === highlightedDirectionId;
        const emphasized = isLineHighlighted && isDirHighlighted;

        if (emphasized) {
          L.polyline(dir.geometry, {
            pane: 'gzmLinesPane',
            color: '#0A0C10',
            weight: highlightedDirectionId === dir.id ? 8.5 : 6.5,
            opacity: 0.65,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
          }).addTo(layer);
        }

        const polyline = L.polyline(dir.geometry, {
          pane: 'gzmLinesPane',
          color: line.color,
          weight: emphasized ? (highlightedDirectionId === dir.id ? 5.5 : 4) : 2.5,
          opacity: emphasized ? 0.95 : 0.25,
          dashArray: dir.code === 'B' ? '9, 7' : undefined,
          lineCap: 'round',
          lineJoin: 'round',
          interactive: !isEditingStops,
        });

        if (!isEditingStops) {
          polyline.bindTooltip(
            `<div style="font-size:12px;font-weight:700">Linia ${line.number} · Kierunek ${dir.code}</div>` +
              `<div style="font-size:11px;color:#cbd5e1">${dir.name} (${dir.totalDistanceKm} km · ${dir.totalMinutes} min)</div>`,
            { sticky: true }
          );
        }
        polyline.addTo(layer);
      }
    }
  }, [linesKey, highlightedLineId, highlightedDirectionId, isEditingStops]);

  // Render saved detours & live detour editor preview
  useEffect(() => {
    const layer = detourLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    // Active saved detours across lines
    for (const inc of incidents) {
      if (inc.resolved || !inc.detours) continue;
      for (const line of lines) {
        const lineDetours = inc.detours[line.id];
        if (!lineDetours) continue;
        for (const dir of line.directions) {
          const det = lineDetours[dir.id];
          if (!det || det.geometry.length < 2) continue;
          L.polyline(det.geometry, {
            pane: 'gzmLinesPane',
            color: '#050608',
            weight: 8,
            opacity: 0.72,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
          }).addTo(layer);
          const poly = L.polyline(det.geometry, {
            pane: 'gzmLinesPane',
            color: '#38BDF8',
            weight: 4.5,
            opacity: 0.96,
            dashArray: '10, 6',
            lineCap: 'round',
            lineJoin: 'round',
            interactive: !isEditingStops,
          });
          if (!isEditingStops) {
            poly.bindTooltip(
              `<div style="font-size:12px;font-weight:700;color:#38BDF8">Objazd · Linia ${line.number} (Kier. ${dir.code})</div>` +
                `<div style="font-size:11px;color:#cbd5e1">${det.totalDistanceKm} km · ${det.totalMinutes} min</div>`,
              { sticky: true }
            );
          }
          poly.addTo(layer);
        }
      }
    }

    // Live editor preview: dimmed red original route + glowing active detour preview
    if (detourOriginalGeometry && detourOriginalGeometry.length >= 2) {
      L.polyline(detourOriginalGeometry, {
        pane: 'gzmLinesPane',
        color: '#EF4444',
        weight: 4,
        opacity: 0.45,
        dashArray: '6, 8',
        interactive: false,
      }).addTo(layer);
    }

    if (detourPreviewGeometry && detourPreviewGeometry.length >= 2) {
      L.polyline(detourPreviewGeometry, {
        pane: 'gzmLinesPane',
        color: '#050608',
        weight: 9,
        opacity: 0.78,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      }).addTo(layer);
      L.polyline(detourPreviewGeometry, {
        pane: 'gzmLinesPane',
        color: detourPreviewValid ? '#38BDF8' : '#F97316',
        weight: 5.5,
        opacity: 1,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      }).addTo(layer);
    }
  }, [detoursKey, linesKey, isEditingStops]);

  // Render incident zones & blocked street segments (ALWAYS non-blocking for stop clicks!)
  useEffect(() => {
    const layer = incidentsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!settings.showIncidentZones) return;

    for (const inc of incidents) {
      if (inc.resolved) continue;
      const color =
        inc.severity === 'high' ? '#EF4444' : inc.severity === 'medium' ? '#F5B700' : '#3B82F6';

      L.circle([inc.lat, inc.lon], {
        pane: 'gzmIncidentsPane',
        radius: inc.radiusMeters,
        color,
        weight: inc.requiresDetour ? 2.5 : 2,
        opacity: 0.9,
        fillColor: color,
        fillOpacity: inc.requiresDetour ? 0.22 : 0.16,
        dashArray: '6, 5',
        interactive: false,
      }).addTo(layer);

      // Draw exact closed street segments for street_closure events
      if (inc.blockedSegments && inc.blockedSegments.length > 0) {
        for (const seg of inc.blockedSegments) {
          if (seg.length < 2) continue;
          L.polyline(seg, {
            pane: 'gzmIncidentsPane',
            color: '#050608',
            weight: 10,
            opacity: 0.85,
            lineCap: 'round',
            interactive: false,
          }).addTo(layer);
          const blockedPoly = L.polyline(seg, {
            pane: 'gzmIncidentsPane',
            color: '#EF4444',
            weight: 6,
            opacity: 1,
            dashArray: '10, 8',
            lineCap: 'round',
            interactive: !isEditingStops,
          });
          if (!isEditingStops) {
            blockedPoly.bindTooltip(
              `<div style="font-size:12px;font-weight:700;color:#EF4444">Zamknięty odcinek</div>` +
                `<div style="font-size:11px;color:#cbd5e1">${inc.title} · ${inc.streetName}</div>`,
              { sticky: true }
            );
          }
          blockedPoly.addTo(layer);
        }
      }

      const icon = L.divIcon({
        className: 'custom-incident-icon',
        html:
          `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;color:${color}">` +
          `<div class="incident-pulse-ring"></div>` +
          `<div style="width:26px;height:26px;border-radius:9999px;background:${color};border:2px solid #0A0C10;` +
          `box-shadow:0 3px 12px rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;` +
          `color:#0A0C10;font-size:14px;font-weight:900;">${inc.requiresDetour ? '✕' : '!'}</div></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([inc.lat, inc.lon], {
        pane: 'gzmIncidentMarkersPane',
        icon,
        zIndexOffset: 200,
        interactive: !isEditingStops,
      });
      if (!isEditingStops) {
        marker.bindTooltip(
          `<div style="font-size:12px;font-weight:700;color:${color}">${inc.title}</div>` +
            `<div style="font-size:11px;color:#cbd5e1">${inc.streetName} · ${inc.requiresDetour ? 'Wymaga wyznaczenia objazdu' : `opóźn. +${inc.delayPenaltyMin} min`}</div>`,
          { direction: 'top', offset: [0, -14] }
        );
      }
      marker.addTo(layer);
    }
  }, [incidentsKey, settings.showIncidentZones, isEditingStops]);

  // Render ALL GZM GTFS bus stops inside the visible viewport via fast Canvas renderer!
  useEffect(() => {
    const layer = stopsLayerRef.current;
    const map = mapRef.current;
    const canvasRenderer = stopCanvasRendererRef.current;
    if (!layer || !map || !canvasRenderer) return;
    layer.clearLayers();

    const editableIndexMap = new Map<string, number>();
    const currentEditableIds = editableStopIdsKey ? editableStopIdsKey.split('\u001f') : [];
    currentEditableIds.forEach((id, idx) => editableIndexMap.set(id, idx + 1));
    const currentClosedIds = detourClosedStopIdsKey ? detourClosedStopIdsKey.split('\u001f') : [];
    const closedStopSet = new Set(currentClosedIds);
    const hasDetourPreview = detourPreviewGeometry !== null;

    const usedStopIds = new Set<string>();
    for (const l of lines) {
      if (!l.active) continue;
      for (const d of l.directions) {
        for (const s of d.stops) usedStopIds.add(s.stopId);
      }
    }

    const bounds = map.getBounds().pad(0.25);
    const currentZoom = map.getZoom();

    // Filter stops in visible viewport (always include editable, closed & active-line stops!)
    const visibleStops: BusStop[] = [];
    for (const stop of stops) {
      const orderNum = editableIndexMap.get(stop.id);
      const isUsed = usedStopIds.has(stop.id);
      const isClosed = closedStopSet.has(stop.id);
      if (orderNum !== undefined || isUsed || isClosed) {
        visibleStops.push(stop);
        continue;
      }
      if (!showAllStops) continue;
      if (bounds.contains([stop.lat, stop.lon])) {
        visibleStops.push(stop);
      }
    }

    // At very wide zoom levels, if thousands of stops sit inside the viewport,
    // use light uniform sampling so the map stays responsive while covering EVERY district.
    const maxUnselected = currentZoom >= 13 ? 1600 : currentZoom >= 11 ? 900 : 500;
    const stride =
      visibleStops.length > maxUnselected
        ? Math.ceil(visibleStops.length / maxUnselected)
        : 1;

    for (let i = 0; i < visibleStops.length; i++) {
      const stop = visibleStops[i];
      const orderNum = editableIndexMap.get(stop.id);
      const isUsed = usedStopIds.has(stop.id);
      const isClosed = closedStopSet.has(stop.id);

      if (orderNum === undefined && !isUsed && !isClosed && !stop.isCustom && i % stride !== 0) {
        continue;
      }

      if (isClosed && orderNum === undefined) {
        const icon = L.divIcon({
          className: 'closed-stop-pin',
          html: `<div style="min-width:22px;height:22px;border-radius:9999px;background:#EF4444;color:#FFFFFF;border:2px solid #0A0C10;box-shadow:0 3px 10px rgba(0,0,0,0.55);font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;">✕</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        const m = L.marker([stop.lat, stop.lon], { icon, zIndexOffset: 430 });
        m.bindTooltip(
          `<div style="font-size:12px;font-weight:700;color:#EF4444">Zamknięty: ${stop.name}</div>` +
            `<div style="font-size:11px;color:#cbd5e1">Przystanek w strefie zamknięcia ulicy</div>`,
          { direction: 'top', offset: [0, -14] }
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onStopClickRef.current?.(stop);
        });
        m.addTo(layer);
      } else if (orderNum !== undefined) {
        const pinBg = isClosed ? '#EF4444' : hasDetourPreview ? '#38BDF8' : '#F5B700';
        const icon = L.divIcon({
          className: 'editable-stop-pin',
          html: `<div style="min-width:24px;height:24px;padding:0 5px;border-radius:9999px;background:${pinBg};color:#0A0C10;border:2px solid #0A0C10;box-shadow:0 3px 10px rgba(0,0,0,0.45);font-size:11px;font-weight:800;font-family:'JetBrains Mono',monospace;display:flex;align-items:center;justify-content:center;">${orderNum}</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });
        const m = L.marker([stop.lat, stop.lon], { icon, zIndexOffset: 420 });
        m.bindTooltip(
          `<div style="font-size:12px;font-weight:700">${orderNum}. ${stop.name}${isClosed ? ' (w strefie zamknięcia!)' : ''}</div>`,
          { direction: 'top', offset: [0, -14] }
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onStopClickRef.current?.(stop);
        });
        m.addTo(layer);
      } else {
        const radius = isUsed ? 6.5 : currentZoom >= 14 ? 5.5 : currentZoom >= 12 ? 4.5 : 3.5;
        const marker = L.circleMarker([stop.lat, stop.lon], {
          pane: 'gzmStopsPane',
          renderer: canvasRenderer,
          radius,
          fillColor: stop.isCustom ? '#10B981' : isUsed ? '#F5B700' : '#0A0C10',
          color: stop.isCustom ? '#0A0C10' : isUsed ? '#0A0C10' : '#F5B700',
          weight: isUsed ? 2.2 : 1.5,
          fillOpacity: 1,
        });
        const codeTag = stop.stopCode ? ` · [${stop.stopCode}]` : '';
        const cityTag = stop.cityName ? `${stop.cityName} · ` : '';
        marker.bindTooltip(
          `<div style="font-size:12px;font-weight:700">${stop.name}</div>` +
            `<div style="font-size:11px;color:#cbd5e1">${cityTag}${stop.street ?? 'GTFS GZM'}${codeTag}</div>`,
          {
            direction: 'top',
            offset: [0, -10],
            permanent: settings.showStopLabels && isUsed,
          }
        );
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onStopClickRef.current?.(stop);
        });
        marker.addTo(layer);
      }
    }
  }, [stops, linesKey, editableStopIdsKey, detourClosedStopIdsKey, detourPreviewGeometry !== null, showAllStops, settings.showStopLabels, viewTick]);

  // Helper to upsert persistent bus markers cleanly via setLatLng()
  const syncBusMarkers = (buses: ActiveBusState[]) => {
    const layer = busesLayerRef.current;
    if (!layer) return;

    const currentSize = settingsRef.current.busMarkerSize;
    const dims = getMarkerDims(currentSize);
    const aliveIds = new Set<string>();

    for (const bus of buses) {
      const id = `${bus.brigadeId}`;
      aliveIds.add(id);
      const visualSig = `${bus.lineNumber}|${bus.directionCode}|${bus.lineColor}|${bus.delayMin >= 4 ? bus.delayMin : 0}|${bus.inIncidentZone}|${bus.onDetour ? 1 : 0}|${bus.blockedNoDetour ? 1 : 0}|${currentSize}`;

      const existing = busMarkersRef.current.get(id);
      if (existing) {
        // Silky-smooth position update without destroying DOM!
        existing.marker.setLatLng([bus.lat, bus.lon]);
        existing.bus = bus;
        if (existing.lastSig !== visualSig) {
          existing.lastSig = visualSig;
          existing.marker.setIcon(
            L.divIcon({
              className: 'gzm-bus-marker-root',
              html: buildBusHtml(bus, currentSize),
              iconSize: [dims.w, dims.h],
              iconAnchor: [dims.w / 2, dims.h / 2],
            })
          );
          existing.marker.setTooltipContent(
            `<div style="font-size:12px;font-weight:700">Linia ${bus.lineNumber} (${bus.directionCode}) → ${bus.headsign}</div>` +
              `<div style="font-size:11px;color:#cbd5e1">${bus.statusText} · ${bus.speedKmh} km/h · ${bus.passengers}/${bus.capacity} pas. · ${bus.delayMin > 0 ? `+${bus.delayMin} min` : 'Planowo'}</div>`
          );
        }
      } else {
        const icon = L.divIcon({
          className: 'gzm-bus-marker-root',
          html: buildBusHtml(bus, currentSize),
          iconSize: [dims.w, dims.h],
          iconAnchor: [dims.w / 2, dims.h / 2],
        });
        const marker = L.marker([bus.lat, bus.lon], { icon, zIndexOffset: 750 });
        marker.bindTooltip(
          `<div style="font-size:12px;font-weight:700">Linia ${bus.lineNumber} (${bus.directionCode}) → ${bus.headsign}</div>` +
            `<div style="font-size:11px;color:#cbd5e1">${bus.statusText} · ${bus.speedKmh} km/h · ${bus.passengers}/${bus.capacity} pas. · ${bus.delayMin > 0 ? `+${bus.delayMin} min` : 'Planowo'}</div>`,
          { direction: 'top', offset: [0, -12] }
        );
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          const latest = busMarkersRef.current.get(id)?.bus ?? bus;
          onBusClickRef.current?.(latest);
        });
        marker.addTo(layer);
        busMarkersRef.current.set(id, { marker, lastSig: visualSig, bus });
      }
    }

    // Remove buses that finished their trip
    for (const [id, entry] of busMarkersRef.current.entries()) {
      if (!aliveIds.has(id)) {
        layer.removeLayer(entry.marker);
        busMarkersRef.current.delete(id);
      }
    }
  };

  // Fallback sync when RAF smooth mode is disabled or when lines/buses update
  useEffect(() => {
    if (!simStateRef || !settings.smoothFps) {
      syncBusMarkers(activeBuses);
    } else if (simStateRef.current) {
      virtualTimeRef.current = simStateRef.current.timeMinutes;
      lastSyncTimeRef.current = performance.now();
      syncBusMarkers(computeActiveBuses(simStateRef.current, virtualTimeRef.current));
    }
  }, [activeBuses, settings.smoothFps, settings.busMarkerSize]);

  // TRUE 60 FPS smooth gliding loop via requestAnimationFrame!
  useEffect(() => {
    if (!simStateRef || !settings.smoothFps) return;

    let rafId = 0;
    let prevTs = performance.now();

    const frame = (nowTs: number) => {
      const dtSec = Math.min(0.1, (nowTs - prevTs) / 1000);
      prevTs = nowTs;

      const gs = simStateRef.current;
      if (gs) {
        if (virtualTimeRef.current === null || Math.abs(virtualTimeRef.current - gs.timeMinutes) > 1.5) {
          virtualTimeRef.current = gs.timeMinutes;
        } else if (!simPausedRef.current) {
          // Advance seamlessly in lockstep with game clock speed (1x = 1 game min per real sec)
          virtualTimeRef.current += dtSec * simSpeedRef.current;
        }
        const liveBuses = computeActiveBuses(gs, virtualTimeRef.current);
        syncBusMarkers(liveBuses);
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [simStateRef, settings.smoothFps]);

  return (
    <div className="relative w-full h-full bg-[#0d1117]">
      <div ref={containerRef} className="w-full h-full z-0" />
      <div className="absolute bottom-3 left-3 z-[400] px-2.5 py-1 rounded-md bg-[#0A0C10]/90 border border-[#273041] text-[11px] font-medium text-slate-300 pointer-events-none">
        OSM Klasyczna · GTFS GZM
      </div>
    </div>
  );
};
