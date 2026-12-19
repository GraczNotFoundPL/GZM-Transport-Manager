import { BusModel, CityConfig, Driver, IncidentType, StreetClosureReason } from '../types/transit';

// GZM (Górnośląsko-Zagłębiowska Metropolia / Transport GZM) starting hubs
export const PRESET_CITIES: CityConfig[] = [
  {
    id: 'gzm-katowice',
    name: 'Cała GZM — Katowice',
    country: 'Metropolia GZM (ZTM)',
    lat: 50.2649,
    lon: 19.0238,
    zoom: 12,
    populationLabel: '2,1 mln mieszkańców metropolii',
    description: 'Centralny węzeł Transport GZM: Katowice Sądowa, Rynek, Chorzów Stadion Śląski, Sosnowiec, Bytom, Gliwice i Tychy z pełną bazą przystanków GTFS.',
    subsidyPerKm: 6.1,
  },
  {
    id: 'gzm-zaglebie',
    name: 'Zagłębie — Sosnowiec',
    country: 'Metropolia GZM (ZTM)',
    lat: 50.286,
    lon: 19.145,
    zoom: 13,
    populationLabel: 'Sosnowiec · Będzin · Czeladź · DG',
    description: 'Wschodni trzon Metropolii GZM: silne potoki między Sosnowcem, Będzinem, Czeladzią, Dąbrową Górniczą i Szopienicami.',
    subsidyPerKm: 5.8,
  },
  {
    id: 'gzm-gliwice',
    name: 'Gliwice i Zabrze',
    country: 'Metropolia GZM (ZTM)',
    lat: 50.301,
    lon: 18.725,
    zoom: 13,
    populationLabel: 'Gliwice · Zabrze · Ruda Śląska',
    description: 'Zachodni korytarz DTŚ i A4 łączący Centra Przesiadkowe w Gliwicach i Zabrzu z kampusem Politechniki Śląskiej.',
    subsidyPerKm: 5.9,
  },
  {
    id: 'gzm-bytom',
    name: 'Bytom i Chorzów',
    country: 'Metropolia GZM (ZTM)',
    lat: 50.322,
    lon: 18.938,
    zoom: 13,
    populationLabel: 'Bytom · Chorzów · Piekary · Świętochłowice',
    description: 'Gęsta sieć miejska północnego centrum konurbacji z krótkimi odległościami między przystankami.',
    subsidyPerKm: 5.7,
  },
  {
    id: 'gzm-tychy',
    name: 'Tychy i Mikołów',
    country: 'Metropolia GZM (ZTM)',
    lat: 50.133,
    lon: 18.965,
    zoom: 13,
    populationLabel: 'Tychy · Mikołów · południe GZM',
    description: 'Południowy węzeł GZM łączący Tychy Dworzec PKP, Paprocany i Mikołów z bezpośrednimi kursami do Katowic.',
    subsidyPerKm: 5.6,
  },
];

// Map hub id -> municipality focus list (still allows browsing all GZM stops!)
export const GZM_HUB_CITIES: Record<string, string[]> = {
  'gzm-katowice': [], // all GZM stops!
  'gzm-zaglebie': ['Sosnowiec', 'Będzin', 'Czeladź', 'Dąbrowa Górnicza', 'Katowice', 'Mysłowice'],
  'gzm-gliwice': ['Gliwice', 'Zabrze', 'Ruda Śląska', 'Świętochłowice'],
  'gzm-bytom': ['Bytom', 'Chorzów', 'Piekary Śląskie', 'Świętochłowice', 'Siemianowice Śląskie', 'Katowice'],
  'gzm-tychy': ['Tychy', 'Mikołów', 'Katowice'],
};

export const HERO_IMAGE = '/src/assets/images/transit_hub_hero_1797705215551.jpg';

