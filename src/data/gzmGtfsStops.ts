import { BusStop } from '../types/transit';

/**
 * Curated real GZM (Górnośląsko-Zagłębiowska Metropolia / Transport GZM) GTFS stop catalog.
 * Accurate real-world GPS coordinates (WGS84) across major GZM hubs and cities.
 * Users can also import the full official `stops.txt` directly from otwartedane.metropoliagzm.pl!
 */
export interface RawGtfsStopRow {
  stop_id: string;
  stop_code: string;
  stop_name: string;
  city: string;
  street: string;
  stop_lat: number;
  stop_lon: number;
  demand: number;
  shelter?: boolean;
}

export const GZM_OFFICIAL_GTFS_PORTAL =
  'https://otwartedane.metropoliagzm.pl/dataset/rozklady-jazdy-i-lokalizacja-przystankow-gtfs-wersja-rozszerzona';

export const GZM_BUILTIN_GTFS_STOPS: RawGtfsStopRow[] = [
  // KATOWICE
  { stop_id: '1001', stop_code: 'KTW-SAD', stop_name: 'Katowice Sądowa', city: 'Katowice', street: 'ul. Sądowa', stop_lat: 50.2587, stop_lon: 19.0155, demand: 2.1, shelter: true },
  { stop_id: '1002', stop_code: 'KTW-DW', stop_name: 'Katowice Dworzec', city: 'Katowice', street: 'ul. Dworcowa', stop_lat: 50.2581, stop_lon: 19.0176, demand: 2.2, shelter: true },
  { stop_id: '1003', stop_code: 'KTW-RYN', stop_name: 'Katowice Rynek', city: 'Katowice', street: 'ul. Korfantego', stop_lat: 50.2598, stop_lon: 19.0215, demand: 2.0, shelter: true },
  { stop_id: '1004', stop_code: 'KTW-RON', stop_name: 'Katowice Rondo', city: 'Katowice', street: 'Rondo gen. Ziętka', stop_lat: 50.2646, stop_lon: 19.0241, demand: 2.1, shelter: true },
  { stop_id: '1005', stop_code: 'KTW-STR', stop_name: 'Katowice Strefa Kultury NOSPR', city: 'Katowice', street: 'ul. Olimpijska', stop_lat: 50.2636, stop_lon: 19.0298, demand: 1.7, shelter: true },
  { stop_id: '1006', stop_code: 'KTW-UNW', stop_name: 'Katowice Uniwersytet', city: 'Katowice', street: 'ul. Bankowa', stop_lat: 50.2610, stop_lon: 19.0289, demand: 1.8, shelter: true },
  { stop_id: '1007', stop_code: 'KTW-SOK', stop_name: 'Katowice Sokolska', city: 'Katowice', street: 'ul. Sokolska', stop_lat: 50.2640, stop_lon: 19.0169, demand: 1.7, shelter: true },
  { stop_id: '1008', stop_code: 'KTW-CHZ', stop_name: 'Katowice Chorzowska', city: 'Katowice', street: 'ul. Chorzowska', stop_lat: 50.2671, stop_lon: 19.0135, demand: 1.6, shelter: true },
  { stop_id: '1009', stop_code: 'KTW-SIL', stop_name: 'Dąb Silesia City Center', city: 'Katowice', street: 'ul. Chorzowska', stop_lat: 50.2698, stop_lon: 19.0038, demand: 1.9, shelter: true },
  { stop_id: '1010', stop_code: 'KTW-ZAL', stop_name: 'Załęże Wiśniowa', city: 'Katowice', street: 'ul. Gliwicka', stop_lat: 50.2616, stop_lon: 18.9937, demand: 1.4, shelter: true },
  { stop_id: '1011', stop_code: 'KTW-BGT', stop_name: 'Bogucice Kościół', city: 'Katowice', street: 'ul. Markiefki', stop_lat: 50.2712, stop_lon: 19.0355, demand: 1.4, shelter: true },
  { stop_id: '1012', stop_code: 'KTW-KOS', stop_name: 'Koszutka Misjonarzy Oblatów', city: 'Katowice', street: 'ul. Misjonarzy Oblatów', stop_lat: 50.2718, stop_lon: 19.0209, demand: 1.5, shelter: true },
  { stop_id: '1013', stop_code: 'KTW-WEC', stop_name: 'Wełnowiec Plac Alfreda', city: 'Katowice', street: 'ul. Korfantego', stop_lat: 50.2896, stop_lon: 19.0189, demand: 1.4, shelter: true },
  { stop_id: '1014', stop_code: 'KTW-SZP', stop_name: 'Szopienice Dwór', city: 'Katowice', street: 'ul. Lwowska', stop_lat: 50.2602, stop_lon: 19.0938, demand: 1.3, shelter: true },
  { stop_id: '1015', stop_code: 'KTW-NIK', stop_name: 'Nikiszowiec Kościół', city: 'Katowice', street: 'ul. Nałkowskiej', stop_lat: 50.2429, stop_lon: 19.0825, demand: 1.5, shelter: true },
  { stop_id: '1016', stop_code: 'KTW-ZAW', stop_name: 'Zawodzie Centrum Przesiadkowe', city: 'Katowice', street: 'ul. 1 Maja', stop_lat: 50.2562, stop_lon: 19.0585, demand: 1.8, shelter: true },
  { stop_id: '1017', stop_code: 'KTW-BRN', stop_name: 'Brynów Centrum Przesiadkowe', city: 'Katowice', street: 'ul. Kłodnicka', stop_lat: 50.2328, stop_lon: 18.9999, demand: 1.9, shelter: true },
  { stop_id: '1018', stop_code: 'KTW-LIG', stop_name: 'Ligota Dworzec PKP', city: 'Katowice', street: 'ul. Panewnicka', stop_lat: 50.2266, stop_lon: 18.9585, demand: 1.8, shelter: true },
  { stop_id: '1019', stop_code: 'KTW-MKL', stop_name: 'Katowice Mikołowska', city: 'Katowice', street: 'ul. Mikołowska', stop_lat: 50.2544, stop_lon: 19.0124, demand: 1.6, shelter: true },
  { stop_id: '1020', stop_code: 'KTW-PLM', stop_name: 'Katowice Plac Miarki', city: 'Katowice', street: 'ul. Kościuszki', stop_lat: 50.2537, stop_lon: 19.0169, demand: 1.5, shelter: true },
  { stop_id: '1021', stop_code: 'KTW-FRN', stop_name: 'Katowice Francuska', city: 'Katowice', street: 'ul. Francuska', stop_lat: 50.2528, stop_lon: 19.0315, demand: 1.6, shelter: true },
  { stop_id: '1022', stop_code: 'KTW-TSL', stop_name: 'Osiedle Tysiąclecia ZOO', city: 'Katowice', street: 'ul. Chorzowska', stop_lat: 50.2775, stop_lon: 18.9912, demand: 1.7, shelter: true },

  // CHORZÓW
  { stop_id: '2001', stop_code: 'CHZ-STG', stop_name: 'Chorzów Stadion Śląski', city: 'Chorzów', street: 'ul. Chorzowska', stop_lat: 50.2838, stop_lon: 18.9722, demand: 1.9, shelter: true },
  { stop_id: '2002', stop_code: 'CHZ-RYN', stop_name: 'Chorzów Rynek', city: 'Chorzów', street: 'ul. Wolności', stop_lat: 50.2974, stop_lon: 18.9542, demand: 1.9, shelter: true },
  { stop_id: '2003', stop_code: 'CHZ-BAT', stop_name: 'Chorzów Batory Dworzec', city: 'Chorzów', street: 'ul. Armii Krajowej', stop_lat: 50.2771, stop_lon: 18.9478, demand: 1.6, shelter: true },
  { stop_id: '2004', stop_code: 'CHZ-AKS', stop_name: 'Chorzów AKS', city: 'Chorzów', street: 'ul. Katowicka', stop_lat: 50.2882, stop_lon: 18.9631, demand: 1.5, shelter: true },
  { stop_id: '2005', stop_code: 'CHZ-STY', stop_name: 'Chorzów Stary Szyb Prezydent', city: 'Chorzów', street: 'ul. Kościuszki', stop_lat: 50.3086, stop_lon: 18.9571, demand: 1.3, shelter: false },
  { stop_id: '2006', stop_code: 'CHZ-PLP', stop_name: 'Chorzów Plac Powstańców', city: 'Chorzów', street: 'ul. Powstańców', stop_lat: 50.2966, stop_lon: 18.9481, demand: 1.4, shelter: true },

  // SIEMIANOWICE ŚLĄSKIE
  { stop_id: '2101', stop_code: 'SIE-RYN', stop_name: 'Siemianowice Rynek', city: 'Siemianowice Śląskie', street: 'ul. Śląska', stop_lat: 50.3089, stop_lon: 19.0297, demand: 1.5, shelter: true },
  { stop_id: '2102', stop_code: 'SIE-BYT', stop_name: 'Bytków Osiedle Chemik', city: 'Siemianowice Śląskie', street: 'ul. Kapicy', stop_lat: 50.2995, stop_lon: 19.0044, demand: 1.4, shelter: true },
  { stop_id: '2103', stop_code: 'SIE-MCH', stop_name: 'Michałkowice Plac', city: 'Siemianowice Śląskie', street: 'ul. Bytomska', stop_lat: 50.3267, stop_lon: 18.9998, demand: 1.3, shelter: true },

  // ŚWIĘTOCHŁOWICE
  { stop_id: '2201', stop_code: 'SWT-MIJ', stop_name: 'Świętochłowice Mijanka', city: 'Świętochłowice', street: 'ul. Katowicka', stop_lat: 50.2896, stop_lon: 18.9209, demand: 1.5, shelter: true },
  { stop_id: '2202', stop_code: 'SWT-LIP', stop_name: 'Lipiny Targowisko', city: 'Świętochłowice', street: 'ul. Chorzowska', stop_lat: 50.3016, stop_lon: 18.9112, demand: 1.3, shelter: true },

  // SOSNOWIEC
  { stop_id: '3001', stop_code: 'SOS-DWG', stop_name: 'Sosnowiec Dworzec PKP', city: 'Sosnowiec', street: 'ul. 3 Maja', stop_lat: 50.2783, stop_lon: 19.1269, demand: 2.1, shelter: true },
  { stop_id: '3002', stop_code: 'SOS-ALE', stop_name: 'Sosnowiec Aleja Zwycięstwa', city: 'Sosnowiec', street: 'Al. Zwycięstwa', stop_lat: 50.2797, stop_lon: 19.1311, demand: 1.8, shelter: true },
  { stop_id: '3003', stop_code: 'SOS-POG', stop_name: 'Pogoń Akademiki', city: 'Sosnowiec', street: 'ul. Będzińska', stop_lat: 50.2966, stop_lon: 19.1318, demand: 1.6, shelter: true },
  { stop_id: '3004', stop_code: 'SOS-ZAG', stop_name: 'Zagórze Osiedle', city: 'Sosnowiec', street: 'ul. Braci Mieroszewskich', stop_lat: 50.2894, stop_lon: 19.1931, demand: 1.6, shelter: true },
  { stop_id: '3005', stop_code: 'SOS-MIL', stop_name: 'Milowice Hala Sportowa', city: 'Sosnowiec', street: 'ul. Baczyńskiego', stop_lat: 50.2827, stop_lon: 19.0938, demand: 1.4, shelter: true },
  { stop_id: '3006', stop_code: 'SOS-SRO', stop_name: 'Środula Osiedle', city: 'Sosnowiec', street: 'ul. Okrzei', stop_lat: 50.2898, stop_lon: 19.1585, demand: 1.4, shelter: true },
  { stop_id: '3007', stop_code: 'SOS-MOD', stop_name: 'Modrzejów Rynek', city: 'Sosnowiec', street: 'ul. Orląt Lwowskich', stop_lat: 50.2464, stop_lon: 19.1381, demand: 1.3, shelter: false },
  { stop_id: '3008', stop_code: 'SOS-KAZ', stop_name: 'Kazimierz Górniczy Kopalnia', city: 'Sosnowiec', street: 'ul. Główna', stop_lat: 50.2804, stop_lon: 19.2222, demand: 1.3, shelter: true },

  // BĘDZIN & CZELADŹ
  { stop_id: '3101', stop_code: 'BED-DWP', stop_name: 'Będzin Dworzec PKP', city: 'Będzin', street: 'ul. Kościuszki', stop_lat: 50.3198, stop_lon: 19.1322, demand: 1.6, shelter: true },
  { stop_id: '3102', stop_code: 'BED-KZM', stop_name: 'Będzin Kościuszki', city: 'Będzin', street: 'ul. Kościuszki', stop_lat: 50.3237, stop_lon: 19.1286, demand: 1.5, shelter: true },
  { stop_id: '3201', stop_code: 'CZL-RYN', stop_name: 'Czeladź Rynek', city: 'Czeladź', street: 'ul. Bytomska', stop_lat: 50.3168, stop_lon: 19.0706, demand: 1.4, shelter: true },
  { stop_id: '3202', stop_code: 'CZL-M1', stop_name: 'Czeladź M1', city: 'Czeladź', street: 'ul. Będzińska', stop_lat: 50.3037, stop_lon: 19.0928, demand: 1.7, shelter: true },

  // DĄBROWA GÓRNICZA
  { stop_id: '3301', stop_code: 'DGR-CEN', stop_name: 'Dąbrowa Górnicza Centrum', city: 'Dąbrowa Górnicza', street: 'ul. Sobieskiego', stop_lat: 50.3219, stop_lon: 19.1886, demand: 1.8, shelter: true },
  { stop_id: '3302', stop_code: 'DGR-GOL', stop_name: 'Gołonóg Dworzec PKP', city: 'Dąbrowa Górnicza', street: 'ul. Kasprzaka', stop_lat: 50.3358, stop_lon: 19.2225, demand: 1.6, shelter: true },
  { stop_id: '3303', stop_code: 'DGR-HUT', stop_name: 'Dąbrowa Górnicza Huta Katowice', city: 'Dąbrowa Górnicza', street: 'Al. Piłsudskiego', stop_lat: 50.3401, stop_lon: 19.2564, demand: 1.7, shelter: true },

  // MYSŁOWICE
  { stop_id: '3401', stop_code: 'MYS-DWP', stop_name: 'Mysłowice Dworzec PKP', city: 'Mysłowice', street: 'ul. Powstańców', stop_lat: 50.2371, stop_lon: 19.1381, demand: 1.5, shelter: true },
  { stop_id: '3402', stop_code: 'MYS-KOP', stop_name: 'Mysłowice Kopalnia', city: 'Mysłowice', street: 'ul. Bytomska', stop_lat: 50.2325, stop_lon: 19.1244, demand: 1.4, shelter: true },

  // BYTOM
  { stop_id: '4001', stop_code: 'BYT-DWP', stop_name: 'Bytom Dworzec', city: 'Bytom', street: 'Pl. Wolskiego', stop_lat: 50.3455, stop_lon: 18.9182, demand: 2.0, shelter: true },
  { stop_id: '4002', stop_code: 'BYT-PSK', stop_name: 'Bytom Plac Sikorskiego', city: 'Bytom', street: 'Pl. Sikorskiego', stop_lat: 50.3472, stop_lon: 18.9225, demand: 1.8, shelter: true },
  { stop_id: '4003', stop_code: 'BYT-KAR', stop_name: 'Karb Dworzec', city: 'Bytom', street: 'ul. Konstytucji', stop_lat: 50.3547, stop_lon: 18.8861, demand: 1.5, shelter: true },
  { stop_id: '4004', stop_code: 'BYT-SZB', stop_name: 'Szombierki Kopalnia', city: 'Bytom', street: 'ul. Zabrzańska', stop_lat: 50.3358, stop_lon: 18.8919, demand: 1.4, shelter: true },
  { stop_id: '4005', stop_code: 'BYT-STR', stop_name: 'Bytom Stroszek', city: 'Bytom', street: 'ul. Strzelców Bytomskich', stop_lat: 50.3822, stop_lon: 18.9024, demand: 1.4, shelter: true },

  // PIEKARY ŚLĄSKIE
  { stop_id: '4101', stop_code: 'PIE-SZA', stop_name: 'Piekary Szarlej Kaufland', city: 'Piekary Śląskie', street: 'ul. Bytomska', stop_lat: 50.3709, stop_lon: 18.9478, demand: 1.4, shelter: true },
  { stop_id: '4102', stop_code: 'PIE-BAZ', stop_name: 'Piekary Bazylika', city: 'Piekary Śląskie', street: 'ul. Bytomska', stop_lat: 50.3788, stop_lon: 18.9462, demand: 1.5, shelter: true },

  // RUDA ŚLĄSKA
  { stop_id: '5001', stop_code: 'RSL-NW', stop_name: 'Nowy Bytom Centrum', city: 'Ruda Śląska', street: 'ul. Niedurnego', stop_lat: 50.2852, stop_lon: 18.8674, demand: 1.7, shelter: true },
  { stop_id: '5002', stop_code: 'RSL-WIR', stop_name: 'Wirek Kopalnia Pokój', city: 'Ruda Śląska', street: 'ul. 1 Maja', stop_lat: 50.2683, stop_lon: 18.8602, demand: 1.5, shelter: true },
  { stop_id: '5003', stop_code: 'RSL-HAL', stop_name: 'Halemba Pętla', city: 'Ruda Śląska', street: 'ul. 1 Maja', stop_lat: 50.2333, stop_lon: 18.8594, demand: 1.4, shelter: true },
  { stop_id: '5004', stop_code: 'RSL-CHB', stop_name: 'Chebzie Pętla', city: 'Ruda Śląska', street: 'ul. Dworcowa', stop_lat: 50.3005, stop_lon: 18.8698, demand: 1.6, shelter: true },

  // ZABRZE
  { stop_id: '6001', stop_code: 'ZAB-CP', stop_name: 'Zabrze Goethego / Centrum Przesiadkowe', city: 'Zabrze', street: 'ul. Goethego', stop_lat: 50.3087, stop_lon: 18.7863, demand: 2.0, shelter: true },
  { stop_id: '6002', stop_code: 'ZAB-WOL', stop_name: 'Zabrze Plac Wolności', city: 'Zabrze', street: 'Pl. Wolności', stop_lat: 50.3084, stop_lon: 18.7897, demand: 1.8, shelter: true },
  { stop_id: '6003', stop_code: 'ZAB-PLK', stop_name: 'Zabrze Politechnika Śląska', city: 'Zabrze', street: 'ul. Roosevelta', stop_lat: 50.2948, stop_lon: 18.7811, demand: 1.6, shelter: true },
  { stop_id: '6004', stop_code: 'ZAB-ROK', stop_name: 'Rokitnica Pętla', city: 'Zabrze', street: 'ul. Krakowska', stop_lat: 50.3516, stop_lon: 18.7611, demand: 1.5, shelter: true },
  { stop_id: '6005', stop_code: 'ZAB-GUD', stop_name: 'Guido Kopalnia', city: 'Zabrze', street: 'ul. 3 Maja', stop_lat: 50.2896, stop_lon: 18.7918, demand: 1.4, shelter: true },

  // GLIWICE
  { stop_id: '7001', stop_code: 'GLI-CP', stop_name: 'Gliwice Centrum Przesiadkowe', city: 'Gliwice', street: 'ul. Bohaterów Getta Warszawskiego', stop_lat: 50.3005, stop_lon: 18.6754, demand: 2.1, shelter: true },
  { stop_id: '7002', stop_code: 'GLI-RYN', stop_name: 'Gliwice Rynek', city: 'Gliwice', street: 'ul. Zwycięstwa', stop_lat: 50.2942, stop_lon: 18.6656, demand: 1.8, shelter: true },
  { stop_id: '7003', stop_code: 'GLI-PLP', stop_name: 'Gliwice Plac Piastów', city: 'Gliwice', street: 'Pl. Piastów', stop_lat: 50.2974, stop_lon: 18.6728, demand: 1.8, shelter: true },
  { stop_id: '7004', stop_code: 'GLI-POL', stop_name: 'Gliwice Politechnika', city: 'Gliwice', street: 'ul. Akademicka', stop_lat: 50.2882, stop_lon: 18.6776, demand: 1.8, shelter: true },
  { stop_id: '7005', stop_code: 'GLI-ARN', stop_name: 'Gliwice Arena', city: 'Gliwice', street: 'ul. Akademicka', stop_lat: 50.2816, stop_lon: 18.6869, demand: 1.5, shelter: true },
  { stop_id: '7006', stop_code: 'GLI-SOS', stop_name: 'Sośnica Sikorskiego', city: 'Gliwice', street: 'ul. Sikorskiego', stop_lat: 50.2788, stop_lon: 18.7281, demand: 1.4, shelter: true },
  { stop_id: '7007', stop_code: 'GLI-LBD', stop_name: 'Łabędy Dworzec PKP', city: 'Gliwice', street: 'ul. Staromiejska', stop_lat: 50.3358, stop_lon: 18.6225, demand: 1.4, shelter: true },

  // TYCHY & MIKOŁÓW
  { stop_id: '8001', stop_code: 'TYC-DWP', stop_name: 'Tychy Dworzec PKP', city: 'Tychy', street: 'ul. Andersa', stop_lat: 50.1329, stop_lon: 18.9693, demand: 1.9, shelter: true },
  { stop_id: '8002', stop_code: 'TYC-LOD', stop_name: 'Tychy Lodowisko', city: 'Tychy', street: 'ul. de Gaulle’a', stop_lat: 50.1235, stop_lon: 18.9958, demand: 1.6, shelter: true },
  { stop_id: '8003', stop_code: 'TYC-PAP', stop_name: 'Tychy Paprocany Pętla', city: 'Tychy', street: 'ul. Sikorskiego', stop_lat: 50.0972, stop_lon: 19.0061, demand: 1.6, shelter: true },
  { stop_id: '8004', stop_code: 'TYC-SZP', stop_name: 'Tychy Szpital Wojewódzki', city: 'Tychy', street: 'ul. Edukacji', stop_lat: 50.1238, stop_lon: 18.9765, demand: 1.5, shelter: true },
  { stop_id: '8005', stop_code: 'TYC-BRO', stop_name: 'Tychy Browar', city: 'Tychy', street: 'ul. Mikołowska', stop_lat: 50.1419, stop_lon: 18.9831, demand: 1.4, shelter: true },
  { stop_id: '8101', stop_code: 'MIK-DWP', stop_name: 'Mikołów Dworzec', city: 'Mikołów', street: 'ul. Miarki', stop_lat: 50.1711, stop_lon: 18.9022, demand: 1.6, shelter: true },
  { stop_id: '8102', stop_code: 'MIK-RYN', stop_name: 'Mikołów Rynek', city: 'Mikołów', street: 'Pl. 750-lecia', stop_lat: 50.1684, stop_lon: 18.9068, demand: 1.5, shelter: true },
];

