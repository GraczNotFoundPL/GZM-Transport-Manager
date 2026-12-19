import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Minimize2,
  X,
} from 'lucide-react';
import { AppTab, GameState } from '../types/transit';

interface TutorialOverlayProps {
  state: GameState;
  activeTab: AppTab;
  visible: boolean;
  onNavigateTab: (tab: AppTab) => void;
  onClose: () => void;
}

interface TutorialStep {
  id: string;
  title: string;
  description: string;
  tip: string;
  targetTab: AppTab;
  actionLabel: string;
  isDone: (state: GameState) => boolean;
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'map',
    title: 'Poznaj mapę i przystanki GZM',
    description:
      'Zaczynasz z czystą siecią — nie ma jeszcze żadnej linii. Przesuwaj klasyczną mapę OpenStreetMap po całej Metropolii GZM i klikaj przystanki z bazy GTFS, żeby zobaczyć ich nazwy i kody.',
    tip: 'Możesz też kliknąć „Utwórz niestandardowy przystanek”, aby postawić własny punkt i skonfigurować go na środku ekranu.',
    targetTab: 'map',
    actionLabel: 'Pokaż mapę',
    isDone: () => true,
  },
  {
    id: 'line',
    title: 'Utwórz pierwszą linię',
    description:
      'Przejdź do zakładki Linie i kliknij żółty przycisk „Nowa”. Nadaj linii numer (np. M1, 811 lub 6), nazwę oraz kolor, w którym autobusy będą jeździć po mapie.',
    tip: 'Numer linii pojawi się później na znacznikach autobusów i grafikach komunikatów.',
    targetTab: 'lines',
    actionLabel: 'Otwórz Linie',
    isDone: (s) => s.lines.length >= 1,
  },
  {
    id: 'route',
    title: 'Wyznacz trasę i kierunek powrotny',
    description:
      'W trybie „Kierunki i trasy” klikaj po kolei przystanki GTFS na mapie (min. 2 przystanki). Trasa ułoży się po drogach. Następnie kliknij „Utwórz powrót”, aby powstał kierunek B.',
    tip: 'Możesz ręcznie zmieniać czas przejazdu między kolejnymi przystankami.',
    targetTab: 'lines',
    actionLabel: 'Edytuj trasę',
    isDone: (s) =>
      s.lines.some((l) => l.directions.some((d) => d.stops.length >= 2)),
  },
  {
    id: 'brigade',
    title: 'Przypisz autobus, kierowcę i ułóż rozkład',
    description:
      'Przełącz na „Brygady i rozkłady”, wybierz jeden z 3 startowych autobusów i kierowcę z listy, a potem kliknij „Wygeneruj kursy A↔B”. Twoje autobusy płynnie ruszą na mapę!',
    tip: 'Autobusy kursują zgodnie z wybranym taktem (np. co 20 minut od 06:00 do 22:00).',
    targetTab: 'lines',
    actionLabel: 'Otwórz Brygady',
    isDone: (s) =>
      s.lines.some((l) =>
        l.brigades.some((b) => b.busId !== null && b.trips.length >= 1)
      ),
  },
  {
    id: 'announcement',
    title: 'Stwórz komunikat graficzny GZM',
    description:
      'Kliknij „Wywołaj zdarzenie” na mapie lub w zakładce Komunikaty. Następnie zaprojektuj plakat zmian w stylu Transport GZM (kafelki linii + schemat wyłączonych i objazdowych przystanków).',
    tip: 'Pasażerowie ocenią prostotę i doinformowanie — dobra grafika daje premię do budżetu.',
    targetTab: 'announcements',
    actionLabel: 'Otwórz Komunikaty',
    isDone: (s) => s.announcements.length >= 1,
  },
  {
    id: 'economy',
    title: 'Rozwijaj flotę, kadrę i budżet',
    description:
      'W zakładce Flota dokupisz autobusy (np. elektryczne lub przegubowe 18m), w Kierowcach zatrudnisz nową kadrę, a w Budżecie zmienisz cenę biletu i sprawdzisz bilans dnia.',
    tip: 'Do pełnego pliku stops.txt GZM i ustawień animacji wrócisz zawsze w zakładce Ustawienia.',
    targetTab: 'economy',
    actionLabel: 'Zobacz Budżet',
    isDone: (s) => s.buses.length > 3 || s.drivers.length > 3,
  },
];

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  state,
  activeTab,
  visible,
  onNavigateTab,
  onClose,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [minimized, setMinimized] = useState(false);

  const step = TUTORIAL_STEPS[stepIdx];
  const completedCount = TUTORIAL_STEPS.filter((st) => st.isDone(state)).length;
  const stepDone = step.isDone(state);

  // Reset step to first incomplete if reopened later
  useEffect(() => {
    if (!visible) return;
    const firstPending = TUTORIAL_STEPS.findIndex((st, i) => i > 0 && !st.isDone(state));
    if (firstPending >= 0 && stepIdx === 0 && state.lines.length > 0) {
      setStepIdx(firstPending);
    }
  }, [visible]);

  if (!visible) return null;

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="fixed bottom-4 right-4 z-[950] px-4 py-2.5 rounded-xl bg-[#0D1016] border border-[#F5B700]/80 text-white shadow-2xl hover:bg-[#161B26] transition-all flex items-center gap-2.5 anim-scale-in"
      >
        <BookOpen className="w-4 h-4 text-[#F5B700]" />
        <span className="text-xs font-bold">
          Samouczek ({stepIdx + 1}/{TUTORIAL_STEPS.length})
        </span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-[950] w-[360px] max-w-[calc(100vw-2rem)] bg-[#0D1016]/95 backdrop-blur border border-[#F5B700]/70 rounded-2xl shadow-2xl overflow-hidden anim-scale-in">
      {/* Header */}
      <div className="px-4 py-3 bg-[#12161F] border-b border-[#1E2533] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#F5B700]" />
          <span className="text-xs font-bold text-white">
            Samouczek · Krok {stepIdx + 1} z {TUTORIAL_STEPS.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="p-1 text-slate-400 hover:text-white rounded"
            title="Zwiń samouczek"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded"
            title="Zamknij samouczek"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-[#1E2533]">
        <div
          className="h-full bg-[#F5B700] transition-all duration-300"
          style={{ width: `${((stepIdx + 1) / TUTORIAL_STEPS.length) * 100}%` }}
        />
      </div>

      {/* Body */}
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-bold text-white leading-snug">{step.title}</h3>
          {stepIdx > 0 && stepDone && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Gotowe
            </span>
          )}
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">{step.description}</p>

        <div className="p-2.5 rounded-lg bg-[#12161F] border border-[#1E2533] text-[11px] text-slate-400">
          {step.tip}
        </div>

        {activeTab !== step.targetTab && (
          <button
            type="button"
            onClick={() => onNavigateTab(step.targetTab)}
            className="w-full py-1.5 text-xs font-bold bg-[#1B2230] border border-[#2E3A50] text-[#F5B700] rounded-lg hover:bg-[#263042] transition-colors"
          >
            {step.actionLabel}
          </button>
        )}

        {/* Navigation footer */}
        <div className="pt-2 border-t border-[#1E2533] flex items-center justify-between gap-2">
          <div className="text-[11px] font-mono text-slate-500">
            Ukończono: {completedCount}/{TUTORIAL_STEPS.length}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-300 bg-[#12161F] border border-[#273041] rounded-lg hover:text-white disabled:opacity-35 inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            {stepIdx < TUTORIAL_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  const next = TUTORIAL_STEPS[stepIdx + 1];
                  setStepIdx(stepIdx + 1);
                  if (next.targetTab !== activeTab) {
                    onNavigateTab(next.targetTab);
                  }
                }}
                className="px-3.5 py-1.5 text-xs font-bold bg-[#F5B700] text-[#050608] rounded-lg hover:bg-[#fbbf24] inline-flex items-center gap-1"
              >
                Dalej
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 text-xs font-bold bg-emerald-500 text-[#050608] rounded-lg hover:bg-emerald-400"
              >
                Zakończ
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
