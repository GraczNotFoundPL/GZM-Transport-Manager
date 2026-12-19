export interface CityConfig {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  zoom: number;
  populationLabel: string;
  description: string;
  subsidyPerKm: number; // zł per km subsidy from GZM/ZTM
}

export interface BusStop {
  id: string;
  stopCode?: string; // GTFS stop_code
  name: string;
  cityName?: string; // municipality inside GZM (e.g. Katowice, Gliwice)
  lat: number;
  lon: number;
  street?: string;
  district?: string;
  isCustom?: boolean;
  demand: number; // 0.5 - 2.2 passenger demand weight
  shelter: boolean;
}

export interface DirectionStopEntry {
  stopId: string;
  segmentDistanceKm: number;
  segmentMinutes: number;
  dwellSeconds: number;
}

export interface RouteDirection {
  id: string;
  code: 'A' | 'B' | string;
  name: string;
  headsign: string;
  stops: DirectionStopEntry[];
  geometry: [number, number][];
  totalDistanceKm: number;
  totalMinutes: number;
  routedViaOsrm: boolean;
}

export interface BrigadeTrip {
  id: string;
  directionId: string;
  departureMin: number;
  arrivalMin: number;
}

export interface Brigade {
  id: string;
  code: string;
  busId: string | null;
  driverId: string | null;
  trips: BrigadeTrip[];
  notes?: string;
}

export interface BusLine {
  id: string;
  number: string;
  name: string;
  color: string;
  lineType?: 'regular' | 'replacement' | 'special';
  active: boolean;
  directions: RouteDirection[];
  brigades: Brigade[];
}

export type BusClass =
  | 'minibus'
  | 'standard'
  | 'hybrid'
  | 'electric'
  | 'articulated'
  | 'electric_articulated';

export interface BusModel {
  id: string;
  manufacturer: string;
  model: string;
  busClass: BusClass;
  lengthMeters: number;
  capacity: number;
  seated: number;
  price: number;
  operatingCostPerKm: number;
  dailyFixedMaintenance: number;
  ecoScore: number;
  maxSpeedKmh: number;
  requiresArticulatedLicense: boolean;
  description: string;
}

export interface OwnedBus {
  id: string;
  fleetNumber: string;
  modelId: string;
  condition: number;
  cleanliness?: number; // 0-100 (wash in depot)
  mileageKm: number;
  purchasedDay: number;
  inMaintenanceUntilDay: number | null;
  fuelLevel: number;
}

export interface Driver {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  experienceYears: number;
  hasArticulatedLicense: boolean;
  reliability: number;
  stressResistance: number;
  ecoDriving: number;
  dailySalary: number;
  hiredDay: number;
  morale: number;
}

export type IncidentType =
  | 'street_closure'
  | 'road_closure'
  | 'collision'
  | 'roadworks'
  | 'parade'
  | 'signal_failure'
  | 'breakdown'
  | 'mass_event'
  | 'replacement_bus';

export type StreetClosureReason = 'roadworks' | 'sudden' | 'event';

export interface DetourRoute {
  stops: DirectionStopEntry[];
  geometry: [number, number][];
  totalDistanceKm: number;
  totalMinutes: number;
  routedViaOsrm: boolean;
  skippedStopIds: string[];
  addedStopIds: string[];
}

export type IncidentSeverity = 'low' | 'medium' | 'high';

export interface ActiveIncident {
  id: string;
  type: IncidentType;
  severity: IncidentSeverity;
  title: string;
  description: string;
  streetName: string;
  lat: number;
  lon: number;
  radiusMeters: number;
  affectedLineIds: string[];
  affectedStopIds: string[];
  delayPenaltyMin: number;
  speedMultiplier: number;
  startedAtDay: number;
  startedAtMin: number;
  durationMinutes: number;
  resolved: boolean;
  announced: boolean;
  announcementId?: string;
  // Street closure & manual per-direction detour support
  requiresDetour?: boolean;
  closureReason?: StreetClosureReason;
  blockedSegments?: [number, number][][];
  // lineId -> directionId -> DetourRoute
  detours?: Record<string, Record<string, DetourRoute>>;
  // Mass events & tram replacement bus metadata
  demandBoostFactor?: number;
  suggestedLinePrefix?: string;
}

export type AnnouncementChannel = 'sip_board' | 'mobile_app' | 'bus_screen' | 'voice' | 'social';
export type AnnouncementTone = 'informative' | 'apologetic' | 'urgent';

export type GraphicStopStatus = 'normal' | 'skipped' | 'detour' | 'temporary';
export type GraphicBannerTheme = 'yellow' | 'red' | 'blue';

export interface GraphicStopItem {
  id: string;
  name: string;
  status: GraphicStopStatus;
}