export function getBuiltinGzmStops(filterCities?: string[]): BusStop[] {
  const rows =
    filterCities && filterCities.length > 0
      ? GZM_BUILTIN_GTFS_STOPS.filter((r) => filterCities.includes(r.city))
      : GZM_BUILTIN_GTFS_STOPS;

  const list = rows.length >= 6 ? rows : GZM_BUILTIN_GTFS_STOPS;

  return list.map((r) => ({
    id: `gtfs-${r.stop_id}`,
    stopCode: r.stop_code,
    name: r.stop_name,
    cityName: r.city,
    street: r.street,
    lat: r.stop_lat,
    lon: r.stop_lon,
    demand: r.demand,
    shelter: r.shelter ?? true,
  }));
}

/**
 * Simple RFC-4180 aware CSV line splitter supporting quoted commas inside GTFS stops.txt
 */
function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

/**
 * Parse a real GTFS `stops.txt` file uploaded by the user.
 * Keeps ALL stops across the entire GZM area (no artificial center-radius truncation!),
 * only merging identical-name opposite-side platforms within ~110m so the map stays clean.
 */
export function parseGtfsStopsTxt(
  csvText: string,
  centerLat = 50.2649,
  centerLon = 19.0238,
  maxStops = 15000
): { stops: BusStop[]; totalInFile: number } {
  const lines = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const firstNonEmpty = lines.findIndex((l) => l.trim().length > 0);
  if (firstNonEmpty === -1) return { stops: [], totalInFile: 0 };

  const headers = parseCsvLine(lines[firstNonEmpty]).map((h) =>
    h.trim().replace(/^\uFEFF/, '').toLowerCase()
  );
  const idIdx = headers.indexOf('stop_id');
  const codeIdx = headers.indexOf('stop_code');
  const nameIdx = headers.indexOf('stop_name');
  const latIdx = headers.indexOf('stop_lat');
  const lonIdx = headers.indexOf('stop_lon');

  if (nameIdx === -1 || latIdx === -1 || lonIdx === -1) {
    throw new Error('Plik nie zawiera wymaganych kolumn GTFS: stop_name, stop_lat, stop_lon.');
  }

  const picked: BusStop[] = [];
  const seenKeys = new Set<string>();
  let totalInFile = 0;

  for (let i = firstNonEmpty + 1; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;
    const cols = parseCsvLine(raw);
    const name = cols[nameIdx]?.trim();
    const lat = parseFloat(cols[latIdx] ?? '');
    const lon = parseFloat(cols[lonIdx] ?? '');
    if (!name || Number.isNaN(lat) || Number.isNaN(lon)) continue;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) continue;
    totalInFile++;

    // Gentle deduplication: same stop name within ~100m (opposite street platforms merged)
    const key = `${name.toLowerCase()}|${Math.round(lat * 900)}|${Math.round(lon * 650)}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const stopId = idIdx >= 0 && cols[idIdx]?.trim() ? cols[idIdx].trim() : String(i);
    const stopCode = codeIdx >= 0 ? cols[codeIdx]?.trim() : undefined;
    const dLat = lat - centerLat;
    const dLon = lon - centerLon;
    const dist = Math.sqrt(dLat * dLat + dLon * dLon);

    picked.push({
      id: `gtfs-user-${stopId}`,
      stopCode,
      name,
      lat,
      lon,
      street: stopCode ? `Kod GTFS: ${stopCode}` : 'Import GTFS stops.txt',
      demand: Number(Math.max(0.85, Math.min(2.1, 1.85 - dist * 3.2)).toFixed(2)),
      shelter: true,
    });

    if (picked.length >= maxStops) break;
  }

  return { stops: picked, totalInFile };
}
