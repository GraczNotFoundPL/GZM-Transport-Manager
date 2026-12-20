export const APP_VERSION = '0.2.1';
export const WHATS_NEW_STORAGE_PREFIX = 'tgm_whats_new_hidden_v';

export interface WhatsNewEntry {
  tag: string;
  title: string;
  description: string;
}

export const CURRENT_RELEASE_NOTES: {
  version: string;
  title: string;
  subtitle: string;
  dateLabel: string;
  items: WhatsNewEntry[];
} = {
  version: APP_VERSION,
  title: 'Co nowego w Transport GZM Manager?',
  subtitle: 'Aktualizacja v0.2.1 — poprawki mapy, blokada przystanków na zamkniętych ulicach i reset haseł.',
  dateLabel: 'Grudzień 2026',
  items: [
    {
      tag: 'POPRAWKA',
      title: 'Blokada przystanków tylko na zamkniętej ulicy',
      description:
        'Podczas tworzenia i edycji linii nie można dodawać przystanków leżących bezpośrednio na zamkniętej ulicy (oznaczone czerwonym ✕). Przystanki na sąsiednich ulicach i przy pozostałych zdarzeniach są w pełni klikalne.',
    },
    {
      tag: 'POPRAWKA',
      title: 'Stabilne nazwy przystanków i klikanie w strefach zdarzeń',
      description:
        'Usunięto miganie nazw przystanków po najechaniu myszką oraz poprawiono warstwy mapy, dzięki czemu obszary zdarzeń i linie tras nie przechwytują kliknięć.',
    },
    {
      tag: 'NOWOŚĆ',
      title: 'Wymuszanie resetu hasła w panelu administratora',
      description:
        'Administrator może wylogować użytkownika (także z zapamiętanej sesji) i wymusić zmianę hasła przy kolejnym logowaniu starym hasłem.',
    },
    {
      tag: 'NOWOŚĆ',
      title: 'Tablica SIP, kontrolerzy, czystość floty i zgłoszenia (seria 0.2)',
      description:
        'W serii 0.2 dodano też elektroniczną tablicę odjazdów SDIP/SIP, kontrolerów biletów, myjnię taboru, wydarzenia masowe, linie zastępcze Z oraz formularz zgłoszeń w Ustawieniach.',
    },
  ],
};

/**
 * Compares two simple semver strings (e.g. "0.2.0" vs "0.3.1").
 * Returns > 0 if `remote` is strictly newer than `current`.
 */
export function isRemoteVersionNewer(current: string, remote?: string): boolean {
  if (!remote) return false;
  const clean = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const a = clean(current);
  const b = clean(remote);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (bv > av) return true;
    if (bv < av) return false;
  }
  return false;
}
