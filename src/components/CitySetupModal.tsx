import React, { useRef, useState } from 'react';
import { MapPin, Upload, Loader2, ArrowRight, Database, CheckCircle2, ExternalLink } from 'lucide-react';
import { BusStop, CityConfig, DifficultyMode } from '../types/transit';
import { HERO_IMAGE, PRESET_CITIES } from '../data/catalog';
import { GZM_BUILTIN_GTFS_STOPS, GZM_OFFICIAL_GTFS_PORTAL, parseGtfsStopsTxt } from '../data/gzmGtfsStops';

interface CitySetupModalProps {
  onStartCity: (
    city: CityConfig,
    difficulty: DifficultyMode,
    customStops?: BusStop[],
    gtfsLabel?: string
  ) => Promise<void>;
  loadingMessage: string | null;
}

const DIFFICULTIES: Array<{ id: DifficultyMode; label: string; budget: string; desc: string }> = [
  { id: 'standard', label: 'Standardowy', budget: '1 450 000 zł', desc: 'Zbalansowane dopłaty ZTM i koszty paliwa' },
  { id: 'challenge', label: 'Wyzwanie', budget: '780 000 zł', desc: 'Mniejszy budżet startowy, wyższa presja' },
  { id: 'sandbox', label: 'Piaskownica', budget: '12 000 000 zł', desc: 'Swobodne budowanie dużej sieci GZM' },
];

