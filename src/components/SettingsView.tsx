import React, { useRef, useState } from 'react';
import {
  Database,
  ExternalLink,
  RotateCcw,
  Sparkles,
  Upload,
  CheckCircle2,
  Map as MapIcon,
  Sliders,
  BookOpen,
  LogOut,
  UserCheck,
  Bug,
  UserCog,
  Download,
  RefreshCw,
} from 'lucide-react';
import { BusStop, GameSettings, GameState } from '../types/transit';
import { AuthSession } from '../data/authUsers';
import { APP_VERSION, isRemoteVersionNewer } from '../constants/version';
import { SystemStatusDoc } from '../services/remoteService';
import {
  getBuiltinGzmStops,
  GZM_OFFICIAL_GTFS_PORTAL,
  parseGtfsStopsTxt,
} from '../data/gzmGtfsStops';
import { AccountChangeRequestModal, BugReportModal } from './FeedbackModals';

interface SettingsViewProps {
  state: GameState;
  authSession: AuthSession;
  systemStatus: SystemStatusDoc;
  onLogout: () => void;
  onUpdateSettings: (settings: GameSettings) => void;
  onImportGtfsStops: (stops: BusStop[], sourceLabel: string) => void;
  onImportSave: (importedState: GameState) => void;
  onRestartTutorial: () => void;
  onOpenWhatsNew: () => void;
  onNotify: (msg: string) => void;
  onResetSave: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  authSession,
  systemStatus,
  onLogout,
  onUpdateSettings,
  onImportGtfsStops,
  onImportSave,
  onRestartTutorial,
  onOpenWhatsNew,
  onNotify,
  onResetSave,
}) => {
  const s = state.settings;
  const fileRef = useRef<HTMLInputElement | null>(null);
  const saveFileRef = useRef<HTMLInputElement | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [importErr, setImportErr] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [showBugModal, setShowBugModal] = useState(false);
  const [showAccountReqModal, setShowAccountReqModal] = useState(false);
  const hasNewerVersion = isRemoteVersionNewer(APP_VERSION, systemStatus.latestVersion);

  const patch = (partial: Partial<GameSettings>) => {
    onUpdateSettings({ ...s, ...partial });
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportErr(null);
    setImportMsg(null);
    try {
      const txt = await file.text();
      const { stops, totalInFile } = parseGtfsStopsTxt(
        txt,
        state.city?.lat ?? 50.2649,
        state.city?.lon ?? 19.0238
      );
      if (stops.length < 4) {
        setImportErr('Plik zawiera za mało przystanków (minimum 4).');
        return;
      }
      onImportGtfsStops(stops, `${file.name} (${stops.length} z ${totalInFile})`);
      setImportMsg(`Wczytano wszystkie przystanki: ${stops.length} unikalnych z pliku ${file.name} (w pliku było ${totalInFile}).`);
    } catch (err) {
      setImportErr(err instanceof Error ? err.message : 'Błąd parsowania pliku GTFS.');
    }
  };

  const handleExportSave = () => {
    setSaveErr(null);
    setSaveMsg(null);
    try {
      const payload = {
        format: 'transport-gzm-save',
        formatVersion: 1,
        appVersion: APP_VERSION,
        exportedAt: new Date().toISOString(),
        gameState: state,
      };
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const rawCity = (state.city?.name ?? 'gzm')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'gzm';
      const fileName = `transport-gzm-zapis-${rawCity}-dzien-${state.day}.json`;
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setSaveMsg(`Wyeksportowano zapis do pliku ${fileName}.`);
      onNotify(`Zapis wyeksportowany: ${fileName}`);
    } catch {
      setSaveErr('Nie udało się wygenerować pliku zapisu.');
    }
  };

  const handleImportSaveFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSaveErr(null);
    setSaveMsg(null);
    if (file.size > 20 * 1024 * 1024) {
      setSaveErr('Plik jest zbyt duży (maksymalnie 20 MB).');
      return;
    }
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const candidate =
        parsed &&
        parsed.format === 'transport-gzm-save' &&
        parsed.gameState &&
        typeof parsed.gameState === 'object'
          ? (parsed.gameState as Record<string, unknown>)
          : parsed;

      if (
        !candidate ||
        candidate.initialized !== true ||
        !candidate.city ||
        typeof candidate.city !== 'object' ||
        !Array.isArray(candidate.lines) ||
        !Array.isArray(candidate.stops) ||
        !Array.isArray(candidate.buses)
      ) {
        setSaveErr('Nieprawidłowy plik zapisu Transport GZM Manager.');
        return;
      }

      onImportSave(candidate as unknown as GameState);
      setSaveMsg(`Wczytano zapis z pliku ${file.name}.`);
    } catch {
      setSaveErr('Nie udało się odczytać pliku zapisu (uszkodzony JSON).');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-6 bg-[#050608] text-slate-100 anim-enter">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Ustawienia gry i danych</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Dostosuj animacje autobusów, wygląd mapy OSM Klasyczna oraz paczkę przystanków GTFS dla Metropolii GZM.
          </p>
        </div>

        {/* Animations & Performance */}
        <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#F5B700]" />
            Animacje i płynność autobusów
          </h2>

          <div className="divide-y divide-[#1E2533]">
            <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-white">Płynna jazda autobusów (60 FPS)</div>
                <div className="text-xs text-slate-400">
                  Autobusy płynnie przesuwają się po drogach bez przeskakiwania między klatkami.
                </div>
              </div>
              <input
                type="checkbox"
                checked={s.smoothFps}
                onChange={(e) => patch({ smoothFps: e.target.checked })}
                className="w-4 h-4 accent-[#F5B700]"
              />
            </label>

            <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-white">Animacje interfejsu i efektów</div>
                <div className="text-xs text-slate-400">
                  Płynne przejścia zakładek, pulsowanie zdarzeń na mapie oraz powiadomienia.
                </div>
              </div>
              <input
                type="checkbox"
                checked={s.animationsEnabled}
                onChange={(e) => patch({ animationsEnabled: e.target.checked })}
                className="w-4 h-4 accent-[#F5B700]"
              />
            </label>

            <div className="py-3 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-white">Rozmiar znaczników autobusów</div>
                <div className="text-xs text-slate-400">
                  Wielkość numerów linii poruszających się po mapie.
                </div>
              </div>
              <div className="flex gap-1 p-1 bg-[#12161F] border border-[#1E2533] rounded-lg">
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => patch({ busMarkerSize: sz })}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                      s.busMarkerSize === sz
                        ? 'bg-[#F5B700] text-[#050608]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sz === 'sm' ? 'Małe' : sz === 'md' ? 'Średnie' : 'Duże'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Map OSM Klasyczna */}
        <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <MapIcon className="w-4 h-4 text-[#F5B700]" />
            Mapa OSM Klasyczna
          </h2>

          <div className="divide-y divide-[#1E2533]">
            <div className="py-3 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-white">Jasność podkładu mapy</span>
                <span className="font-mono font-bold text-[#F5B700] tabular-nums">
                  {s.mapBrightness}%
                </span>
              </div>
              <input
                type="range"
                min={55}
                max={105}
                step={1}
                value={s.mapBrightness}
                onChange={(e) => patch({ mapBrightness: Number(e.target.value) })}
                className="w-full"
              />
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>Przyciemniona (komfort w nocy)</span>
                <span>100% Oryginał OSM</span>
              </div>
            </div>

            <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-white">Stałe etykiety używanych przystanków</div>
                <div className="text-xs text-slate-400">
                  Wyświetlaj nazwy przystanków obsługiwanych przez Twoje linie bez najeżdżania myszą.
                </div>
              </div>
              <input
                type="checkbox"
                checked={s.showStopLabels}
                onChange={(e) => patch({ showStopLabels: e.target.checked })}
                className="w-4 h-4 accent-[#F5B700]"
              />
            </label>

            <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-white">Strefy utrudnień drogowych</div>
                <div className="text-xs text-slate-400">
                  Rysuj pulsujące okręgi zdarzeń losowych i awarii na mapie.
                </div>
              </div>
              <input
                type="checkbox"
                checked={s.showIncidentZones}
                onChange={(e) => patch({ showIncidentZones: e.target.checked })}
                className="w-4 h-4 accent-[#F5B700]"
              />
            </label>
          </div>
        </div>

        {/* GTFS GZM Data */}
        <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-[#F5B700]" />
            Paczka przystanków GTFS (GZM)
          </h2>

          <div className="p-3.5 rounded-lg bg-[#12161F] border border-[#1E2533] text-xs space-y-1">
            <div className="text-slate-400">
              Aktywne źródło: <span className="text-white font-semibold">{state.gtfsSource}</span>
            </div>
            <div className="font-mono tabular-nums text-[#F5B700]">
              Załadowane przystanki: {state.stops.length}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.csv"
              onChange={handleUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-4 py-2 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24] flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              Wczytaj własny plik stops.txt
            </button>
            <button
              type="button"
              onClick={() => {
                const builtin = getBuiltinGzmStops();
                onImportGtfsStops(builtin, 'Wbudowana paczka GZM GTFS');
                setImportMsg(`Przywrócono wbudowaną bazę GZM (${builtin.length} przystanków).`);
                setImportErr(null);
              }}
              className="px-4 py-2 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:bg-[#263042]"
            >
              Przywróć wbudowane przystanki GZM
            </button>
            <a
              href={GZM_OFFICIAL_GTFS_PORTAL}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-[#F5B700] hover:underline inline-flex items-center gap-1"
            >
              Otwarte Dane GZM <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {importMsg && (
            <div className="text-xs text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {importMsg}
            </div>
          )}
          {importErr && <div className="text-xs text-red-400">{importErr}</div>}
        </div>

        {/* Gameplay & Reset */}
        <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#F5B700]" />
            Rozgrywka
          </h2>

          <div className="divide-y divide-[#1E2533]">
            <div className="py-3 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-white">Częstotliwość zdarzeń losowych</div>
                <div className="text-xs text-slate-400">
                  Jak często w sieci pojawiają się awarie, korki i zamknięcia ulic.
                </div>
              </div>
              <select
                value={s.incidentFrequency}
                onChange={(e) =>
                  patch({ incidentFrequency: e.target.value as GameSettings['incidentFrequency'] })
                }
                className="px-3 py-1.5 bg-[#12161F] border border-[#273041] rounded-lg text-xs text-white"
              >
                <option value="off">Wyłączone</option>
                <option value="low">Rzadkie</option>
                <option value="normal">Normalne</option>
                <option value="high">Częste</option>
              </select>
            </div>

            <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-white">Automatyczna pauza przy pilnym zdarzeniu</div>
                <div className="text-xs text-slate-400">
                  Zatrzymuj czas po wystąpieniu zamknięcia ulicy lub paraliżu ruchu.
                </div>
              </div>
              <input
                type="checkbox"
                checked={s.autoPauseOnMajorIncident}
                onChange={(e) => patch({ autoPauseOnMajorIncident: e.target.checked })}
                className="w-4 h-4 accent-[#F5B700]"
              />
            </label>

            <div className="py-3 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-white">Samouczek krok po kroku</div>
                <div className="text-xs text-slate-400">
                  Pokaż ponownie przewodnik tworzenia linii, brygad i komunikatów GZM.
                </div>
              </div>
              <button
                type="button"
                onClick={onRestartTutorial}
                className="px-4 py-2 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-[#F5B700] rounded-lg hover:bg-[#263042] flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Uruchom samouczek ponownie
              </button>
            </div>

            <div className="pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-400">
                  Zapis gry jest przechowywany automatycznie lokalnie na komputerze. Możesz go też wyeksportować lub wczytać z pliku .json.
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={saveFileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportSaveFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={handleExportSave}
                    className="px-4 py-2 text-xs font-bold bg-[#F5B700] hover:bg-[#fbbf24] text-[#050608] rounded-lg flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Eksportuj zapis (.json)
                  </button>
                  <button
                    type="button"
                    onClick={() => saveFileRef.current?.click()}
                    className="px-4 py-2 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700] flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#F5B700]" />
                    Wczytaj zapis (.json)
                  </button>
                  <button
                    type="button"
                    onClick={onResetSave}
                    className="px-4 py-2 text-xs font-semibold bg-red-950/60 border border-red-800/70 text-red-300 rounded-lg hover:bg-red-900/60 flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Resetuj zapis
                  </button>
                </div>
              </div>
              {saveMsg && (
                <div className="text-xs text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{saveMsg}</span>
                </div>
              )}
              {saveErr && <div className="text-xs text-red-400">{saveErr}</div>}
            </div>
          </div>
        </div>
        {/* Version, Updates & Bug Reports */}
        <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-[#F5B700]" />
              Wersja aplikacji i zgłaszanie błędów
            </h2>
            <span className="px-2.5 py-0.5 rounded bg-[#12161F] border border-[#273041] font-mono text-xs font-bold text-[#F5B700]">
              v{APP_VERSION}
            </span>
          </div>

          <div
            className={`p-3.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-3 ${
              hasNewerVersion
                ? 'bg-[#171208] border-[#F5B700]/60 text-[#fde68a]'
                : 'bg-[#12161F] border-[#1E2533] text-slate-300'
            }`}
          >
            <div>
              {hasNewerVersion ? (
                <span>
                  Dostępna jest nowa wersja <strong>v{systemStatus.latestVersion}</strong> (masz v{APP_VERSION}).
                </span>
              ) : (
                <span className="text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Używasz aktualnej wersji v{APP_VERSION}
                  {systemStatus.latestVersion
                    ? ` (online: v${systemStatus.latestVersion})`
                    : ''}
                  .
                </span>
              )}
            </div>
            {hasNewerVersion && systemStatus.downloadUrl && (
              <a
                href={systemStatus.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-[#F5B700] hover:bg-[#fbbf24] text-[#050608] font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Pobierz nową wersję
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenWhatsNew}
              className="px-4 py-2 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700] inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F5B700]" />
              Co w nowej wersji?
            </button>
            <button
              type="button"
              onClick={() => setShowBugModal(true)}
              className="px-4 py-2 text-xs font-bold bg-[#F5B700] hover:bg-[#fbbf24] text-[#050608] rounded-lg inline-flex items-center gap-1.5"
            >
              <Bug className="w-3.5 h-3.5" />
              Zgłoś błąd lub pomysł
            </button>
          </div>
        </div>

        {/* Operator Account */}
        <div className="bg-[#0D1016] border border-[#1E2533] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5B700]/10 border border-[#F5B700]/30 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5 text-[#F5B700]" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">{authSession.displayName}</div>
              <div className="text-xs text-slate-400">
                {authSession.role} · {authSession.depot}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                Login: {authSession.username}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAccountReqModal(true)}
              className="px-4 py-2 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700] flex items-center gap-1.5"
            >
              <UserCog className="w-3.5 h-3.5 text-[#F5B700]" />
              Poproś o zmianę danych
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2 text-xs font-semibold bg-[#1B2230] border border-[#2E3A50] text-white rounded-lg hover:border-[#F5B700] flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5 text-[#F5B700]" />
              Wyloguj się
            </button>
          </div>
        </div>
      </div>

      {showBugModal && (
        <BugReportModal
          authSession={authSession}
          onClose={() => setShowBugModal(false)}
          onSuccess={(msg) => onNotify(msg)}
        />
      )}
      {showAccountReqModal && (
        <AccountChangeRequestModal
          authSession={authSession}
          onClose={() => setShowAccountReqModal(false)}
          onSuccess={(msg) => onNotify(msg)}
        />
      )}
    </div>
  );
};