export const BUS_CATALOG: BusModel[] = [
  {
    id: 'mini-urban-9',
    manufacturer: 'Karsan / Solbus',
    model: 'Jest City 9',
    busClass: 'minibus',
    lengthMeters: 9,
    capacity: 38,
    seated: 19,
    price: 290000,
    operatingCostPerKm: 2.1,
    dailyFixedMaintenance: 140,
    ecoScore: 68,
    maxSpeedKmh: 58,
    requiresArticulatedLicense: false,
    imageUrl: '/src/assets/images/bus_minibus_9m_1797705217026.jpg',
    description: 'Zwrotny minibus na linie dowozowe do centrów przesiadkowych GZM i osiedlowe pętle.',
  },
  {
    id: 'std-diesel-12',
    manufacturer: 'Solaris / MAN',
    model: 'Urbino 12 Euro 6',
    busClass: 'standard',
    lengthMeters: 12,
    capacity: 86,
    seated: 31,
    price: 460000,
    operatingCostPerKm: 3.15,
    dailyFixedMaintenance: 210,
    ecoScore: 55,
    maxSpeedKmh: 62,
    requiresArticulatedLicense: false,
    imageUrl: '/src/assets/images/bus_electric_12m_1797705216681.jpg',
    description: 'Sprawdzony autobus niskopodłogowy klasy 12m, podstawa linii ZTM w całej metropolii.',
  },
  {
    id: 'hybrid-12',
    manufacturer: 'Volvo / Mercedes',
    model: 'Citaro Hybrid 12',
    busClass: 'hybrid',
    lengthMeters: 12,
    capacity: 88,
    seated: 32,
    price: 620000,
    operatingCostPerKm: 2.35,
    dailyFixedMaintenance: 225,
    ecoScore: 79,
    maxSpeedKmh: 62,
    requiresArticulatedLicense: false,
    imageUrl: '/src/assets/images/bus_electric_12m_1797705216681.jpg',
    description: 'Napęd hybrydowy odzyskuje energię podczas jazdy w korkach na DTŚ i ul. Chorzowskiej.',
  },
  {
    id: 'electric-12',
    manufacturer: 'Solaris',
    model: 'Urbino 12 electric',
    busClass: 'electric',
    lengthMeters: 12,
    capacity: 82,
    seated: 30,
    price: 890000,
    operatingCostPerKm: 1.35,
    dailyFixedMaintenance: 175,
    ecoScore: 100,
    maxSpeedKmh: 60,
    requiresArticulatedLicense: false,
    imageUrl: '/src/assets/images/bus_electric_12m_1797705216681.jpg',
    description: 'Zeroemisyjny elektryk z wyższą dopłatą metropolitalną i najniższym kosztem kilometra.',
  },
  {
    id: 'art-diesel-18',
    manufacturer: 'MAN / Solaris',
    model: 'Lion’s City 18G',
    busClass: 'articulated',
    lengthMeters: 18,
    capacity: 138,
    seated: 44,
    price: 760000,
    operatingCostPerKm: 4.35,
    dailyFixedMaintenance: 310,
    ecoScore: 62,
    maxSpeedKmh: 58,
    requiresArticulatedLicense: true,
    imageUrl: '/src/assets/images/bus_articulated_18m_1797705217033.jpg',
    description: 'Pojemny przegubowiec na Metrolinie (M1, M2, M3, M10). Wymaga uprawnień na 18m.',
  },
  {
    id: 'art-electric-18',
    manufacturer: 'Solaris',
    model: 'Urbino 18 electric',
    busClass: 'electric_articulated',
    lengthMeters: 18,
    capacity: 134,
    seated: 42,
    price: 1280000,
    operatingCostPerKm: 1.95,
    dailyFixedMaintenance: 265,
    ecoScore: 100,
    maxSpeedKmh: 58,
    requiresArticulatedLicense: true,
    imageUrl: '/src/assets/images/bus_articulated_18m_1797705217033.jpg',
    description: 'Flagowy zeroemisyjny przegubowiec metropolitalny o ogromnej pojemności.',
  },
];

// Iconic GZM / Metrolinia palette
export const LINE_COLORS = [
  '#F5B700', // GZM Yellow
  '#2563EB', // Metrolinia Blue
  '#DC2626', // Crimson
  '#0D9488', // Teal
  '#7C3AED', // Violet
  '#16A34A', // Emerald
  '#EA580C', // Orange
  '#475569', // Slate
];

export const FIRST_NAMES = [
  'Marek', 'Anna', 'Piotr', 'Katarzyna', 'Tomasz', 'Magdalena', 'Paweł', 'Agnieszka',
  'Michał', 'Ewa', 'Krzysztof', 'Joanna', 'Jakub', 'Monika', 'Łukasz', 'Barbara',
  'Marcin', 'Aleksandra', 'Grzegorz', 'Karolina', 'Adam', 'Zofia', 'Wojciech', 'Marta',
  'Rafał', 'Julia', 'Jan', 'Natalia', 'Szymon', 'Beata',
];

export const LAST_NAMES = [
  'Nowak', 'Kowalski', 'Wiśniewski', 'Wójcik', 'Kowalczyk', 'Kamiński', 'Lewandowski',
  'Zieliński', 'Szymański', 'Woźniak', 'Dąbrowski', 'Kozłowski', 'Jankowski', 'Mazur',
  'Kwiatkowski', 'Krawczyk', 'Piotrowski', 'Grabowski', 'Nowakowski', 'Pawłowski',
  'Michalski', 'Król', 'Wieczorek', 'Wróbel', 'Stępień', 'Dudek', 'Adamczyk',
];

export const PASSENGER_NAMES = [
  'Karolina M. (Katowice)', 'Dawid K. (Chorzów)', 'pani Irena (68 l.)', 'Student PŚ',
  'Tomek z Sosnowca', 'Marta W. (Gliwice)', 'Rafał B. (Bytom)', 'Aneta S. (Tychy)',
  'Pan Andrzej (Zabrze)', 'Łukasz G.', 'Weronika P.', 'Marek D.',
];

export interface IncidentTemplate {
  type: IncidentType;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  delayPenaltyMin: number;
  speedMultiplier: number;
  durationMinutes: number;
}

export const STREET_CLOSURE_REASON_LABELS: Record<StreetClosureReason, string> = {
  roadworks: 'Remont',
  sudden: 'Nagłe',
  event: 'Wydarzenie',
};