export const CitySetupModal: React.FC<CitySetupModalProps> = ({ onStartCity, loadingMessage }) => {
  const [selectedCity, setSelectedCity] = useState<CityConfig>(PRESET_CITIES[0]);
  const [difficulty, setDifficulty] = useState<DifficultyMode>('standard');
  const [customStops, setCustomStops] = useState<BusStop[] | null>(null);
  const [customGtfsLabel, setCustomGtfsLabel] = useState<string | null>(null);
  const [gtfsError, setGtfsError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setGtfsError(null);
    try {
      const content = await file.text();
      const { stops, totalInFile } = parseGtfsStopsTxt(
        content,
        selectedCity.lat,
        selectedCity.lon
      );
      if (stops.length < 4) {
        setGtfsError('Plik zawiera za mało przystanków (minimum 4).');
        return;
      }
      setCustomStops(stops);
      setCustomGtfsLabel(`${file.name} (${stops.length} unikalnych z ${totalInFile})`);
    } catch (err) {
      setGtfsError(err instanceof Error ? err.message : 'Nie udało się wczytać pliku stops.txt.');
    }
  };

  return (
    <div className="min-h-screen bg-[#050608] text-slate-100 flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-6xl bg-[#0D1016] border border-[#1E2533] rounded-2xl overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12 items-stretch anim-scale-in">
        {/* Left: GZM Configuration */}
        <div className="lg:col-span-7 p-6 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            <div>
              <div className="text-xs font-semibold text-[#F5B700] mb-2">
                Transport GZM Manager · Metropolia GZM
              </div>
              <h1
                className="text-3xl lg:text-4xl font-bold tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                Skonfiguruj swoją sieć Transport GZM
              </h1>
              <p className="mt-2.5 text-sm text-slate-400 leading-relaxed max-w-xl">
                Zarządzaj liniami na klasycznej mapie OpenStreetMap z prawdziwymi przystankami z paczki GTFS, twórz graficzne komunikaty dla pasażerów i kieruj płynnie jadącymi brygadami.
              </p>
            </div>

            {/* GZM Hub selector */}
            <div>
              <div className="text-xs font-semibold text-slate-300 mb-2.5">
                Wybierz rejon startowy w Metropolii GZM
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PRESET_CITIES.map((city) => {
                  const active = selectedCity.id === city.id;
                  return (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() => setSelectedCity(city)}
                      className={`text-left p-3.5 rounded-xl border transition-all duration-150 ${
                        active
                          ? 'border-[#F5B700] bg-[#F5B700]/10 text-white'
                          : 'border-[#1E2533] bg-[#12161F] hover:border-[#334155] text-slate-300'
                      }`}
                    >
                      <div className="font-semibold text-sm flex items-center justify-between gap-2">
                        <span className="truncate">{city.name}</span>
                        <MapPin
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-[#F5B700]' : 'text-slate-600'
                          }`}
                        />
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">
                        {city.populationLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* GTFS stops.txt source */}
            <div className="p-4 rounded-xl bg-[#12161F] border border-[#1E2533] space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-[#F5B700]" />
                    Baza przystanków GTFS (wyłącznie stops.txt)
                  </div>
                  <div className="text-xs text-slate-400">
                    {customGtfsLabel ? (
                      <span className="text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        Wczytano: {customGtfsLabel}
                      </span>
                    ) : (
                      `Domyślnie: wbudowany katalog GZM GTFS (${GZM_BUILTIN_GTFS_STOPS.length} głównych przystanków w 16 miastach)`
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".txt,.csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#1B2230] hover:bg-[#263042] border border-[#2E3A50] text-white rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#F5B700]" />
                    Wczytaj stops.txt
                  </button>
                </div>
              </div>
              {gtfsError && <div className="text-xs text-red-400">{gtfsError}</div>}
              <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                <span>Pełny plik pobierzesz z Otwarte Dane GZM (po rozpakowaniu ZIP wybierz stops.txt).</span>
                <a
                  href={GZM_OFFICIAL_GTFS_PORTAL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#F5B700] hover:underline inline-flex items-center gap-1"
                >
                  Otwórz portal GZM <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Difficulty */}
            <div>
              <div className="text-xs font-semibold text-slate-300 mb-2">
                Tryb ekonomiczny
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {DIFFICULTIES.map((d) => {
                  const active = difficulty === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDifficulty(d.id)}
                      className={`text-left p-3 rounded-xl border transition-all duration-150 ${
                        active
                          ? 'border-[#F5B700] bg-[#F5B700]/10'
                          : 'border-[#1E2533] bg-[#12161F] hover:border-[#334155]'
                      }`}
                    >
                      <div className="text-sm font-semibold text-white">{d.label}</div>
                      <div className="text-xs font-mono tabular-nums text-[#F5B700] mt-0.5">
                        {d.budget}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">{d.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#1E2533] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-400">
              Strefa: <span className="font-semibold text-white">{selectedCity.name}</span>
              {loadingMessage && (
                <div className="text-[#F5B700] font-medium mt-1 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {loadingMessage}
                </div>
              )}
            </div>
            <button
              type="button"
              disabled={Boolean(loadingMessage)}
              onClick={() =>
                onStartCity(
                  selectedCity,
                  difficulty,
                  customStops ?? undefined,
                  customGtfsLabel ?? 'Wbudowana paczka GZM GTFS'
                )
              }
              className="px-6 py-2.5 text-sm font-bold bg-[#F5B700] text-[#050608] rounded-xl hover:bg-[#fbbf24] disabled:opacity-60 transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              {loadingMessage ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Uruchamianie...
                </>
              ) : (
                <>
                  Uruchom Transport GZM Manager
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right: Hero Visual */}
        <div className="lg:col-span-5 relative min-h-[260px] bg-black overflow-hidden flex flex-col justify-end">
          <img
            src={HERO_IMAGE}
            alt="Nowoczesny autobus miejski w Metropolii GZM"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050608] via-[#050608]/45 to-transparent" />
          <div className="relative p-6 lg:p-8 text-white space-y-3">
            <div className="text-xs font-mono font-bold text-[#F5B700]">
              {selectedCity.country}
            </div>
            <div className="text-xl font-bold">{selectedCity.name}</div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {selectedCity.description}
            </p>
            <div className="pt-2 border-t border-white/10 flex items-center gap-4 text-xs text-slate-300 tabular-nums font-mono">
              <span>Dopłata: {selectedCity.subsidyPerKm.toFixed(2)} zł/km</span>
              <span aria-hidden="true">·</span>
              <span>OSM Klasyczna</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
