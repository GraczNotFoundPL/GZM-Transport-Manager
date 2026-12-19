import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Download,
  Megaphone,
  MessageSquareQuote,
  Plus,
  Send,
  Trash2,
  Monitor,
  Smartphone,
  Radio,
  Volume2,
  Share2,
  ArrowRight,
  X,
} from 'lucide-react';
import {
  AnnouncementChannel,
  AnnouncementRecord,
  AnnouncementTone,
  GameState,
  GraphicAnnouncementData,
  GraphicBannerTheme,
  GraphicStopItem,
  GraphicStopStatus,
} from '../types/transit';
import { formatClock, formatPln } from '../services/simulationEngine';

interface AnnouncementsViewProps {
  state: GameState;
  initialIncidentId?: string | null;
  onPublishAnnouncement: (
    incidentId: string,
    text: string,
    channels: AnnouncementChannel[],
    tone: AnnouncementTone,
    graphic: GraphicAnnouncementData
  ) => AnnouncementRecord | null;
  onTriggerIncident: () => void;
}

const CHANNEL_OPTIONS: Array<{ id: AnnouncementChannel; label: string; icon: React.ReactNode }> = [
  { id: 'sip_board', label: 'Tablice SDIP', icon: <Monitor className="w-3.5 h-3.5" /> },
  { id: 'mobile_app', label: 'Aplikacja GZM', icon: <Smartphone className="w-3.5 h-3.5" /> },
  { id: 'bus_screen', label: 'Ekrany w busach', icon: <Radio className="w-3.5 h-3.5" /> },
  { id: 'voice', label: 'Komunikat głosowy', icon: <Volume2 className="w-3.5 h-3.5" /> },
  { id: 'social', label: 'Social media', icon: <Share2 className="w-3.5 h-3.5" /> },
];

const BANNER_THEMES: Record<
  GraphicBannerTheme,
  { label: string; bg: string; fg: string; accent: string; hexBg: string; hexFg: string }
> = {
  yellow: {
    label: 'Żółty GZM (zmiany)',
    bg: 'bg-[#F5B700]',
    fg: 'text-[#050608]',
    accent: '#F5B700',
    hexBg: '#F5B700',
    hexFg: '#050608',
  },
  red: {
    label: 'Czerwony (awaria pilna)',
    bg: 'bg-[#DC2626]',
    fg: 'text-white',
    accent: '#DC2626',
    hexBg: '#DC2626',
    hexFg: '#FFFFFF',
  },
  blue: {
    label: 'Niebieski (informacja)',
    bg: 'bg-[#2563EB]',
    fg: 'text-white',
    accent: '#2563EB',
    hexBg: '#2563EB',
    hexFg: '#FFFFFF',
  },
};

const STOP_STATUS_META: Record<
  GraphicStopStatus,
  { label: string; badge: string; dot: string }
> = {
  normal: { label: 'Bez zmian', badge: 'text-slate-300', dot: 'bg-white border-slate-400' },
  skipped: { label: 'Wyłączony', badge: 'text-red-400 line-through', dot: 'bg-red-600 border-red-300' },
  detour: { label: 'Na objeździe', badge: 'text-[#F5B700]', dot: 'bg-[#F5B700] border-[#050608]' },
  temporary: { label: 'Tymczasowy', badge: 'text-emerald-400', dot: 'bg-emerald-500 border-emerald-200' },
};