export const STREET_CLOSURE_TEMPLATES: Record<StreetClosureReason, IncidentTemplate> = {
  roadworks: {
    type: 'street_closure',
    title: 'Zamknięcie ulicy — remont drogi',
    description:
      'Prowadzona jest przebudowa jezdni i torowiska. Przejazd jest całkowicie zamknięty — wyznacz ręcznie objazd dla każdej linii w obu kierunkach.',
    severity: 'high',
    delayPenaltyMin: 18,
    speedMultiplier: 0.15,
    durationMinutes: 300,
  },
  sudden: {
    type: 'street_closure',
    title: 'Nagłe zamknięcie ulicy',
    description:
      'Awaria sieci ciepłowniczej / akcja służb ratunkowych wymusiła natychmiastowe zamknięcie odcinka ulicy. Wyznacz objazdy dla każdego kierunku linii.',
    severity: 'high',
    delayPenaltyMin: 20,
    speedMultiplier: 0.12,
    durationMinutes: 180,
  },
  event: {
    type: 'street_closure',
    title: 'Zamknięcie ulicy — wydarzenie masowe',
    description:
      'Koncert, bieg miejski lub marsz spowodował wyłączenie ulicy z ruchu autobusowego. Skieruj każdą linię objazdem w obu kierunkach.',
    severity: 'high',
    delayPenaltyMin: 17,
    speedMultiplier: 0.16,
    durationMinutes: 240,
  },
};

export const INCIDENT_TEMPLATES: IncidentTemplate[] = [
  {
    type: 'road_closure',
    title: 'Zamknięcie ulicy — awaria wodociągu',
    description: 'Z powodu pęknięcia magistrali wodociągowej służby zamknęły przejazd odcinkiem ulicy. Linie GZM kierowane są na objazd z wyłączeniem części przystanków.',
    severity: 'high',
    delayPenaltyMin: 12,
    speedMultiplier: 0.28,
    durationMinutes: 180,
  },
  {
    type: 'collision',
    title: 'Kolizja drogowa na głównej arterii',
    description: 'Zdarzenie drogowe blokuje prawy pas ruchu. Tworzy się rosnący zator w kierunku centrum.',
    severity: 'medium',
    delayPenaltyMin: 7,
    speedMultiplier: 0.45,
    durationMinutes: 90,
  },
  {
    type: 'roadworks',
    title: 'Pilny remont nawierzchni — ruch wahadłowy',
    description: 'Frezowanie asfaltu wymusza czasowe zawieszenie przystanku i wprowadzenie przystanku zastępczego.',
    severity: 'medium',
    delayPenaltyMin: 8,
    speedMultiplier: 0.5,
    durationMinutes: 210,
  },
  {
    type: 'parade',
    title: 'Wydarzenie na Stadionie / Marsz w centrum',
    description: 'Zwiększony ruch pieszy i czasowe wstrzymywanie komunikacji autobusowej. Obowiązują trasy objazdowe.',
    severity: 'high',
    delayPenaltyMin: 14,
    speedMultiplier: 0.25,
    durationMinutes: 120,
  },
  {
    type: 'signal_failure',
    title: 'Awaria sygnalizacji świetlnej',
    description: 'Wyłączone światła na głównym skrzyżowaniu obniżają płynność przejazdu w szczycie komunikacyjnym.',
    severity: 'low',
    delayPenaltyMin: 5,
    speedMultiplier: 0.65,
    durationMinutes: 75,
  },
  {
    type: 'breakdown',
    title: 'Usterka autobusu w zatoce przystankowej',
    description: 'Unieruchomiony pojazd chwilowo blokuje obsługę przystanku. Pozostałe kursy łapią opóźnienia.',
    severity: 'medium',
    delayPenaltyMin: 6,
    speedMultiplier: 0.55,
    durationMinutes: 60,
  },
];

export function generateDriverCandidate(id: string, hiredDay = 0): Driver {
  const firstName = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
  const lastName = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
  const experienceYears = 1 + Math.floor(Math.random() * 20);
  const hasArticulatedLicense = Math.random() < (experienceYears > 5 ? 0.55 : 0.25);
  const reliability = Math.min(98, Math.max(52, 60 + Math.floor(experienceYears * 1.4 + Math.random() * 18)));
  const stressResistance = Math.min(97, Math.max(48, 55 + Math.floor(experienceYears * 1.2 + Math.random() * 22)));
  const ecoDriving = Math.min(96, Math.max(45, 50 + Math.floor(Math.random() * 42)));

  const baseSalary = 230;
  const skillBonus = ((reliability + stressResistance + ecoDriving) / 300) * 140;
  const articulatedBonus = hasArticulatedLicense ? 55 : 0;
  const dailySalary = Math.round((baseSalary + skillBonus + articulatedBonus) / 5) * 5;

  return {
    id,
    firstName,
    lastName,
    age: Math.min(62, Math.max(22, 21 + experienceYears + Math.floor(Math.random() * 12))),
    experienceYears,
    hasArticulatedLicense,
    reliability,
    stressResistance,
    ecoDriving,
    dailySalary,
    hiredDay,
    morale: 76 + Math.floor(Math.random() * 16),
  };
}
