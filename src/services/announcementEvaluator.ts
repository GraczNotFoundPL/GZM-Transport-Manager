import {
  ActiveIncident,
  AnnouncementChannel,
  AnnouncementEvaluation,
  AnnouncementTone,
  BusLine,
  BusStop,
  GraphicAnnouncementData,
  PassengerReview,
} from '../types/transit';
import { PASSENGER_NAMES } from '../data/catalog';

const JARGON_PATTERNS = [
  'niniejszym',
  'przedmiotow',
  'w związku z zaistniałą',
  'niezależnych od przewoźnika',
  'realizacja przewozów',
  'zostaje zawieszon',
  'wprowadza się czasową zmianę organizacji',
  'prosi się o stosowanie',
  'decyzją dyspozytora',
  'występujące perturbacje',
  'eksploatacyjn',
];

const CAUSE_WORDS = [
  'awari', 'zamknięt', 'zamknięci', 'kolizj', 'wypad', 'remont', 'objazd',
  'zablokowan', 'korek', 'utrudnien', 'zgromadzeni', 'parad', 'marsz',
  'sygnalizacj', 'światł', 'usterk', 'wodociąg', 'prace', 'droga', 'stadion',
];

const ALTERNATIVE_WORDS = [
  'objazd', 'przez ', 'zastępcz', 'pieszo', 'przesiad', 'alternatyw', 'ominą',
  'pominię', 'skrócon', 'kursuj', 'kierowan', 'tramwaj', 'sąsiedni',
  'tymczasow', 'zamiast', 'jedzie', 'pojadą', 'wyłączon', 'obsługiwan',
];

const DURATION_WORDS = [
  'min', 'godz', 'do ', 'około', 'ok.', 'potrwa', 'odwołania',
  'wieczor', 'rana', 'północ', 'obowiązuje', 'szacowan',
];

