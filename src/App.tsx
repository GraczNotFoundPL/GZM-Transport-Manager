import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Map as MapIcon,
  Route,
  Megaphone,
  Bus,
  Users,
  Wallet,
  Settings,
  Play,
  Pause,
  LogOut,
  Shield,
  Bell,
} from 'lucide-react';
import {
  ActiveIncident,
  AnnouncementChannel,
  AnnouncementRecord,
  AnnouncementTone,
  AppTab,
  BusLine,
  BusModel,
  BusStop,
  CityConfig,
  DEFAULT_SETTINGS,
  DetourRoute,
  DifficultyMode,
  Driver,
  GameSettings,
  GameState,
  GraphicAnnouncementData,
  PolicySettings,
  StreetClosureReason,
  ToastMessage,
  Transaction,
} from './types/transit';
import { BUS_CATALOG, generateDriverCandidate } from './data/catalog';
import { getBuiltinGzmStops } from './data/gzmGtfsStops';
import { clearGtfsStopsFromIdb, loadGtfsStopsFromIdb, saveGtfsStopsToIdb } from './services/gtfsStorage';
import { evaluateAnnouncement } from './services/announcementEvaluator';
import {
  computeActiveBuses,
  createInitialCityState,
  formatClockFull,
  formatPln,
  getClosureRequirements,
  spawnMassEventIncident,
  spawnRandomIncident,
  spawnReplacementBusIncident,
  spawnStreetClosureIncident,
} from './services/simulationEngine';
import { CitySetupModal } from './components/CitySetupModal';
import { MapWorkspace } from './components/MapWorkspace';
import { LinesEditorView } from './components/LinesEditorView';
import { AnnouncementsView } from './components/AnnouncementsView';
import { FleetView } from './components/FleetView';
import { DriversView } from './components/DriversView';
import { EconomyView } from './components/EconomyView';
import { SettingsView } from './components/SettingsView';
import { TutorialOverlay } from './components/TutorialOverlay';
import { CustomStopInput } from './components/CustomStopModal';
import { LoginScreen } from './components/LoginScreen';
import { BetaWelcomeModal } from './components/BetaWelcomeModal';
import { AdminView } from './components/AdminView';
import { MaintenanceScreen } from './components/MaintenanceScreen';
import { RemoteNotificationsModal } from './components/RemoteNotificationsModal';
import { WhatsNewModal } from './components/WhatsNewModal';
import { UpdateBanner } from './components/UpdateBanner';
import {
  APP_VERSION,
  WHATS_NEW_STORAGE_PREFIX,
  isRemoteVersionNewer,
} from './constants/version';
import {
  BroadcastNotification,
  DEFAULT_SYSTEM_STATUS,
  SystemStatusDoc,
  subscribeActiveNotifications,
  subscribeBetaAccountStatus,
  subscribeSystemStatus,
} from './services/remoteService';
import { AuthSession } from './data/authUsers';

const STORAGE_KEY = 'takt_gzm_v3';
const TUTORIAL_DISMISSED_KEY = 'takt_tutorial_dismissed_v1';
const AUTH_SESSION_KEY = 'tgm_operator_session_v1';
const SEEN_NOTIFS_KEY = 'tgm_seen_notifications_v1';

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: React.ReactNode }> = [
  { id: 'map', label: 'Mapa', icon: <MapIcon className="w-4 h-4" /> },
  { id: 'lines', label: 'Linie', icon: <Route className="w-4 h-4" /> },
  { id: 'announcements', label: 'Komunikaty', icon: <Megaphone className="w-4 h-4" /> },
  { id: 'fleet', label: 'Flota', icon: <Bus className="w-4 h-4" /> },
  { id: 'drivers', label: 'Kierowcy', icon: <Users className="w-4 h-4" /> },
  { id: 'economy', label: 'Budżet', icon: <Wallet className="w-4 h-4" /> },
  { id: 'settings', label: 'Ustawienia', icon: <Settings className="w-4 h-4" /> },
];

const SPEEDS = [
  { label: '1×', value: 1 },
  { label: '5×', value: 5 },
  { label: '15×', value: 15 },
  { label: '60×', value: 60 },
];

