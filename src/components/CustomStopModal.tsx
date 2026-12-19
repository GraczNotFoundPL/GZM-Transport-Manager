import React, { useState } from 'react';
import { MapPin, X, Check } from 'lucide-react';

export interface CustomStopInput {
  name: string;
  street: string;
  cityName: string;
  stopCode: string;
  demand: number;
  shelter: boolean;
  lat: number;
  lon: number;
}

interface CustomStopModalProps {
  coords: { lat: number; lon: number };
  defaultName: string;
  defaultCity?: string;
  contextHint?: string;
  onCancel: () => void;
  onConfirm: (data: CustomStopInput) => void;
}

export const CustomStopModal: React.FC<CustomStopModalProps> = ({
  coords,
  defaultName,
  defaultCity = '',
  contextHint,
  onCancel,
  onConfirm,
}) => {
  const [name, setName] = useState(defaultName);
  const [street, setStreet] = useState('');
  const [cityName, setCityName] = useState(defaultCity);
  const [stopCode, setStopCode] = useState('');
  const [demand, setDemand] = useState(1.2);
  const [shelter, setShelter] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    onConfirm({
      name: cleanName,
      street: street.trim() || 'Przystanek niestandardowy',
      cityName: cityName.trim(),
      stopCode: stopCode.trim(),
      demand,
      shelter,
      lat: coords.lat,
      lon: coords.lon,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#0D1016] border border-[#F5B700]/70 rounded-2xl shadow-2xl overflow-hidden anim-scale-in"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#12161F] border-b border-[#1E2533] flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4 text-[#10B981]" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Konfiguracja przystanku
              </h2>
              <div className="text-[11px] font-mono tabular-nums text-slate-400">
                {coords.lat.toFixed(5)}, {coords.lon.toFixed(5)}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 text-slate-400 hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Fields */}
        <div className="p-5 space-y-4">
          {contextHint && (
            <div className="px-3 py-2 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-xs text-emerald-300">
              {contextHint}
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-300">
              Nazwa przystanku *
            </span>
            <input
              type="text"
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="np. Katowice Nowy Rynek"
              className="w-full px-3 py-2 text-sm bg-[#12161F] border border-[#2E3A50] text-white rounded-lg focus:outline-none focus:border-[#F5B700]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-300">
                Ulica / opis
              </span>
              <input
                type="text"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="np. ul. Chorzowska"
                className="w-full px-3 py-2 text-xs bg-[#12161F] border border-[#2E3A50] text-white rounded-lg focus:outline-none focus:border-[#F5B700]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-300">
                Miasto / gmina
              </span>
              <input
                type="text"
                value={cityName}
                onChange={(e) => setCityName(e.target.value)}
                placeholder="np. Katowice"
                className="w-full px-3 py-2 text-xs bg-[#12161F] border border-[#2E3A50] text-white rounded-lg focus:outline-none focus:border-[#F5B700]"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 items-end">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-300">
                Kod słupka (opcj.)
              </span>
              <input
                type="text"
                maxLength={12}
                value={stopCode}
                onChange={(e) => setStopCode(e.target.value)}
                placeholder="np. Z-01"
                className="w-full px-3 py-2 text-xs font-mono bg-[#12161F] border border-[#2E3A50] text-white rounded-lg focus:outline-none focus:border-[#F5B700]"
              />
            </label>

            <label className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[#12161F] border border-[#2E3A50] cursor-pointer text-xs text-slate-200">
              <input
                type="checkbox"
                checked={shelter}
                onChange={(e) => setShelter(e.target.checked)}
                className="w-4 h-4 accent-[#F5B700]"
              />
              <span>Wiata przystankowa</span>
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">
                Szacowany popyt pasażerski
              </span>
              <span className="font-mono font-bold text-[#F5B700] tabular-nums">
                {demand.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.2}
              step={0.1}
              value={demand}
              onChange={(e) => setDemand(Number(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>Niski (osiedlowy)</span>
              <span>Średni</span>
              <span>Wysoki (węzeł)</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#12161F] border-t border-[#1E2533] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white rounded-lg transition-colors"
          >
            Anuluj
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="px-4 py-2 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24] disabled:opacity-45 flex items-center gap-1.5 transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            Utwórz przystanek
          </button>
        </div>
      </form>
    </div>
  );
};