function renderPosterToPng(graphic: GraphicAnnouncementData, detourNote: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const theme = BANNER_THEMES[graphic.bannerTheme];

  // Background
  ctx.fillStyle = '#0B0E14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top GZM accent bar
  ctx.fillStyle = theme.hexBg;
  ctx.fillRect(0, 0, canvas.width, 132);

  ctx.fillStyle = theme.hexFg;
  ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(graphic.headerLabel.toUpperCase() || 'ZMIANY W KOMUNIKACJI', 56, 72);

  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(
    `OBOWIĄZUJE: ${graphic.validFrom || 'od zaraz'}  →  ${graphic.validTo || 'do odwołania'}`,
    56,
    108
  );

  // Line Badges
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 18px "Public Sans", sans-serif';
  ctx.fillText('DOTYCZY LINII:', 56, 186);

  let bx = 56;
  graphic.lineNumbers.forEach((ln) => {
    ctx.fillStyle = '#F5B700';
    ctx.fillRect(bx, 202, 86, 52);
    ctx.fillStyle = '#050608';
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(ln, bx + 43, 238);
    ctx.textAlign = 'left';
    bx += 100;
  });

  // Note block
  ctx.fillStyle = '#151B26';
  ctx.fillRect(56, 286, 968, 128);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '500 24px "Public Sans", sans-serif';
  const words = (detourNote || graphic.detourNote || '').split(' ');
  let line = '';
  let ly = 330;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > 910) {
      ctx.fillText(line, 84, ly);
      line = w;
      ly += 34;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 84, ly);

  // Stop schematic diagram
  if (graphic.showStopDiagram && graphic.stopItems.length > 0) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 18px "Public Sans", sans-serif';
    ctx.fillText('SCHEMAT TRASY I PRZYSTANKÓW:', 56, 466);

    const startX = 96;
    const endX = 984;
    const midY = 540;
    const step =
      graphic.stopItems.length > 1 ? (endX - startX) / (graphic.stopItems.length - 1) : 0;

    // Route bar
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(startX, midY);
    ctx.lineTo(endX, midY);
    ctx.stroke();

    graphic.stopItems.forEach((st, idx) => {
      const cx = startX + idx * step;
      const color =
        st.status === 'skipped'
          ? '#DC2626'
          : st.status === 'detour'
          ? '#F5B700'
          : st.status === 'temporary'
          ? '#10B981'
          : '#F8FAFC';

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, midY, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#050608';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = st.status === 'skipped' ? '#FCA5A5' : '#F8FAFC';
      ctx.font = '600 16px "Public Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.name.slice(0, 18), cx, midY + 48);
      ctx.fillStyle = color;
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText(STOP_STATUS_META[st.status].label.toUpperCase(), cx, midY + 70);
      ctx.textAlign = 'left';
    });
  }

  // Footer
  ctx.fillStyle = '#111622';
  ctx.fillRect(0, 680, canvas.width, 80);
  ctx.fillStyle = '#F5B700';
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TRANSPORT GZM  ·  INFORMACJA PASAŻERSKA', 56, 728);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('TRANSPORT GZM MANAGER', 1024, 728);

  const link = document.createElement('a');
  link.download = `komunikat-gzm-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export const AnnouncementsView: React.FC<AnnouncementsViewProps> = ({
  state,
  initialIncidentId = null,
  onPublishAnnouncement,
  onTriggerIncident,
}) => {
  const activeIncidents = state.incidents.filter((i) => !i.resolved);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>(
    initialIncidentId ||
      activeIncidents.find((i) => !i.announced)?.id ||
      activeIncidents[0]?.id ||
      ''
  );

  const selectedIncident =
    activeIncidents.find((i) => i.id === selectedIncidentId) ??
    activeIncidents.find((i) => !i.announced) ??
    activeIncidents[0] ??
    null;

  const affectedLineNumbers = useMemo(() => {
    if (!selectedIncident) return [];
    return state.lines
      .filter((l) => selectedIncident.affectedLineIds.includes(l.id))
      .map((l) => l.number);
  }, [selectedIncident, state.lines]);

  // Graphic poster state
  const [headerLabel, setHeaderLabel] = useState('ZMIANY W KOMUNIKACJI');
  const [bannerTheme, setBannerTheme] = useState<GraphicBannerTheme>('yellow');
  const [validFrom, setValidFrom] = useState('Dziś, teraz');
  const [validTo, setValidTo] = useState('ok. 90 min');
  const [lineNumbersInput, setLineNumbersInput] = useState('M3');
  const [detourNote, setDetourNote] = useState('');
  const [showStopDiagram, setShowStopDiagram] = useState(true);
  const [stopItems, setStopItems] = useState<GraphicStopItem[]>([]);
  const [newStopName, setNewStopName] = useState('');
  const [newStopStatus, setNewStopStatus] = useState<GraphicStopStatus>('detour');

  const [channels, setChannels] = useState<AnnouncementChannel[]>([
    'sip_board',
    'mobile_app',
    'bus_screen',
    'social',
  ]);
  const [tone, setTone] = useState<AnnouncementTone>('informative');
  const [latestResult, setLatestResult] = useState<AnnouncementRecord | null>(
    state.announcements[0] ?? null
  );

  // Sync defaults whenever selected incident changes
  useEffect(() => {
    if (!selectedIncident) return;
    const endStr = formatClock(selectedIncident.startedAtMin + selectedIncident.durationMinutes);
    setBannerTheme(selectedIncident.severity === 'high' ? 'red' : 'yellow');
    setHeaderLabel(
      selectedIncident.severity === 'high'
        ? 'AWARYJNA ZMIANA TRASY'
        : 'ZMIANY W KOMUNIKACJI'
    );
    setValidFrom(`Dziś, ${formatClock(selectedIncident.startedAtMin)}`);
    setValidTo(`~${endStr} (${selectedIncident.durationMinutes} min)`);
    setLineNumbersInput(affectedLineNumbers.join(', ') || 'M3');
    setTone(selectedIncident.severity === 'high' ? 'urgent' : 'informative');

    const detourSkippedIds = new Set<string>();
    const detourAddedIds = new Set<string>();
    if (selectedIncident.detours) {
      for (const lineDetours of Object.values(selectedIncident.detours)) {
        for (const det of Object.values(lineDetours)) {
          det.skippedStopIds.forEach((id) => detourSkippedIds.add(id));
          det.addedStopIds.forEach((id) => detourAddedIds.add(id));
        }
      }
    }

    const mappedStops: GraphicStopItem[] =
      detourSkippedIds.size > 0 || detourAddedIds.size > 0
        ? [
            ...Array.from(detourSkippedIds)
              .map((id) => state.stops.find((s) => s.id === id))
              .filter((s): s is (typeof state.stops)[number] => Boolean(s))
              .slice(0, 3)
              .map((s) => ({ id: s.id, name: s.name, status: 'skipped' as GraphicStopStatus })),
            ...Array.from(detourAddedIds)
              .map((id) => state.stops.find((s) => s.id === id))
              .filter((s): s is (typeof state.stops)[number] => Boolean(s))
              .slice(0, 3)
              .map((s) => ({ id: s.id, name: s.name, status: 'detour' as GraphicStopStatus })),
          ]
        : state.stops
            .filter((s) => selectedIncident.affectedStopIds.includes(s.id))
            .slice(0, 5)
            .map((s, idx) => ({
              id: s.id,
              name: s.name,
              status: (idx === 1 ? 'skipped' : idx === 2 ? 'detour' : 'normal') as GraphicStopStatus,
            }));

    if (mappedStops.length > 0) setStopItems(mappedStops);
    setDetourNote(
      `${selectedIncident.title} (${selectedIncident.streetName}). Autobusy kierowane są na wyznaczony objazd — prosimy sprawdzać schemat przystanków poniżej.`
    );
  }, [selectedIncident?.id]);

  const parsedLines = lineNumbersInput
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6);

  const graphicPayload: GraphicAnnouncementData = {
    headerLabel,
    bannerTheme,
    validFrom,
    validTo,
    lineNumbers: parsedLines,
    detourNote,
    stopItems,
    showStopDiagram,
  };

  const toggleChannel = (id: AnnouncementChannel) => {
    setChannels((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleAddStopItem = () => {
    const clean = newStopName.trim();
    if (!clean) return;
    setStopItems((prev) => [
      ...prev,
      { id: `gs-${Date.now()}`, name: clean, status: newStopStatus },
    ]);
    setNewStopName('');
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIncident) return;
    const record = onPublishAnnouncement(
      selectedIncident.id,
      detourNote,
      channels,
      tone,
      graphicPayload
    );
    if (record) setLatestResult(record);
  };

  const theme = BANNER_THEMES[bannerTheme];

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-6 bg-[#050608] text-slate-100 anim-enter">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Graficzny kreator komunikatów GZM
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Twórz czytelne plakaty i schematy zmian tras w stylu Transport GZM. Pasażerowie oceniają prostotę, kompletność i grafikę.
            </p>
          </div>
          <button
            type="button"
            onClick={onTriggerIncident}
            className="px-4 py-2 text-xs font-semibold bg-[#12161F] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700] transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <AlertTriangle className="w-4 h-4 text-[#F5B700]" />
            Wywołaj zdarzenie losowe
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Form Editor */}
          <div className="xl:col-span-6 space-y-5">
            {activeIncidents.length === 0 ? (
              <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-8 text-center space-y-3">
                <Megaphone className="w-9 h-9 text-slate-600 mx-auto" />
                <div className="text-base font-bold text-white">
                  Brak aktywnych utrudnień w sieci GZM
                </div>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Wywołaj zdarzenie losowe (zamknięcie ulicy, awaria, remont), aby zaprojektować komunikat graficzny dla pasażerów.
                </p>
                <button
                  type="button"
                  onClick={onTriggerIncident}
                  className="px-4 py-2 text-sm font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24]"
                >
                  Wywołaj zdarzenie testowe
                </button>
              </div>
            ) : (
              <>
                <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-300">
                    Aktywne zdarzenia ({activeIncidents.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeIncidents.map((inc) => {
                      const active = selectedIncident?.id === inc.id;
                      return (
                        <button
                          key={inc.id}
                          type="button"
                          onClick={() => setSelectedIncidentId(inc.id)}
                          className={`text-left p-3 rounded-lg border transition-all ${
                            active
                              ? 'border-[#F5B700] bg-[#F5B700]/10'
                              : 'border-[#1E2533] bg-[#12161F] hover:border-[#334155]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span
                              className={
                                inc.severity === 'high'
                                  ? 'text-red-400 font-semibold'
                                  : 'text-[#F5B700] font-semibold'
                              }
                            >
                              {inc.severity === 'high' ? 'Pilne' : 'Zmiana ruchu'}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {inc.announced ? 'Opublikowano' : 'Czeka'}
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-white mt-1 truncate">
                            {inc.title}
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {inc.streetName}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form
                  onSubmit={handlePublish}
                  className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4"
                >
                  {/* Banner style & heading */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-slate-300">Nagłówek grafiki</span>
                      <input
                        type="text"
                        value={headerLabel}
                        onChange={(e) => setHeaderLabel(e.target.value)}
                        className="w-full px-3 py-2 bg-[#12161F] border border-[#273041] rounded-lg text-white focus:outline-none focus:border-[#F5B700]"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-slate-300">Kolor paska GZM</span>
                      <select
                        value={bannerTheme}
                        onChange={(e) => setBannerTheme(e.target.value as GraphicBannerTheme)}
                        className="w-full px-3 py-2 bg-[#12161F] border border-[#273041] rounded-lg text-white focus:outline-none focus:border-[#F5B700]"
                      >
                        {Object.entries(BANNER_THEMES).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Validity & Lines */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="font-semibold text-slate-300">Numery linii</span>
                      <input
                        type="text"
                        value={lineNumbersInput}
                        onChange={(e) => setLineNumbersInput(e.target.value)}
                        placeholder="np. M3, 811, T19"
                        className="w-full px-3 py-2 bg-[#12161F] border border-[#273041] rounded-lg font-mono text-white focus:outline-none focus:border-[#F5B700]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold text-slate-300">Obowiązuje od</span>
                      <input
                        type="text"
                        value={validFrom}
                        onChange={(e) => setValidFrom(e.target.value)}
                        className="w-full px-3 py-2 bg-[#12161F] border border-[#273041] rounded-lg font-mono text-white focus:outline-none focus:border-[#F5B700]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold text-slate-300">Do (czas trwania)</span>
                      <input
                        type="text"
                        value={validTo}
                        onChange={(e) => setValidTo(e.target.value)}
                        className="w-full px-3 py-2 bg-[#12161F] border border-[#273041] rounded-lg font-mono text-white focus:outline-none focus:border-[#F5B700]"
                      />
                    </label>
                  </div>

                  {/* Short graphic copy */}
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-slate-300">
                      Krótki opis na plakacie (co się stało i którędy objazd)
                    </span>
                    <textarea
                      rows={3}
                      value={detourNote}
                      onChange={(e) => setDetourNote(e.target.value)}
                      className="w-full p-3 bg-[#12161F] border border-[#273041] rounded-lg text-sm text-white focus:outline-none focus:border-[#F5B700]"
                    />
                  </label>

                  {/* Visual Detour Stop Editor */}
                  <div className="space-y-2.5 pt-2 border-t border-[#1E2533]">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-300 flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showStopDiagram}
                          onChange={(e) => setShowStopDiagram(e.target.checked)}
                          className="accent-[#F5B700]"
                        />
                        Pokaż schemat graficzny przystanków na plakacie
                      </label>
                    </div>

                    {showStopDiagram && (
                      <div className="space-y-2">
                        <div className="space-y-1.5">
                          {stopItems.map((item, idx) => (
                            <div
                              key={item.id}
                              className="flex items-center gap-2 bg-[#12161F] border border-[#1E2533] rounded-lg px-2.5 py-1.5 text-xs"
                            >
                              <span
                                className={`w-2.5 h-2.5 rounded-full shrink-0 border ${STOP_STATUS_META[item.status].dot}`}
                              />
                              <input
                                type="text"
                                value={item.name}
                                onChange={(e) =>
                                  setStopItems((prev) =>
                                    prev.map((s, i) =>
                                      i === idx ? { ...s, name: e.target.value } : s
                                    )
                                  )
                                }
                                className="flex-1 bg-transparent text-white focus:outline-none min-w-0"
                              />
                              <select
                                value={item.status}
                                onChange={(e) =>
                                  setStopItems((prev) =>
                                    prev.map((s, i) =>
                                      i === idx
                                        ? { ...s, status: e.target.value as GraphicStopStatus }
                                        : s
                                    )
                                  )
                                }
                                className="bg-[#0A0C10] border border-[#273041] rounded px-2 py-0.5 text-[11px] text-slate-200"
                              >
                                <option value="normal">Bez zmian</option>
                                <option value="skipped">Wyłączony</option>
                                <option value="detour">Na objeździe</option>
                                <option value="temporary">Tymczasowy</option>
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  setStopItems((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="text-slate-500 hover:text-red-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newStopName}
                            onChange={(e) => setNewStopName(e.target.value)}
                            placeholder="Dodaj przystanek do schematu..."
                            className="flex-1 px-2.5 py-1.5 text-xs bg-[#12161F] border border-[#273041] rounded-lg text-white focus:outline-none focus:border-[#F5B700]"
                          />
                          <select
                            value={newStopStatus}
                            onChange={(e) =>
                              setNewStopStatus(e.target.value as GraphicStopStatus)
                            }
                            className="px-2 py-1.5 text-xs bg-[#12161F] border border-[#273041] rounded-lg text-slate-200"
                          >
                            <option value="detour">Objazd</option>
                            <option value="skipped">Wyłączony</option>
                            <option value="temporary">Tymczasowy</option>
                            <option value="normal">Bez zmian</option>
                          </select>
                          <button
                            type="button"
                            onClick={handleAddStopItem}
                            className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] text-white rounded-lg hover:bg-[#263042] flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" /> Dodaj
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Channels */}
                  <div className="space-y-2 pt-2 border-t border-[#1E2533]">
                    <div className="text-xs font-semibold text-slate-300">Kanały publikacji</div>
                    <div className="flex flex-wrap gap-1.5">
                      {CHANNEL_OPTIONS.map((ch) => {
                        const active = channels.includes(ch.id);
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => toggleChannel(ch.id)}
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-all flex items-center gap-1.5 ${
                              active
                                ? 'bg-[#F5B700] text-[#050608] border-[#F5B700] font-semibold'
                                : 'bg-[#12161F] text-slate-300 border-[#273041] hover:border-slate-500'
                            }`}
                          >
                            {ch.icon}
                            {ch.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#1E2533] flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => renderPosterToPng(graphicPayload, detourNote)}
                      className="px-4 py-2 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:bg-[#263042] flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#F5B700]" />
                      Pobierz grafikę PNG
                    </button>
                    <button
                      type="submit"
                      disabled={channels.length === 0}
                      className="px-5 py-2 text-sm font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24] disabled:opacity-50 flex items-center gap-2"
                    >
                      <Send className="w-4 h-4" />
                      Opublikuj komunikat
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>

          {/* Right: Live GZM Graphic Poster Preview + Passenger Rating */}
          <div className="xl:col-span-6 space-y-5">
            {/* AUTHENTIC GZM GRAPHIC POSTER PREVIEW */}
            <div className="bg-[#0A0D13] border-2 border-[#273041] rounded-2xl overflow-hidden shadow-2xl anim-scale-in">
              {/* Poster Banner */}
              <div className={`${theme.bg} ${theme.fg} px-6 py-5`}>
                <div className="text-[11px] font-mono font-bold tracking-wider opacity-80">
                  TRANSPORT GZM · INFORMACJA PASAŻERSKA
                </div>
                <div className="text-2xl lg:text-3xl font-extrabold tracking-tight mt-0.5 uppercase">
                  {headerLabel || 'ZMIANY W KOMUNIKACJI'}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-mono font-bold">
                  <span>{validFrom || 'Od zaraz'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>{validTo || 'Do odwołania'}</span>
                </div>
              </div>

              {/* Poster Body */}
              <div className="p-6 space-y-5">
                {/* Line badges */}
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Dotyczy linii
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {parsedLines.length > 0 ? (
                      parsedLines.map((ln) => (
                        <span
                          key={ln}
                          className="px-3.5 py-1.5 rounded-lg bg-[#F5B700] text-[#050608] font-mono font-extrabold text-lg leading-none"
                        >
                          {ln}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500">Wpisz numery linii po lewej</span>
                    )}
                  </div>
                </div>

                {/* Note box */}
                <div className="p-4 rounded-xl bg-[#131824] border border-[#222B3C] text-sm text-slate-100 leading-relaxed">
                  {detourNote || 'Krótka informacja o objazdach i przyczynie pojawi się tutaj.'}
                </div>

                {/* Graphic Stop Schematic Diagram */}
                {showStopDiagram && stopItems.length > 0 && (
                  <div className="space-y-3 pt-1">
                    <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Schemat zmian na trasie
                    </div>
                    <div className="relative flex items-start justify-between gap-2 pt-3 pb-1 overflow-x-auto">
                      {/* Horizontal rail line */}
                      <div className="absolute left-6 right-6 top-[22px] h-1.5 bg-[#273041] rounded-full" />
                      {stopItems.map((st) => (
                        <div
                          key={st.id}
                          className="relative z-10 flex flex-col items-center text-center min-w-[82px] flex-1"
                        >
                          <div
                            className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shadow ${
                              st.status === 'skipped'
                                ? 'bg-red-600 border-[#0A0D13] text-white'
                                : st.status === 'detour'
                                ? 'bg-[#F5B700] border-[#0A0D13] text-[#050608]'
                                : st.status === 'temporary'
                                ? 'bg-emerald-500 border-[#0A0D13] text-[#050608]'
                                : 'bg-white border-[#0A0D13]'
                            }`}
                          >
                            {st.status === 'skipped' && <X className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                          <div
                            className={`text-[11px] font-semibold mt-2 leading-tight ${STOP_STATUS_META[st.status].badge}`}
                          >
                            {st.name}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                            {STOP_STATUS_META[st.status].label}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Legend Footer */}
                <div className="pt-4 border-t border-[#1E2533] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-red-400">● wyłączony</span>
                    <span className="text-[#F5B700]">● objazd</span>
                    <span className="text-emerald-400">● tymczasowy</span>
                  </div>
                  <span className="text-slate-300 font-bold">ZTM · GZM</span>
                </div>
              </div>
            </div>

            {/* Passenger Evaluation Card */}
            {latestResult && (
              <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4 anim-enter">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-400">Ocena grafiki przez pasażerów</div>
                    <h3 className="text-base font-bold text-white mt-0.5">
                      {latestResult.incidentTitle}
                    </h3>
                  </div>
                  <div className="text-right">
                    <div
                      className={`text-3xl font-mono font-bold tabular-nums leading-none ${
                        latestResult.evaluation.overallScore >= 80
                          ? 'text-emerald-400'
                          : latestResult.evaluation.overallScore >= 58
                          ? 'text-[#F5B700]'
                          : 'text-red-400'
                      }`}
                    >
                      {latestResult.evaluation.overallScore}
                    </div>
                    <div className="text-xs font-mono text-slate-400">
                      Ocena {latestResult.evaluation.grade}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2 border-t border-[#1E2533]">
                  {[
                    { label: 'Prostota', val: latestResult.evaluation.simplicityScore },
                    { label: 'Doinformowanie', val: latestResult.evaluation.informativenessScore },
                    { label: 'Grafika GZM', val: latestResult.evaluation.graphicScore },
                    { label: 'Kanały', val: latestResult.evaluation.channelScore },
                  ].map((m) => (
                    <div key={m.label} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-400">{m.label}</span>
                        <span className="font-mono font-bold text-white">{m.val}%</span>
                      </div>
                      <div className="h-1.5 bg-[#1B2230] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            m.val >= 80
                              ? 'bg-emerald-500'
                              : m.val >= 55
                              ? 'bg-[#F5B700]'
                              : 'bg-red-500'
                          }`}
                          style={{ width: `${m.val}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {[
                    { ok: latestResult.evaluation.checklist.hasDiagram, label: 'Schemat przystanków' },
                    { ok: latestResult.evaluation.checklist.hasLineNumbers, label: 'Kafelki linii' },
                    { ok: latestResult.evaluation.checklist.hasCause, label: 'Przyczyna zmian' },
                    { ok: latestResult.evaluation.checklist.hasAlternative, label: 'Trasa objazdowa' },
                    { ok: latestResult.evaluation.checklist.hasDuration, label: 'Czas obowiązywania' },
                    { ok: latestResult.evaluation.checklist.hasLocation, label: 'Lokalizacja' },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center gap-1.5">
                      {item.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <CircleDashed className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                      )}
                      <span className={item.ok ? 'text-slate-200' : 'text-slate-500'}>
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg bg-[#12161F] border border-[#1E2533] text-xs font-mono tabular-nums">
                  <span>
                    Zadowolenie:{' '}
                    <strong
                      className={
                        latestResult.evaluation.satisfactionDelta >= 0
                          ? 'text-emerald-400'
                          : 'text-red-400'
                      }
                    >
                      {latestResult.evaluation.satisfactionDelta >= 0 ? '+' : ''}
                      {latestResult.evaluation.satisfactionDelta.toFixed(1)} pkt
                    </strong>
                  </span>
                  <span>
                    Premia:{' '}
                    <strong
                      className={
                        latestResult.evaluation.reputationBonusPln >= 0
                          ? 'text-emerald-400'
                          : 'text-red-400'
                      }
                    >
                      {latestResult.evaluation.reputationBonusPln >= 0 ? '+' : ''}
                      {formatPln(latestResult.evaluation.reputationBonusPln)}
                    </strong>
                  </span>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#1E2533]">
                  <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <MessageSquareQuote className="w-3.5 h-3.5 text-[#F5B700]" />
                    Komentarze pasażerów
                  </div>
                  {latestResult.evaluation.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-2.5 rounded-lg bg-[#12161F] border border-[#1E2533] text-xs"
                    >
                      <div className="font-semibold text-white">{rev.author}</div>
                      <p className="text-slate-300 mt-0.5">„{rev.comment}”</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