export function evaluateAnnouncement(
  text: string,
  channels: AnnouncementChannel[],
  tone: AnnouncementTone,
  incident: ActiveIncident,
  lines: BusLine[],
  stops: BusStop[],
  graphic?: GraphicAnnouncementData
): AnnouncementEvaluation {
  const combinedText = [
    graphic?.headerLabel ?? '',
    graphic?.detourNote ?? '',
    text,
    graphic?.validFrom ?? '',
    graphic?.validTo ?? '',
  ]
    .join(' ')
    .trim();

  const lower = combinedText.toLowerCase();
  const noteWords = (text.trim() || graphic?.detourNote?.trim() || '').split(/\s+/).filter(Boolean);
  const wordCount = noteWords.length;

  const affectedLines = lines.filter((l) => incident.affectedLineIds.includes(l.id));
  const graphicLines = graphic?.lineNumbers ?? [];
  const hasLineNumbers =
    graphicLines.length > 0 ||
    (affectedLines.length > 0 && affectedLines.some((l) => combinedText.includes(l.number)));

  const hasCause = CAUSE_WORDS.some((w) => lower.includes(w));

  const streetToken = incident.streetName
    .replace(/^ul\.\s*/i, '')
    .replace(/^al\.\s*/i, '')
    .split(' ')[0]
    .toLowerCase();
  const affectedStops = stops.filter((s) => incident.affectedStopIds.includes(s.id));
  const hasStopInGraphic = (graphic?.stopItems?.length ?? 0) >= 2;
  const mentionedStop = affectedStops.some((s) =>
    lower.includes(s.name.split(' ')[0].toLowerCase())
  );
  const hasLocation =
    (streetToken.length >= 3 && lower.includes(streetToken)) || mentionedStop || hasStopInGraphic;

  const hasAlternative =
    ALTERNATIVE_WORDS.some((w) => lower.includes(w)) ||
    Boolean(graphic?.stopItems?.some((s) => s.status === 'detour' || s.status === 'temporary'));

  const hasDuration =
    DURATION_WORDS.some((w) => lower.includes(w)) ||
    Boolean(graphic?.validTo && graphic.validTo.trim().length >= 3) ||
    /\b\d{1,2}:\d{2}\b/.test(combinedText);

  const hasDiagram = Boolean(
    graphic?.showStopDiagram && (graphic.stopItems?.length ?? 0) >= 2
  );

  // 1. Simplicity (Prostota grafiki i tekstu)
  let simplicityScore = 100;
  const jargonHits = JARGON_PATTERNS.filter((p) => lower.includes(p));
  simplicityScore -= jargonHits.length * 16;
  if (wordCount < 5) simplicityScore -= 24;
  if (wordCount > 45) simplicityScore -= 18;
  if (wordCount > 75) simplicityScore -= 24;
  if (hasDiagram) simplicityScore += 8; // visual schema dramatically improves readability
  simplicityScore = Math.max(10, Math.min(100, Math.round(simplicityScore)));

  // 2. Informativeness (Doinformowanie)
  let informativenessScore = 0;
  if (hasCause) informativenessScore += 20;
  if (hasLineNumbers) informativenessScore += 22;
  if (hasLocation) informativenessScore += 20;
  if (hasAlternative) informativenessScore += 20;
  if (hasDuration) informativenessScore += 18;
  informativenessScore = Math.max(10, Math.min(100, Math.round(informativenessScore)));

  // 3. Graphic Completeness (Grafika jak w GZM)
  let graphicScore = 30;
  if (graphic) {
    if (graphic.headerLabel.trim().length >= 4) graphicScore += 15;
    if (graphic.lineNumbers.length > 0) graphicScore += 18;
    if (graphic.validFrom.trim() && graphic.validTo.trim()) graphicScore += 12;
    if (graphic.showStopDiagram && graphic.stopItems.length >= 2) graphicScore += 20;
    if (graphic.stopItems.some((s) => s.status === 'skipped' || s.status === 'detour' || s.status === 'temporary')) {
      graphicScore += 10;
    }
    if (incident.severity === 'high' && graphic.bannerTheme === 'red') graphicScore += 5;
    if (incident.severity === 'medium' && graphic.bannerTheme === 'yellow') graphicScore += 5;
  }
  graphicScore = Math.max(10, Math.min(100, Math.round(graphicScore)));

  // 4. Channel Score
  let channelScore = channels.length === 0 ? 10 : Math.min(100, 42 + channels.length * 14);
  if (incident.severity === 'high' && channels.includes('sip_board') && channels.includes('mobile_app')) {
    channelScore = Math.min(100, channelScore + 12);
  }

  // 5. Tone Score
  let toneScore = 80;
  if (incident.severity === 'high' && tone === 'urgent') toneScore = 96;
  else if (incident.severity === 'medium' && (tone === 'informative' || tone === 'apologetic')) toneScore = 92;
  else if (incident.severity === 'low' && tone === 'urgent') toneScore = 62;

  const overallScore = Math.round(
    simplicityScore * 0.25 +
      informativenessScore * 0.32 +
      graphicScore * 0.25 +
      channelScore * 0.1 +
      toneScore * 0.08
  );

  let grade: AnnouncementEvaluation['grade'] = 'F';
  if (overallScore >= 86) grade = 'A';
  else if (overallScore >= 72) grade = 'B';
  else if (overallScore >= 56) grade = 'C';
  else if (overallScore >= 40) grade = 'D';

  const strengths: string[] = [];
  const improvements: string[] = [];

  if (hasDiagram) strengths.push('Czytelny schemat graficzny przystanków ułatwia pasażerom orientację w sekundę.');
  else improvements.push('Włącz schemat graficzny i zaznacz min. 2 przystanki (wyłączone / objazd).');

  if (hasLineNumbers) strengths.push('Wyraźne kafelki z numerami linii objętych zmianami.');
  else improvements.push('Dodaj numery linii na plakacie GZM.');

  if (hasCause) strengths.push('Jasna przyczyna utrudnień w opisie.');
  else improvements.push('Dopisz krótką przyczynę (np. awaria wodociągu, remont, kolizja).');

  if (hasAlternative) strengths.push('Pokazano trasę objazdową lub przystanek zastępczy.');
  else improvements.push('Wskaż przystanek tymczasowy lub trasę objazdową.');

  if (hasDuration) strengths.push('Określono czas obowiązywania zmian.');
  else improvements.push('Uzupełnij datę / godzinę obowiązywania (Od – Do).');

  if (jargonHits.length > 0) improvements.push(`Unikaj urzędowego języka (np. „${jargonHits[0]}”).`);

  const satisfactionDelta = Number(((overallScore - 58) / 13).toFixed(1));
  const ridershipMultiplierDelta = Number(((overallScore - 60) / 380).toFixed(3));
  const reputationBonusPln =
    overallScore >= 85 ? 9500 : overallScore >= 72 ? 4000 : overallScore >= 55 ? 0 : -4500;

  const pickAuthor = (idx: number) =>
    PASSENGER_NAMES[(idx + combinedText.length) % PASSENGER_NAMES.length];

  const reviews: PassengerReview[] = [];
  if (overallScore >= 82) {
    reviews.push({
      id: 'rev-1',
      author: pickAuthor(1),
      sentiment: 'positive',
      comment: 'Świetna grafika jak w najlepszych komunikatach GZM! Od razu widać, które przystanki są wyłączone.',
    });
    reviews.push({
      id: 'rev-2',
      author: pickAuthor(5),
      sentiment: 'positive',
      comment: 'Zero ściany tekstu, konkretna mapa zmian i czytelny kolor. Tak powinno się informować.',
    });
  } else if (overallScore >= 60) {
    reviews.push({
      id: 'rev-1',
      author: pickAuthor(2),
      sentiment: 'neutral',
      comment: hasDiagram
        ? 'Schemat przystanków pomaga, ale przydałby się dokładniejszy opis którędy jedzie objazd.'
        : 'Grafika jest niezła, ale brakuje wizualnego schematu wyłączonych przystanków.',
    });
    reviews.push({
      id: 'rev-2',
      author: pickAuthor(6),
      sentiment: 'neutral',
      comment: 'Informacja zrozumiała, choć przy dużych zmianach dobrze dać wyraźny czas trwania.',
    });
  } else {
    reviews.push({
      id: 'rev-1',
      author: pickAuthor(3),
      sentiment: 'negative',
      comment: !hasLineNumbers
        ? 'Których linii dotyczy ta grafika?! Muszę zgadywać stojąc na przystanku.'
        : 'Brak konkretów i schematu trasy — pasażerowie nie wiedzą, dokąd iść na objazd.',
    });
    reviews.push({
      id: 'rev-2',
      author: pickAuthor(8),
      sentiment: 'negative',
      comment: jargonHits.length > 0
        ? 'Za dużo urzędowego bełkotu zamiast prostej informacji graficznej.'
        : 'Komunikat wygląda niekompletnie, uzupełnij szczegóły dla podróżnych.',
    });
  }

  return {
    simplicityScore,
    informativenessScore,
    graphicScore,
    channelScore,
    toneScore,
    overallScore,
    grade,
    strengths: strengths.slice(0, 4),
    improvements: improvements.slice(0, 4),
    checklist: {
      hasCause,
      hasLineNumbers,
      hasLocation,
      hasAlternative,
      hasDuration,
      hasDiagram,
    },
    satisfactionDelta,
    ridershipMultiplierDelta,
    reputationBonusPln,
    reviews,
  };
}