export interface GraphicAnnouncementData {
  headerLabel: string; // e.g. "ZMIANY W KOMUNIKACJI"
  bannerTheme: GraphicBannerTheme;
  validFrom: string; // e.g. "Dziś, 08:15"
  validTo: string; // e.g. "do odwołania"
  lineNumbers: string[];
  detourNote: string;
  stopItems: GraphicStopItem[];
  showStopDiagram: boolean;
}

export interface PassengerReview {
  id: string;
  author: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  comment: string;
}

export interface AnnouncementEvaluation {
  simplicityScore: number;
  informativenessScore: number;
  graphicScore: number;
  channelScore: number;
  toneScore: number;
  overallScore: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  strengths: string[];
  improvements: string[];
  checklist: {
    hasCause: boolean;
    hasLineNumbers: boolean;
    hasLocation: boolean;
    hasAlternative: boolean;
    hasDuration: boolean;
    hasDiagram: boolean;
  };
  satisfactionDelta: number;
  ridershipMultiplierDelta: number;
  reputationBonusPln: number;
  reviews: PassengerReview[];
}

export interface AnnouncementRecord {
  id: string;
  incidentId: string;
  incidentTitle: string;
  text: string;
  channels: AnnouncementChannel[];
  tone: AnnouncementTone;
  graphic?: GraphicAnnouncementData;
  publishedAtDay: number;
  publishedAtMin: number;
  evaluation: AnnouncementEvaluation;
}

export interface Transaction {
  id: string;
  day: number;
  minute: number;
  category:
    | 'tickets'
    | 'subsidy'
    | 'fuel'
    | 'salaries'
    | 'maintenance'
    | 'bus_purchase'
    | 'bus_sale'
    | 'bonus'
    | 'fine'
    | 'fare_fine'
    | 'wash'
    | 'loan';
  description: string;
  amount: number;
}

export interface DailyStats {
  day: number;
  revenue: number;
  expenses: number;
  passengers: number;
  kmDriven: number;
  onTimePercent: number;
  avgSatisfaction: number;
}

export interface PolicySettings {
  ticketPrice: number;
  maintenanceBudget: 'economy' | 'standard' | 'premium';
  driverBonusPercent: number;
}

export interface GameSettings {
  animationsEnabled: boolean;
  smoothFps: boolean; // true = 60 FPS RAF interpolation
  busMarkerSize: 'sm' | 'md' | 'lg';
  showStopLabels: boolean;
  mapBrightness: number; // 55 - 100
  showIncidentZones: boolean;
  incidentFrequency: 'off' | 'low' | 'normal' | 'high';
  autoPauseOnMajorIncident: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  animationsEnabled: true,
  smoothFps: true,
  busMarkerSize: 'md',
  showStopLabels: false,
  mapBrightness: 92,
  showIncidentZones: true,
  incidentFrequency: 'normal',
  autoPauseOnMajorIncident: false,
};

export interface ActiveBusState {
  brigadeId: string;
  lineId: string;
  lineNumber: string;
  lineColor: string;
  directionId: string;
  directionCode: string;
  headsign: string;
  tripId: string;
  busId: string;
  driverId: string | null;
  lat: number;
  lon: number;
  bearing: number;
  speedKmh: number;
  progress: number;
  delayMin: number;
  passengers: number;
  capacity: number;
  nextStopName: string;
  nextStopEtaMin: number;
  atStop: boolean;
  inIncidentZone: boolean;
  onDetour?: boolean;
  blockedNoDetour?: boolean;
  currentSegmentIndex: number;
  statusText: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  kind: 'info' | 'success' | 'warning' | 'error';
}

export interface GameState {
  initialized: boolean;
  city: CityConfig | null;
  gtfsSource: string; // e.g. "Wbudowana paczka GZM GTFS" or uploaded filename
  day: number;
  timeMinutes: number;
  cash: number;
  loanBalance: number;
  satisfaction: number;
  reputation: number;
  stops: BusStop[];
  lines: BusLine[];
  buses: OwnedBus[];
  drivers: Driver[];
  candidatePool: Driver[];
  incidents: ActiveIncident[];
  announcements: AnnouncementRecord[];
  transactions: Transaction[];
  dailyStats: DailyStats[];
  policies: PolicySettings;
  settings: GameSettings;
  todayRevenue: number;
  todayExpenses: number;
  todayPassengers: number;
  todayKm: number;
  todayOnTimeSamples: number;
  todayTotalSamples: number;
  totalPassengersServed: number;
  ridershipBoost: number;
  ticketInspectorsCount?: number;
  todayFareFines?: number;
}

export type AppTab =
  | 'map'
  | 'lines'
  | 'announcements'
  | 'fleet'
  | 'drivers'
  | 'economy'
  | 'settings'
  | 'admin';

export type DifficultyMode = 'standard' | 'challenge' | 'sandbox';
