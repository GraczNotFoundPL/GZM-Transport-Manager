export const APP_VERSION = '0.2.0';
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
  subtitle: 'Aktualizacja operacyjna — więcej realizmu w dyspozytorni i lepszy kontakt z testerami.',
  dateLabel: 'Grudzień 2026',
  items: [
    {
      tag: 'NOWOŚĆ',
      title: 'Tablica odjazdów SDIP / SIP na żywo',
      description:
        'Po kliknięciu dowolnego przystanku na mapie wyświetla się elektroniczna tablica odjazdów z najbliższymi kursami, opóźnieniami i oznaczeniem linii zastępczych Z.',
    },
    {
      tag: 'NOWOŚĆ',
      title: 'Kontrolerzy biletów i czystość taboru',
      description:
        'Zatrudniaj kontrolerów w zakładce Budżet, aby ograniczać jazdę na gapę i zbierać wpływy z mandatów. W zakładce Flota dbaj o czystość autobusów w myjni zajezdni.',
    },
    {
      tag: 'NOWOŚĆ',
      title: 'Wydarzenia masowe i komunikacja zastępcza (Z)',
      description:
        'Koncerty w Spodku czy mecze na Stadionie Śląskim zwiększają popyt na pasażerów, a awarie sieci tramwajowej pozwalają szybko uruchomić linię zastępczą typu Z.',
    },
    {
      tag: 'SYSTEM',
      title: 'Sprawdzanie aktualizacji i kontakt z administratorem',
      description:
        'Gra wykrywa nowe wydania .exe, a w Ustawieniach możesz zgłaszać błędy/pomysły oraz wysyłać prośby o zmianę loginu, hasła lub nazwy wyświetlanej.',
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