function appendTx(transactions: Transaction[], tx: Omit<Transaction, 'id'>): Transaction[] {
  return [
    { ...tx, id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
    ...transactions,
  ].slice(0, 120);
}

export default function App() {
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => {
    try {
      const saved =
        localStorage.getItem(AUTH_SESSION_KEY) ??
        sessionStorage.getItem(AUTH_SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AuthSession;
        if (parsed && parsed.username && parsed.displayName) {
          if (parsed.mustChangePassword) {
            localStorage.removeItem(AUTH_SESSION_KEY);
            sessionStorage.removeItem(AUTH_SESSION_KEY);
            return null;
          }
          return parsed;
        }
      }
    } catch {
      // ignore corrupted session
    }
    return null;
  });
  const [logoutNotice, setLogoutNotice] = useState<string | null>(null);
  const [showBetaThanks, setShowBetaThanks] = useState(false);
  const [showWhatsNew, setShowWhatsNew] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(`${WHATS_NEW_STORAGE_PREFIX}${APP_VERSION}`);
    } catch {
      return true;
    }
  });
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const [pendingEditorLineId, setPendingEditorLineId] = useState<string | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatusDoc>(DEFAULT_SYSTEM_STATUS);
  const [remoteNotifications, setRemoteNotifications] = useState<BroadcastNotification[]>([]);
  const [seenNotifIds, setSeenNotifIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SEEN_NOTIFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [notifModalForceOpen, setNotifModalForceOpen] = useState(false);

  const [gameState, setGameState] = useState<GameState | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as GameState;
        if (parsed && parsed.initialized && parsed.city) {
          return {
            ...parsed,
            gtfsSource: parsed.gtfsSource ?? 'Wbudowana paczka GZM GTFS',
            settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
            buses: parsed.buses.map((b) => ({
              ...b,
              cleanliness: b.cleanliness ?? 100,
            })),
            ticketInspectorsCount: parsed.ticketInspectorsCount ?? 0,
            todayFareFines: parsed.todayFareFines ?? 0,
          };
        }
      }
    } catch {
      // ignore corrupted save
    }
    return null;
  });

  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('map');
  const [pendingIncidentForComposer, setPendingIncidentForComposer] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [simSpeed, setSimSpeed] = useState(2);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [tutorialVisible, setTutorialVisible] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(TUTORIAL_DISMISSED_KEY);
    } catch {
      return true;
    }
  });

  // Live ref read by 60 FPS TransitMap requestAnimationFrame loop!
  const simStateRef = useRef<GameState | null>(gameState);
  simStateRef.current = gameState;
  const tutorialVisibleRef = useRef<boolean>(tutorialVisible);
  tutorialVisibleRef.current = tutorialVisible;

  const economyAccumulatorRef = useRef(0);
  const incidentTimerRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  const pushToast = (title: string, subtitle?: string, kind: ToastMessage['kind'] = 'info') => {
    setToast({ id: String(Date.now()), title, subtitle, kind });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  };

  // Subscribe to live remote maintenance mode & broadcast notifications
  useEffect(() => {
    const unsubStatus = subscribeSystemStatus(
      (status) => setSystemStatus(status),
      () => {
        // fail gracefully when offline
      }
    );
    const unsubNotifs = subscribeActiveNotifications(
      (items) => setRemoteNotifications(items),
      () => {
        // fail gracefully when offline
      }
    );
    return () => {
      unsubStatus();
      unsubNotifs();
    };
  }, []);

  const unreadRemoteNotifications = useMemo(
    () => remoteNotifications.filter((n) => !seenNotifIds.includes(n.id)),
    [remoteNotifications, seenNotifIds]
  );

  const handleDismissRemoteNotifications = () => {
    const allIds = Array.from(new Set([...seenNotifIds, ...remoteNotifications.map((n) => n.id)]));
    setSeenNotifIds(allIds);
    setNotifModalForceOpen(false);
    try {
      localStorage.setItem(SEEN_NOTIFS_KEY, JSON.stringify(allIds.slice(-100)));
    } catch {
      // ignore
    }
  };

  // Hydrate full GTFS stops from IndexedDB on load if a large stops.txt was imported
  useEffect(() => {
    let active = true;
    loadGtfsStopsFromIdb().then((stored) => {
      if (!active || !stored || !stored.stops?.length) return;
      setGameState((prev) => {
        if (!prev) return prev;
        const custom = prev.stops.filter((s) => s.isCustom);
        const mergedMap = new Map<string, BusStop>();
        for (const s of stored.stops) mergedMap.set(s.id, s);
        for (const s of custom) mergedMap.set(s.id, s);
        // Preserve any stops referenced by lines even if from another import
        for (const s of prev.stops) {
          if (!mergedMap.has(s.id)) mergedMap.set(s.id, s);
        }
        return {
          ...prev,
          stops: Array.from(mergedMap.values()),
          gtfsSource: stored.sourceLabel,
        };
      });
    });
    return () => {
      active = false;
    };
  }, []);

  // Save compact game state to localStorage (keep stops list lightweight so >5000 GTFS stops never overflow quota!)
  useEffect(() => {
    if (!gameState) return;
    try {
      const compactStops =
        gameState.stops.length > 400
          ? (() => {
              const referenced = new Set<string>();
              for (const l of gameState.lines) {
                for (const d of l.directions) {
                  for (const s of d.stops) referenced.add(s.stopId);
                }
              }
              return gameState.stops.filter((s) => s.isCustom || referenced.has(s.id));
            })()
          : gameState.stops;

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ ...gameState, stops: compactStops })
      );
    } catch {
      // quota safe
    }
  }, [gameState]);

  // Simulation tick (updates clock, economics, incidents, stats; map smoothly glides at 60 FPS!)
  useEffect(() => {
    if (!authSession || !gameState || paused || systemStatus.maintenanceEnabled) return;

    const timer = window.setInterval(() => {
      setGameState((prev) => {
        if (!prev || !prev.city) return prev;

        const deltaGameMin = 0.25 * simSpeed;
        let nextTime = prev.timeMinutes + deltaGameMin;
        let nextDay = prev.day;
        let dailyStats = prev.dailyStats;
        let todayRevenue = prev.todayRevenue;
        let todayExpenses = prev.todayExpenses;
        let todayPassengers = prev.todayPassengers;
        let todayKm = prev.todayKm;
        let todayOnTimeSamples = prev.todayOnTimeSamples;
        let todayTotalSamples = prev.todayTotalSamples;
        let todayFareFines = prev.todayFareFines ?? 0;
        let satisfaction = prev.satisfaction;
        let cash = prev.cash;
        let transactions = prev.transactions;
        let buses = prev.buses;
        let incidents = prev.incidents;

        if (nextTime >= 1440) {
          nextTime -= 1440;
          const onTimePct =
            todayTotalSamples > 0
              ? Math.round((todayOnTimeSamples / todayTotalSamples) * 100)
              : 100;
          dailyStats = [
            ...dailyStats,
            {
              day: nextDay,
              revenue: Math.round(todayRevenue),
              expenses: Math.round(todayExpenses),
              passengers: todayPassengers,
              kmDriven: Number(todayKm.toFixed(1)),
              onTimePercent: onTimePct,
              avgSatisfaction: Math.round(prev.satisfaction),
            },
          ].slice(-30);

          const payroll = prev.drivers.reduce((acc, d) => acc + d.dailySalary, 0);
          const maintMult =
            prev.policies.maintenanceBudget === 'premium'
              ? 1.35
              : prev.policies.maintenanceBudget === 'economy'
              ? 0.72
              : 1.0;
          const fixedMaint = Math.round(
            buses.reduce((acc, b) => {
              const m = BUS_CATALOG.find((c) => c.id === b.modelId);
              return acc + (m?.dailyFixedMaintenance ?? 180);
            }, 0) * maintMult
          );
          const loanInterest = Math.round(prev.loanBalance * 0.008);

          const inspectorsCount = prev.ticketInspectorsCount ?? 0;
          const inspectorPayroll = inspectorsCount * 240;

          if (payroll > 0) {
            cash -= payroll;
            transactions = appendTx(transactions, {
              day: nextDay + 1,
              minute: 0,
              category: 'salaries',
              description: `Dzienne wynagrodzenia kierowców (${prev.drivers.length} os.)`,
              amount: -payroll,
            });
          }
          if (inspectorPayroll > 0) {
            cash -= inspectorPayroll;
            transactions = appendTx(transactions, {
              day: nextDay + 1,
              minute: 0,
              category: 'salaries',
              description: `Dzienne wynagrodzenia kontrolerów (${inspectorsCount} os.)`,
              amount: -inspectorPayroll,
            });
          }
          if (fixedMaint > 0) {
            cash -= fixedMaint;
            transactions = appendTx(transactions, {
              day: nextDay + 1,
              minute: 0,
              category: 'maintenance',
              description: `Obsługa zajezdni GZM (${buses.length} poj.)`,
              amount: -fixedMaint,
            });
          }
          if (loanInterest > 0) {
            cash -= loanInterest;
            transactions = appendTx(transactions, {
              day: nextDay + 1,
              minute: 0,
              category: 'fine',
              description: 'Dzienne odsetki od kredytu bankowego',
              amount: -loanInterest,
            });
          }

          todayRevenue = 0;
          todayExpenses = 0;
          todayPassengers = 0;
          todayKm = 0;
          todayOnTimeSamples = 0;
          todayTotalSamples = 0;
          todayFareFines = 0;
          nextDay += 1;
        }

        let incidentsChanged = false;
        const checkedIncidents = incidents.map((inc) => {
          if (inc.resolved) return inc;
          const elapsed = (nextDay - inc.startedAtDay) * 1440 + (nextTime - inc.startedAtMin);
          if (elapsed >= inc.durationMinutes) {
            incidentsChanged = true;
            return { ...inc, resolved: true };
          }
          return inc;
        });
        if (incidentsChanged) {
          incidents = checkedIncidents;
        }

        economyAccumulatorRef.current += deltaGameMin;
        incidentTimerRef.current += deltaGameMin;
        let totalPassengersServed = prev.totalPassengersServed;

        if (economyAccumulatorRef.current >= 6) {
          const stepMin = economyAccumulatorRef.current;
          economyAccumulatorRef.current = 0;

          const activeNow = computeActiveBuses({
            ...prev,
            timeMinutes: nextTime,
            day: nextDay,
            incidents,
          });
          if (activeNow.length > 0) {
            let stepTicketRev = 0;
            let stepSubsidy = 0;
            let stepFuelCost = 0;
            let stepPax = 0;
            let stepKm = 0;
            let onTimeHits = 0;
            const updatedBusWear = new Map<string, number>();

            for (const b of activeNow) {
              const owned = buses.find((ob) => ob.id === b.busId);
              const model = owned
                ? BUS_CATALOG.find((m) => m.id === owned.modelId)
                : BUS_CATALOG[1];
              const driver = b.driverId ? prev.drivers.find((d) => d.id === b.driverId) : null;
              const km = (Math.max(12, b.speedKmh) / 60) * stepMin;
              const boarded = Math.max(1, Math.round(b.passengers * 0.22 * (stepMin / 6)));

              const ecoDiscount = driver ? 1 - (driver.ecoDriving / 100) * 0.14 : 1;
              const ecoSubsidyBonus = model && model.ecoScore >= 90 ? 1.18 : 1.0;

              stepKm += km;
              stepPax += boarded;
              stepTicketRev += boarded * prev.policies.ticketPrice;
              stepSubsidy += km * prev.city.subsidyPerKm * ecoSubsidyBonus;
              stepFuelCost += km * (model?.operatingCostPerKm ?? 2.8) * ecoDiscount;
              if (b.delayMin < 4) onTimeHits++;
              updatedBusWear.set(b.busId, km);
            }

            const inspectorsCount = prev.ticketInspectorsCount ?? 0;
            const evasionRatio = Math.max(0.02, 0.14 - inspectorsCount * 0.02);
            const effectiveTicketRev = stepTicketRev * (1 - evasionRatio);
            const stepFines =
              inspectorsCount > 0 && Math.random() < Math.min(0.65, 0.18 * inspectorsCount)
                ? Math.round(stepPax * evasionRatio * 0.55 * 110)
                : 0;

            const totalStepRev = effectiveTicketRev + stepSubsidy + stepFines;
            cash += totalStepRev - stepFuelCost;
            todayRevenue += totalStepRev;
            todayExpenses += stepFuelCost;
            todayPassengers += stepPax;
            totalPassengersServed += stepPax;
            todayKm += stepKm;
            todayOnTimeSamples += onTimeHits;
            todayTotalSamples += activeNow.length;
            todayFareFines += stepFines;

            const wearRate =
              prev.policies.maintenanceBudget === 'premium'
                ? 0.012
                : prev.policies.maintenanceBudget === 'economy'
                ? 0.032
                : 0.02;
            buses = buses.map((b) => {
              const km = updatedBusWear.get(b.id);
              if (!km) return b;
              return {
                ...b,
                mileageKm: b.mileageKm + km,
                condition: Math.max(20, b.condition - km * wearRate),
                cleanliness: Math.max(10, (b.cleanliness ?? 100) - km * 0.085),
              };
            });

            // Cleanliness gently impacts passenger satisfaction
            const avgClean =
              buses.reduce((acc, b) => acc + (b.cleanliness ?? 100), 0) / Math.max(1, buses.length);
            if (avgClean < 45) {
              satisfaction = Math.max(20, satisfaction - 0.12);
            } else if (avgClean > 82 && satisfaction < 95) {
              satisfaction = Math.min(100, satisfaction + 0.04);
            }

            if (stepFines >= 100) {
              transactions = appendTx(transactions, {
                day: nextDay,
                minute: nextTime,
                category: 'fare_fine',
                description: `Mandaty wystawione przez kontrolerów (${inspectorsCount} os.)`,
                amount: stepFines,
              });
            }

            if (Math.floor(nextTime / 60) !== Math.floor(prev.timeMinutes / 60)) {
              transactions = appendTx(transactions, {
                day: nextDay,
                minute: nextTime,
                category: 'tickets',
                description: `Wpływy godzinowe z biletów i dopłat ZTM (${activeNow.length} bryg.)`,
                amount: Math.round((effectiveTicketRev + stepSubsidy) * 6),
              });
            }
          }
        }

        // Block ALL random incidents while the tutorial is active!
        if (tutorialVisibleRef.current) {
          incidentTimerRef.current = 0;
        } else {
          const activeIncidentCount = incidents.filter((i) => !i.resolved).length;
          const freqCfg = prev.settings?.incidentFrequency ?? 'normal';
          const intervalMin =
            freqCfg === 'high' ? 90 : freqCfg === 'low' ? 320 : 170;
          if (
            freqCfg !== 'off' &&
            incidentTimerRef.current >= intervalMin &&
            activeIncidentCount < 2 &&
            nextTime > 420 &&
            nextTime < 1260 &&
            Math.random() < 0.35
          ) {
            incidentTimerRef.current = 0;
            const inc = spawnRandomIncident({ ...prev, timeMinutes: nextTime, day: nextDay });
            if (inc) {
              incidents = [inc, ...incidents];
              if (prev.settings?.autoPauseOnMajorIncident && inc.severity === 'high') {
                setPaused(true);
              }
            }
          }
        }

        return {
          ...prev,
          day: nextDay,
          timeMinutes: nextTime,
          cash,
          satisfaction,
          buses,
          incidents,
          transactions,
          dailyStats,
          todayRevenue,
          todayExpenses,
          todayPassengers,
          todayKm,
          todayOnTimeSamples,
          todayTotalSamples,
          totalPassengersServed,
          todayFareFines,
        };
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, [Boolean(authSession), Boolean(gameState), paused, simSpeed, systemStatus.maintenanceEnabled]);

  const activeBuses = useMemo(
    () => (gameState ? computeActiveBuses(gameState) : []),
    [gameState]
  );

  const handleStartCity = async (
    city: CityConfig,
    difficulty: DifficultyMode,
    customStops?: BusStop[],
    gtfsLabel?: string
  ) => {
    setLoadingMessage('Wczytywanie przystanków GTFS dla całej Metropolii GZM...');
    // Always load ALL GZM stops so no city outside the center disappears!
    const stops =
      customStops && customStops.length >= 4
        ? customStops
        : getBuiltinGzmStops();
    const sourceLabel = gtfsLabel ?? 'Wbudowana paczka GZM GTFS';
    await saveGtfsStopsToIdb(stops, sourceLabel);
    setLoadingMessage('Przygotowywanie czystej sieci GZM...');
    const initialState = await createInitialCityState(city, stops, difficulty, sourceLabel);
    try {
      localStorage.removeItem(TUTORIAL_DISMISSED_KEY);
    } catch {
      // ignore storage errors
    }
    setTutorialVisible(true);
    setGameState(initialState);
    setLoadingMessage(null);
    setActiveTab('map');
    setPaused(false);
    pushToast(`Uruchomiono Transport GZM Manager`, `${city.name} · ${stops.length} przystanków z GTFS`, 'success');
  };

  const handleLogin = (session: AuthSession, remember: boolean) => {
    try {
      if (remember) {
        localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
        sessionStorage.removeItem(AUTH_SESSION_KEY);
      } else {
        sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
        localStorage.removeItem(AUTH_SESSION_KEY);
      }
    } catch {
      // ignore storage errors
    }
    setLogoutNotice(null);
    setAuthSession(session);
    setShowBetaThanks(true);
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem(AUTH_SESSION_KEY);
      sessionStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
    setShowBetaThanks(false);
    setAuthSession(null);
    setLogoutNotice(null);
    if (activeTab === 'admin') {
      setActiveTab('map');
    }
  };

  const handleLogoutWithNotice = (noticeMessage: string) => {
    handleLogout();
    setLogoutNotice(noticeMessage);
  };

  // Immediately kick live or remembered session if admin disables account or triggers password reset
  useEffect(() => {
    if (!authSession?.username) return;
    const localSessionVersion = authSession.sessionVersion ?? 1;
    return subscribeBetaAccountStatus(authSession.username, localSessionVersion, (reason) => {
      if (reason === 'blocked') {
        handleLogoutWithNotice('Twoje konto zostało zablokowane przez administratora.');
        pushToast('Konto zablokowane', 'Administrator zawiesił dostęp dla tego loginu.', 'warning');
      } else if (reason === 'password_reset') {
        handleLogoutWithNotice(
          'Administrator wymusił reset hasła. Zaloguj się starym hasłem, aby ustawić nowe.'
        );
        pushToast(
          'Wymagany reset hasła',
          'Zaloguj się ponownie starym hasłem, aby ustawić nowe.',
          'warning'
        );
      } else {
        handleLogoutWithNotice(
          'Twoja sesja wygasła (zmieniono hasło lub zresetowano sesję). Zaloguj się ponownie.'
        );
        pushToast('Sesja wygasła', 'Zaloguj się ponownie.', 'warning');
      }
    });
  }, [authSession?.username, authSession?.sessionVersion]);

  const handleAdminAddCash = (amount: number) => {
    setGameState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        cash: prev.cash + amount,
        transactions: appendTx(prev.transactions, {
          day: prev.day,
          minute: prev.timeMinutes,
          category: amount >= 0 ? 'bonus' : 'fine',
          description: 'Korekta salda (Admin)',
          amount,
        }),
      };
    });
    pushToast('Saldo zaktualizowane', `${amount >= 0 ? '+' : ''}${formatPln(amount)}`, 'info');
  };

  const handleAdminClearLoan = () => {
    setGameState((prev) => (prev ? { ...prev, loanBalance: 0 } : prev));
    pushToast('Kredyt wyzerowany', 'Saldo zadłużenia wynosi 0 zł', 'success');
  };

  const handleAdminMaxSatisfaction = () => {
    setGameState((prev) => (prev ? { ...prev, satisfaction: 100 } : prev));
    pushToast('Zadowolenie pasażerów', 'Ustawiono 100%', 'success');
  };

  const handleAdminSetTime = (minutes: number, advanceDay = false) => {
    setGameState((prev) =>
      prev
        ? {
            ...prev,
            timeMinutes: minutes,
            day: advanceDay ? prev.day + 1 : prev.day,
          }
        : prev
    );
    pushToast('Zmieniono czas symulacji', advanceDay ? 'Nowy dzień · 06:00' : 'Zegar przestawiony', 'info');
  };

  const handleAdminResolveAllIncidents = () => {
    setGameState((prev) =>
      prev
        ? {
            ...prev,
            incidents: prev.incidents.map((i) => ({ ...i, resolved: true })),
          }
        : prev
    );
    pushToast('Zakończono wszystkie zdarzenia', 'Wszystkie ulice są przejezdne', 'success');
  };

  const handleAdminRepairAllBuses = () => {
    setGameState((prev) =>
      prev
        ? {
            ...prev,
            buses: prev.buses.map((b) => ({ ...b, condition: 100, fuelLevel: 100 })),
          }
        : prev
    );
    pushToast('Flota naprawiona', 'Wszystkie pojazdy mają 100% sprawności', 'success');
  };

  const handleAdminWashAllBuses = () => {
    setGameState((prev) =>
      prev
        ? {
            ...prev,
            buses: prev.buses.map((b) => ({ ...b, cleanliness: 100 })),
          }
        : prev
    );
    pushToast('Flota umyta', 'Wszystkie pojazdy mają 100% czystości', 'success');
  };

  const handleAdminGrantBus = (modelId: string) => {
    const model = BUS_CATALOG.find((m) => m.id === modelId);
    if (!model) return;
    setGameState((prev) => {
      if (!prev) return prev;
      const num = prev.buses.length + 101;
      return {
        ...prev,
        buses: [
          ...prev.buses,
          {
            id: `bus-${Date.now()}`,
            fleetNumber: `ZTM-${num}`,
            modelId: model.id,
            condition: 100,
            mileageKm: 0,
            purchasedDay: prev.day,
            inMaintenanceUntilDay: null,
            fuelLevel: 100,
          },
        ],
      };
    });
    pushToast('Dodano pojazd testowy', `${model.manufacturer} ${model.model}`, 'success');
  };

  const handleAdminFreeRefreshCandidates = () => {
    setGameState((prev) =>
      prev
        ? {
            ...prev,
            candidatePool: Array.from({ length: 6 }, (_, i) =>
              generateDriverCandidate(`cand-${Date.now()}-${i}`)
            ),
          }
        : prev
    );
    pushToast('Odświeżono listę kandydatów', 'Bez opłaty rekrutacyjnej', 'info');
  };

  const handleResetGame = () => {
    localStorage.removeItem(STORAGE_KEY);
    void clearGtfsStopsFromIdb();
    setGameState(null);
    setActiveTab('map');
  };

  const handleImportSave = (imported: GameState) => {
    const normalized: GameState = {
      ...imported,
      gtfsSource: imported.gtfsSource ?? 'Zaimportowany zapis (.json)',
      settings: { ...DEFAULT_SETTINGS, ...(imported.settings ?? {}) },
      buses: (imported.buses ?? []).map((b) => ({
        ...b,
        cleanliness: b.cleanliness ?? 100,
      })),
      drivers: imported.drivers ?? [],
      candidatePool: imported.candidatePool ?? [],
      incidents: imported.incidents ?? [],
      announcements: imported.announcements ?? [],
      transactions: imported.transactions ?? [],
      dailyStats: imported.dailyStats ?? [],
      ticketInspectorsCount: imported.ticketInspectorsCount ?? 0,
      todayFareFines: imported.todayFareFines ?? 0,
    };
    void saveGtfsStopsToIdb(normalized.stops, normalized.gtfsSource);
    setPaused(true);
    setTutorialVisible(false);
    setGameState(normalized);
    pushToast(
      'Wczytano zapis gry',
      `${normalized.city?.name ?? 'GZM'} · dzień ${normalized.day} (pauza)`,
      'success'
    );
  };

  const handleAddCustomStop = (data: CustomStopInput): BusStop => {
    const newStop: BusStop = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: data.name,
      stopCode: data.stopCode || undefined,
      cityName: data.cityName || undefined,
      lat: data.lat,
      lon: data.lon,
      street: data.street || 'Przystanek dodany ręcznie',
      isCustom: true,
      demand: data.demand,
      shelter: data.shelter,
    };
    setGameState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        stops: [...prev.stops, newStop],
      };
    });
    pushToast('Utworzono przystanek', newStop.name, 'success');
    return newStop;
  };

  const handleTriggerIncident = () => {
    setGameState((prev) => {
      if (!prev) return prev;
      const inc = spawnRandomIncident(prev);
      if (!inc) return prev;
      pushToast(
        inc.requiresDetour ? 'Zamknięcie ulicy!' : 'Nowe utrudnienie w ruchu!',
        `${inc.title} · ${inc.streetName}`,
        'warning'
      );
      return { ...prev, incidents: [inc, ...prev.incidents] };
    });
  };

  const handleTriggerStreetClosure = (reason: StreetClosureReason) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const inc = spawnStreetClosureIncident(prev, reason);
      if (!inc) return prev;
      const reqCount = getClosureRequirements(inc, prev.lines).length;
      pushToast(
        inc.title,
        reqCount > 0
          ? `${inc.streetName} · Wyznacz objazd dla ${reqCount} kierunków`
          : `${inc.streetName} · Brak aktywnych linii na tym odcinku`,
        'warning'
      );
      if (prev.settings?.autoPauseOnMajorIncident) {
        setPaused(true);
      }
      return { ...prev, incidents: [inc, ...prev.incidents] };
    });
  };

  const handleTriggerMassEvent = () => {
    setGameState((prev) => {
      if (!prev) return prev;
      const inc = spawnMassEventIncident(prev);
      if (!inc) return prev;
      pushToast(
        'Wydarzenie masowe!',
        `${inc.title} · +${Math.round((inc.demandBoostFactor ?? 0.6) * 100)}% popytu`,
        'info'
      );
      return { ...prev, incidents: [inc, ...prev.incidents] };
    });
  };

  const handleTriggerReplacementBus = () => {
    setGameState((prev) => {
      if (!prev) return prev;
      const inc = spawnReplacementBusIncident(prev);
      if (!inc) return prev;
      pushToast(
        'Awaria tramwaju!',
        `${inc.title} · Uruchom komunikację zastępczą (linia Z)`,
        'warning'
      );
      if (prev.settings?.autoPauseOnMajorIncident) {
        setPaused(true);
      }
      return { ...prev, incidents: [inc, ...prev.incidents] };
    });
  };

  const handleQuickCreateReplacementLine = (incident: ActiveIncident) => {
    const newId = `line-z-${Date.now()}`;
    setGameState((prev) => {
      if (!prev) return prev;
      const existingZ = prev.lines.filter((l) => l.number.toUpperCase().startsWith('Z')).length;
      const num = `Z${existingZ + 1}`;
      const dirId = `dir-${Date.now()}-A`;
      const newLine: BusLine = {
        id: newId,
        number: num,
        name: `Zastępcza: ${incident.streetName.slice(0, 32)}`,
        color: '#EF4444',
        lineType: 'replacement',
        active: true,
        directions: [
          {
            id: dirId,
            code: 'A',
            name: 'Trasa zastępcza A',
            headsign: 'Kliknij przystanki na mapie',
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
      return { ...prev, lines: [...prev.lines, newLine] };
    });
    setPendingEditorLineId(newId);
    setActiveTab('lines');
    pushToast('Utworzono linię zastępczą', 'Kliknij przystanki na mapie, aby wytyczyć trasę Z.', 'success');
  };

  const handleSaveDetour = (
    incidentId: string,
    lineId: string,
    directionId: string,
    detour: DetourRoute
  ) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const line = prev.lines.find((l) => l.id === lineId);
      const dir = line?.directions.find((d) => d.id === directionId);
      const updatedIncidents = prev.incidents.map((inc) => {
        if (inc.id !== incidentId) return inc;
        const prevLineDetours = inc.detours?.[lineId] ?? {};
        return {
          ...inc,
          detours: {
            ...(inc.detours ?? {}),
            [lineId]: {
              ...prevLineDetours,
              [directionId]: detour,
            },
          },
        };
      });
      const updatedInc = updatedIncidents.find((i) => i.id === incidentId);
      if (updatedInc) {
        const reqs = getClosureRequirements(updatedInc, prev.lines);
        const done = reqs.filter((r) => r.hasDetour).length;
        if (reqs.length > 0 && done === reqs.length) {
          pushToast(
            'Wszystkie objazdy gotowe!',
            `Wyznaczono objazd dla wszystkich ${done} kierunków. Możesz teraz stworzyć grafikę GZM.`,
            'success'
          );
        } else {
          pushToast(
            `Zapisano objazd ${line?.number ?? ''} · Kier. ${dir?.code ?? ''}`,
            `Gotowe kierunki: ${done}/${reqs.length}`,
            'success'
          );
        }
      }
      return { ...prev, incidents: updatedIncidents };
    });
  };

  const handleResolveIncident = (incidentId: string) => {
    setGameState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        incidents: prev.incidents.map((i) =>
          i.id === incidentId ? { ...i, resolved: true } : i
        ),
      };
    });
    pushToast('Utrudnienie zakończone', 'Ruch wraca do rozkładu.', 'success');
  };

  const handleUpdateLines = (lines: BusLine[]) => {
    setGameState((prev) => (prev ? { ...prev, lines } : prev));
  };

  const handlePublishAnnouncement = (
    incidentId: string,
    text: string,
    channels: AnnouncementChannel[],
    tone: AnnouncementTone,
    graphic: GraphicAnnouncementData
  ): AnnouncementRecord | null => {
    if (!gameState) return null;
    const incident = gameState.incidents.find((i) => i.id === incidentId);
    if (!incident) return null;

    const evaluation = evaluateAnnouncement(
      text,
      channels,
      tone,
      incident,
      gameState.lines,
      gameState.stops,
      graphic
    );
    const record: AnnouncementRecord = {
      id: `ann-${Date.now()}`,
      incidentId,
      incidentTitle: incident.title,
      text: text.trim(),
      channels,
      tone,
      graphic,
      publishedAtDay: gameState.day,
      publishedAtMin: Math.floor(gameState.timeMinutes),
      evaluation,
    };

    setGameState((prev) => {
      if (!prev) return prev;
      const nextCash = prev.cash + evaluation.reputationBonusPln;
      const nextSat = Math.max(
        15,
        Math.min(100, prev.satisfaction + evaluation.satisfactionDelta)
      );
      const nextBoost = Math.max(
        -0.2,
        Math.min(0.25, prev.ridershipBoost + evaluation.ridershipMultiplierDelta)
      );
      const nextTx =
        evaluation.reputationBonusPln !== 0
          ? appendTx(prev.transactions, {
              day: prev.day,
              minute: prev.timeMinutes,
              category: evaluation.reputationBonusPln > 0 ? 'bonus' : 'fine',
              description: `Ocena grafiki GZM (${evaluation.overallScore}/100): ${incident.title}`,
              amount: evaluation.reputationBonusPln,
            })
          : prev.transactions;

      return {
        ...prev,
        cash: nextCash,
        satisfaction: nextSat,
        ridershipBoost: nextBoost,
        incidents: prev.incidents.map((i) =>
          i.id === incidentId ? { ...i, announced: true, announcementId: record.id } : i
        ),
        announcements: [record, ...prev.announcements],
        transactions: nextTx,
      };
    });

    pushToast(
      `Komunikat opublikowany (${evaluation.overallScore}/100)`,
      `Ocena ${evaluation.grade} · ${evaluation.reputationBonusPln >= 0 ? '+' : ''}${formatPln(evaluation.reputationBonusPln)}`,
      evaluation.overallScore >= 70 ? 'success' : 'warning'
    );

    return record;
  };

  const handleBuyBus = (model: BusModel) => {
    setGameState((prev) => {
      if (!prev || prev.cash < model.price) return prev;
      const num = prev.buses.length + 101;
      pushToast('Kupiono nowy autobus', `${model.manufacturer} ${model.model} (ZTM-${num})`, 'success');
      return {
        ...prev,
        cash: prev.cash - model.price,
        buses: [
          ...prev.buses,
          {
            id: `bus-${Date.now()}`,
            fleetNumber: `ZTM-${num}`,
            modelId: model.id,
            condition: 100,
            cleanliness: 100,
            mileageKm: 0,
            purchasedDay: prev.day,
            inMaintenanceUntilDay: null,
            fuelLevel: 100,
          },
        ],
        transactions: appendTx(prev.transactions, {
          day: prev.day,
          minute: prev.timeMinutes,
          category: 'bus_purchase',
          description: `Zakup: ${model.manufacturer} ${model.model}`,
          amount: -model.price,
        }),
      };
    });
  };

  const handleWashBus = (busId: string) => {
    const WASH_PRICE = 350;
    setGameState((prev) => {
      if (!prev || prev.cash < WASH_PRICE) return prev;
      const bus = prev.buses.find((b) => b.id === busId);
      if (!bus) return prev;
      pushToast('Autobus umyty', `${bus.fleetNumber} · czystość 100%`, 'success');
      return {
        ...prev,
        cash: prev.cash - WASH_PRICE,
        buses: prev.buses.map((b) => (b.id === busId ? { ...b, cleanliness: 100 } : b)),
        transactions: appendTx(prev.transactions, {
          day: prev.day,
          minute: prev.timeMinutes,
          category: 'wash',
          description: `Myjnia zajezdni — ${bus.fleetNumber}`,
          amount: -WASH_PRICE,
        }),
      };
    });
  };

  const handleWashAllBuses = () => {
    const WASH_PRICE = 350;
    setGameState((prev) => {
      if (!prev) return prev;
      const dirty = prev.buses.filter((b) => (b.cleanliness ?? 100) < 98);
      if (dirty.length === 0) return prev;
      const total = dirty.length * WASH_PRICE;
      if (prev.cash < total) return prev;
      pushToast('Flota umyta', `${dirty.length} poj. · ${formatPln(total)}`, 'success');
      return {
        ...prev,
        cash: prev.cash - total,
        buses: prev.buses.map((b) => ({ ...b, cleanliness: 100 })),
        transactions: appendTx(prev.transactions, {
          day: prev.day,
          minute: prev.timeMinutes,
          category: 'wash',
          description: `Myjnia zajezdni — cała flota (${dirty.length} poj.)`,
          amount: -total,
        }),
      };
    });
  };

  const handleHireInspector = () => {
    const HIRE_FEE = 1500;
    setGameState((prev) => {
      if (!prev || prev.cash < HIRE_FEE) return prev;
      const nextCount = (prev.ticketInspectorsCount ?? 0) + 1;
      pushToast('Zatrudniono kontrolera', `Łącznie w sieci: ${nextCount} os.`, 'success');
      return {
        ...prev,
        cash: prev.cash - HIRE_FEE,
        ticketInspectorsCount: nextCount,
        transactions: appendTx(prev.transactions, {
          day: prev.day,
          minute: prev.timeMinutes,
          category: 'salaries',
          description: `Rekrutacja kontrolera biletów (#${nextCount})`,
          amount: -HIRE_FEE,
        }),
      };
    });
  };

  const handleFireInspector = () => {
    setGameState((prev) => {
      if (!prev) return prev;
      const cur = prev.ticketInspectorsCount ?? 0;
      if (cur <= 0) return prev;
      pushToast('Zwolniono kontrolera', `Pozostało w sieci: ${cur - 1} os.`, 'info');
      return { ...prev, ticketInspectorsCount: cur - 1 };
    });
  };

  const handleRepairBus = (busId: string) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const bus = prev.buses.find((b) => b.id === busId);
      if (!bus) return prev;
      const cost = Math.max(0, Math.round((100 - bus.condition) * 420));
      if (prev.cash < cost) return prev;
      pushToast('Pojazd po serwisie', `${bus.fleetNumber} przywrócony do 100%`, 'success');
      return {
        ...prev,
        cash: prev.cash - cost,
        buses: prev.buses.map((b) => (b.id === busId ? { ...b, condition: 100 } : b)),
        transactions: appendTx(prev.transactions, {
          day: prev.day,
          minute: prev.timeMinutes,
          category: 'maintenance',
          description: `Serwis techniczny pojazdu ${bus.fleetNumber}`,
          amount: -cost,
        }),
      };
    });
  };

  const handleSellBus = (busId: string) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const bus = prev.buses.find((b) => b.id === busId);
      if (!bus) return prev;
      const model = BUS_CATALOG.find((m) => m.id === bus.modelId) ?? BUS_CATALOG[1];
      const resell = Math.round(model.price * (0.45 + (bus.condition / 100) * 0.25));
      pushToast('Sprzedano pojazd', `${bus.fleetNumber} za ${formatPln(resell)}`, 'info');
      return {
        ...prev,
        cash: prev.cash + resell,
        buses: prev.buses.filter((b) => b.id !== busId),
        lines: prev.lines.map((l) => ({
          ...l,
          brigades: l.brigades.map((br) =>
            br.busId === busId ? { ...br, busId: null } : br
          ),
        })),
        transactions: appendTx(prev.transactions, {
          day: prev.day,
          minute: prev.timeMinutes,
          category: 'bus_sale',
          description: `Sprzedaż pojazdu ${bus.fleetNumber}`,
          amount: resell,
        }),
      };
    });
  };

  const handleHireDriver = (driver: Driver) => {
    setGameState((prev) => {
      if (!prev || prev.cash < 3500) return prev;
      pushToast('Zatrudniono kierowcę', `${driver.firstName} ${driver.lastName}`, 'success');
      return {
        ...prev,
        cash: prev.cash - 3500,
        drivers: [...prev.drivers, { ...driver, hiredDay: prev.day }],
        candidatePool: prev.candidatePool.filter((c) => c.id !== driver.id),
        transactions: appendTx(prev.transactions, {
          day: prev.day,
          minute: prev.timeMinutes,
          category: 'salaries',
          description: `Opłata rekrutacyjna: ${driver.firstName} ${driver.lastName}`,
          amount: -3500,
        }),
      };
    });
  };

  const handleFireDriver = (driverId: string) => {
    setGameState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        drivers: prev.drivers.filter((d) => d.id !== driverId),
        lines: prev.lines.map((l) => ({
          ...l,
          brigades: l.brigades.map((br) =>
            br.driverId === driverId ? { ...br, driverId: null } : br
          ),
        })),
      };
    });
  };

  const handleRefreshCandidates = () => {
    setGameState((prev) => {
      if (!prev || prev.cash < 2000) return prev;
      return {
        ...prev,
        cash: prev.cash - 2000,
        candidatePool: Array.from({ length: 6 }, (_, i) =>
          generateDriverCandidate(`cand-${Date.now()}-${i}`)
        ),
        transactions: appendTx(prev.transactions, {
          day: prev.day,
          minute: prev.timeMinutes,
          category: 'salaries',
          description: 'Kampania rekrutacyjna — nowi kandydaci',
          amount: -2000,
        }),
      };
    });
  };

  const handleUpdatePolicies = (policies: PolicySettings) => {
    setGameState((prev) => (prev ? { ...prev, policies } : prev));
  };

  const handleUpdateSettings = (settings: GameSettings) => {
    setGameState((prev) => (prev ? { ...prev, settings } : prev));
  };

  const handleImportGtfsStops = (stops: BusStop[], sourceLabel: string) => {
    void saveGtfsStopsToIdb(stops, sourceLabel);
    setGameState((prev) =>
      prev ? { ...prev, stops, gtfsSource: sourceLabel } : prev
    );
    pushToast('Zaktualizowano bazę GTFS', `${sourceLabel} — widoczne w całej GZM`, 'success');
  };

  const handleTakeLoan = (amount: number) => {
    setGameState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        cash: prev.cash + amount,
        loanBalance: prev.loanBalance + amount,
        transactions: appendTx(prev.transactions, {
          day: prev.day,
          minute: prev.timeMinutes,
          category: 'loan',
          description: 'Wypłata linii kredytowej',
          amount,
        }),
      };
    });
  };

  const handleRepayLoan = (amount: number) => {
    setGameState((prev) => {
      if (!prev || prev.cash < amount) return prev;
      return {
        ...prev,
        cash: prev.cash - amount,
        loanBalance: Math.max(0, prev.loanBalance - amount),
        transactions: appendTx(prev.transactions, {
          day: prev.day,
          minute: prev.timeMinutes,
          category: 'loan',
          description: 'Spłata części kredytu bankowego',
          amount: -amount,
        }),
      };
    });
  };

  const handleCloseWhatsNew = (dontShowAgain: boolean) => {
    setShowWhatsNew(false);
    if (dontShowAgain) {
      try {
        localStorage.setItem(`${WHATS_NEW_STORAGE_PREFIX}${APP_VERSION}`, '1');
      } catch {
        // ignore
      }
    }
  };

  if (systemStatus.maintenanceEnabled) {
    return (
      <MaintenanceScreen
        status={systemStatus}
        onWebExit={handleLogout}
      />
    );
  }

  if (!authSession) {
    return (
      <>
        <LoginScreen
          onLogin={handleLogin}
          notice={logoutNotice}
          onClearNotice={() => setLogoutNotice(null)}
        />
        {showWhatsNew && <WhatsNewModal onClose={handleCloseWhatsNew} />}
        {!showWhatsNew && (notifModalForceOpen || unreadRemoteNotifications.length > 0) && (
          <RemoteNotificationsModal
            notifications={
              notifModalForceOpen ? remoteNotifications : unreadRemoteNotifications
            }
            onDismissAll={handleDismissRemoteNotifications}
          />
        )}
      </>
    );
  }

  if (!gameState) {
    return (
      <>
        <CitySetupModal
          onStartCity={handleStartCity}
          loadingMessage={loadingMessage}
        />
        {showBetaThanks && (
          <BetaWelcomeModal
            session={authSession}
            onContinue={() => setShowBetaThanks(false)}
          />
        )}
      </>
    );
  }

  const unannouncedCount = gameState.incidents.filter((i) => !i.resolved && !i.announced).length;

  return (
    <div
      className={`h-screen flex flex-col bg-[#050608] text-slate-100 overflow-hidden ${
        !gameState.settings.animationsEnabled ? 'reduce-ui-motion' : ''
      }`}
    >
      {/* Crisp Obsidian Black Single-Row Top Bar */}
      <header className="h-14 px-4 lg:px-5 bg-[#0A0C10] border-b border-[#1E2533] flex items-center justify-between gap-4 shrink-0 z-[600]">
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
            Transport GZM <span className="text-[#F5B700]">Manager</span>
          </span>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto min-w-0">
          {(authSession.isAdmin
            ? [...NAV_ITEMS, { id: 'admin' as AppTab, label: 'Admin', icon: <Shield className="w-4 h-4" /> }]
            : NAV_ITEMS
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#F5B700] text-[#050608] font-bold'
                    : 'text-slate-400 hover:text-white hover:bg-[#161B26]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.id === 'announcements' && unannouncedCount > 0 && (
                  <span className="ml-0.5 px-1.5 rounded-full bg-red-600 text-white font-mono text-[10px] leading-tight">
                    {unannouncedCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-3 shrink-0">
          <div className="text-right font-mono tabular-nums leading-tight">
            <div className="text-xs font-bold text-[#F5B700]">
              {formatPln(gameState.cash)}
            </div>
            <div className="text-[10px] text-slate-400">
              Dzień {gameState.day} · {formatClockFull(gameState.timeMinutes)}
            </div>
          </div>

          <div className="flex items-center gap-0.5 p-0.5 bg-[#12161F] rounded-lg border border-[#273041]">
            <button
              type="button"
              onClick={() => setPaused((v) => !v)}
              className="p-1.5 rounded-md hover:bg-[#1E2533] text-white transition-colors"
              title={paused ? 'Wznów' : 'Pauza'}
            >
              {paused ? <Play className="w-3.5 h-3.5 text-[#F5B700]" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
            {SPEEDS.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => {
                  setSimSpeed(s.value);
                  setPaused(false);
                }}
                className={`px-2 py-1 text-[11px] font-mono font-bold rounded-md transition-colors ${
                  !paused && simSpeed === s.value
                    ? 'bg-[#F5B700] text-[#050608]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {remoteNotifications.length > 0 && (
            <button
              type="button"
              onClick={() => setNotifModalForceOpen(true)}
              className="relative p-2 rounded-lg bg-[#12161F] border border-[#273041] text-slate-300 hover:text-white hover:border-[#F5B700] transition-colors shrink-0"
              title="Powiadomienia projektu"
              aria-label="Powiadomienia projektu"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadRemoteNotifications.length > 0 && (
                <span className="absolute -top-1 -right-1 px-1 min-w-[16px] h-4 rounded-full bg-[#F5B700] text-[#050608] font-mono text-[9px] font-bold flex items-center justify-center">
                  {unreadRemoteNotifications.length}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="p-2 rounded-lg bg-[#12161F] border border-[#273041] text-slate-400 hover:text-white hover:border-[#F5B700] transition-colors shrink-0"
            title={`Wyloguj: ${authSession.displayName}`}
            aria-label="Wyloguj się"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {isRemoteVersionNewer(APP_VERSION, systemStatus.latestVersion) &&
        !updateBannerDismissed && (
          <UpdateBanner
            latestVersion={systemStatus.latestVersion ?? ''}
            downloadUrl={systemStatus.downloadUrl}
            onDismiss={() => setUpdateBannerDismissed(true)}
          />
        )}

      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {activeTab === 'map' && (
          <MapWorkspace
            state={gameState}
            activeBuses={activeBuses}
            simStateRef={simStateRef}
            simPaused={paused}
            simSpeed={simSpeed}
            onAddCustomStop={handleAddCustomStop}
            onTriggerIncident={handleTriggerIncident}
            onTriggerStreetClosure={handleTriggerStreetClosure}
            onTriggerMassEvent={handleTriggerMassEvent}
            onTriggerReplacementBus={handleTriggerReplacementBus}
            onQuickCreateReplacementLine={handleQuickCreateReplacementLine}
            onSaveDetour={handleSaveDetour}
            onResolveIncident={handleResolveIncident}
            onOpenAnnouncements={(incId) => {
              setPendingIncidentForComposer(incId);
              setActiveTab('announcements');
            }}
          />
        )}
        {activeTab === 'lines' && (
          <LinesEditorView
            state={gameState}
            activeBuses={activeBuses}
            simStateRef={simStateRef}
            simPaused={paused}
            simSpeed={simSpeed}
            initialSelectedLineId={pendingEditorLineId}
            onConsumeInitialLine={() => setPendingEditorLineId(null)}
            onUpdateLines={handleUpdateLines}
            onAddCustomStop={handleAddCustomStop}
          />
        )}
        {activeTab === 'announcements' && (
          <AnnouncementsView
            state={gameState}
            initialIncidentId={pendingIncidentForComposer}
            onPublishAnnouncement={handlePublishAnnouncement}
            onTriggerIncident={handleTriggerIncident}
          />
        )}
        {activeTab === 'fleet' && (
          <FleetView
            state={gameState}
            onBuyBus={handleBuyBus}
            onRepairBus={handleRepairBus}
            onWashBus={handleWashBus}
            onWashAllBuses={handleWashAllBuses}
            onSellBus={handleSellBus}
          />
        )}
        {activeTab === 'drivers' && (
          <DriversView
            state={gameState}
            onHireDriver={handleHireDriver}
            onFireDriver={handleFireDriver}
            onRefreshCandidates={handleRefreshCandidates}
          />
        )}
        {activeTab === 'economy' && (
          <EconomyView
            state={gameState}
            onUpdatePolicies={handleUpdatePolicies}
            onTakeLoan={handleTakeLoan}
            onRepayLoan={handleRepayLoan}
            onHireInspector={handleHireInspector}
            onFireInspector={handleFireInspector}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsView
            state={gameState}
            authSession={authSession}
            systemStatus={systemStatus}
            onLogout={handleLogout}
            onUpdateSettings={handleUpdateSettings}
            onImportGtfsStops={handleImportGtfsStops}
            onImportSave={handleImportSave}
            onOpenWhatsNew={() => setShowWhatsNew(true)}
            onNotify={(msg) => pushToast('Wysłano', msg, 'success')}
            onRestartTutorial={() => {
              try {
                localStorage.removeItem(TUTORIAL_DISMISSED_KEY);
              } catch {
                // ignore
              }
              setTutorialVisible(true);
              setActiveTab('map');
            }}
            onResetSave={handleResetGame}
          />
        )}
        {activeTab === 'admin' && authSession.isAdmin && (
          <AdminView
            state={gameState}
            onAddCash={handleAdminAddCash}
            onClearLoan={handleAdminClearLoan}
            onMaxSatisfaction={handleAdminMaxSatisfaction}
            onSetTime={handleAdminSetTime}
            onTriggerIncident={handleTriggerIncident}
            onTriggerStreetClosure={handleTriggerStreetClosure}
            onTriggerMassEvent={handleTriggerMassEvent}
            onTriggerReplacementBus={handleTriggerReplacementBus}
            onResolveAllIncidents={handleAdminResolveAllIncidents}
            onRepairAllBuses={handleAdminRepairAllBuses}
            onWashAllBuses={handleAdminWashAllBuses}
            onGrantBus={handleAdminGrantBus}
            onFreeRefreshCandidates={handleAdminFreeRefreshCandidates}
            onRestartTutorial={() => {
              try {
                localStorage.removeItem(TUTORIAL_DISMISSED_KEY);
              } catch {
                // ignore
              }
              setTutorialVisible(true);
              setActiveTab('map');
            }}
            onResetSave={handleResetGame}
          />
        )}
      </main>

      {/* Animated Toast Notification */}
      {toast && (
        <div
          key={toast.id}
          className={`fixed bottom-5 left-1/2 z-[1200] px-4 py-2.5 rounded-xl border shadow-2xl anim-toast pointer-events-none flex items-center gap-3 ${
            toast.kind === 'success'
              ? 'bg-[#0D1412] border-emerald-700/80 text-emerald-200'
              : toast.kind === 'warning'
              ? 'bg-[#171208] border-[#F5B700]/80 text-[#fde68a]'
              : 'bg-[#0D1016] border-[#2E3A50] text-white'
          }`}
        >
          <div className="text-xs font-bold">{toast.title}</div>
          {toast.subtitle && (
            <div className="text-xs opacity-80">{toast.subtitle}</div>
          )}
        </div>
      )}
      {/* Interactive Step-by-Step Tutorial */}
      <TutorialOverlay
        state={gameState}
        activeTab={activeTab}
        visible={tutorialVisible}
        onNavigateTab={setActiveTab}
        onClose={() => {
          setTutorialVisible(false);
          try {
            localStorage.setItem(TUTORIAL_DISMISSED_KEY, '1');
          } catch {
            // ignore
          }
        }}
      />
      {/* Beta Tester Thank-You Modal after Login */}
      {showBetaThanks && (
        <BetaWelcomeModal
          session={authSession}
          onContinue={() => setShowBetaThanks(false)}
        />
      )}
      {/* What's New changelog modal */}
      {showWhatsNew && !showBetaThanks && (
        <WhatsNewModal onClose={handleCloseWhatsNew} />
      )}
      {/* Live Remote Notifications from Admin Website */}
      {!showBetaThanks &&
        !showWhatsNew &&
        (notifModalForceOpen || unreadRemoteNotifications.length > 0) && (
          <RemoteNotificationsModal
            notifications={
              notifModalForceOpen ? remoteNotifications : unreadRemoteNotifications
            }
            onDismissAll={handleDismissRemoteNotifications}
          />
        )}
    </div>
  );
}
