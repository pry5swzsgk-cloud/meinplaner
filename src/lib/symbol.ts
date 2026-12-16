/**
 * Das App-Symbol in drei Farben. Form und Glas bleiben gleich, nur der Hintergrund wechselt:
 * Himbeer (wie bisher), Abend (Pflaume mit violettem Leuchten wie der Abend-Look) und ein dunkles Grün.
 * Die PNG-Dateien fürs iPhone (web/icon-180*.png, web/icon-512*.png) sind aus genau diesem SVG gerendert.
 */
export type SymbolFarbe = 'himbeer' | 'abend' | 'gruen';

export const SYMBOL_SCHLUESSEL = 'meinplaner-symbol';
export const SYMBOL_FARBEN: SymbolFarbe[] = ['himbeer', 'abend', 'gruen'];

interface Farben {
  /** Verlauf von oben links nach unten rechts. */
  verlauf: [string, string, string];
  /** Weißes Licht oben links (Deckkraft). */
  licht: number;
  /** Farbiges Leuchten unten links, nur am Abend. */
  leuchten?: string;
  /** Für die kleine Ansicht im Browser-Tab: zwei Farben reichen. */
  tab: [string, string];
}

const FARBEN: Record<SymbolFarbe, Farben> = {
  himbeer: { verlauf: ['#b83f80', '#6b1241', '#3f1a6e'], licht: 0.28, tab: ['#e85ea5', '#6b2fb0'] },
  abend: { verlauf: ['#7a4c86', '#2e1a37', '#150b1b'], licht: 0.22, leuchten: '#8a52e6', tab: ['#a874b8', '#3a1f52'] },
  gruen: { verlauf: ['#3f8c69', '#134634', '#0a2924'], licht: 0.24, tab: ['#4fa37c', '#0f3a2e'] },
};

/** Endung der Dateinamen: icon-180.png, icon-180-abend.png, icon-180-gruen.png. */
export const symbolEndung = (f: SymbolFarbe): string => (f === 'himbeer' ? '' : `-${f}`);

export const symbolLesen = (roh: unknown): SymbolFarbe => (roh === 'abend' || roh === 'gruen' ? roh : 'himbeer');

/** Das große Symbol (512 × 512) als SVG-Text. `id` hält die Verläufe auseinander, wenn mehrere Symbole auf einer Seite stehen. */
export function symbolSvg(farbe: SymbolFarbe, id = 's'): string {
  const f = FARBEN[farbe];
  const [a, b, c] = f.verlauf;
  const leuchten = f.leuchten
    ? `<radialGradient id='${id}v' cx='0.12' cy='0.98' r='0.62'><stop offset='0' stop-color='${f.leuchten}' stop-opacity='0.55'/><stop offset='1' stop-color='${f.leuchten}' stop-opacity='0'/></radialGradient>`
    : '';
  return (
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'>` +
    `<defs>` +
    `<linearGradient id='${id}g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='0.55' stop-color='${b}'/><stop offset='1' stop-color='${c}'/></linearGradient>` +
    `<radialGradient id='${id}l' cx='0.22' cy='0.1' r='0.6'><stop offset='0' stop-color='#ffffff' stop-opacity='${f.licht}'/><stop offset='1' stop-color='#ffffff' stop-opacity='0'/></radialGradient>` +
    leuchten +
    `</defs>` +
    `<rect width='512' height='512' fill='url(#${id}g)'/>` +
    (f.leuchten ? `<rect width='512' height='512' fill='url(#${id}v)'/>` : '') +
    `<rect width='512' height='512' fill='url(#${id}l)'/>` +
    `<rect x='104' y='118' width='304' height='286' rx='64' fill='#ffffff' fill-opacity='0.16' stroke='#ffffff' stroke-opacity='0.85' stroke-width='16'/>` +
    `<path d='M104 200 H408' stroke='#ffffff' stroke-opacity='0.6' stroke-width='16'/>` +
    `<rect x='168' y='250' width='84' height='72' rx='20' fill='#ffffff'/>` +
    `<rect x='176' y='86' width='22' height='66' rx='11' fill='#ffffff'/>` +
    `<rect x='314' y='86' width='22' height='66' rx='11' fill='#ffffff'/>` +
    `</svg>`
  );
}

/** Das kleine Symbol für den Browser-Tab (gröbere Form, damit es bei 16 px noch lesbar ist). */
export function tabSymbolSvg(farbe: SymbolFarbe): string {
  const [a, b] = FARBEN[farbe].tab;
  return (
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'>` +
    `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs>` +
    `<rect x='2' y='3' width='28' height='27' rx='8' fill='url(#g)'/>` +
    `<path d='M2 11.5 H30' stroke='#fff' stroke-opacity='.55' stroke-width='2'/>` +
    `<rect x='8' y='16' width='7' height='6' rx='2' fill='#fff'/>` +
    `</svg>`
  );
}

export const svgAlsAdresse = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/**
 * Setzt Tab-Symbol, Home-Bildschirm-Symbol und Manifest auf die gewählte Farbe. iPhone und iPad lesen das Symbol
 * nur beim „Zum Home-Bildschirm“: Ein schon abgelegtes Symbol ändert sich erst, wenn man die App neu hinzufügt.
 */
export function symbolAnwenden(farbe: SymbolFarbe, kopf: Document['head'] = document.head) {
  const endung = symbolEndung(farbe);
  const setze = (rel: string, href: string) => {
    const link = kopf.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (link && link.getAttribute('href') !== href) link.setAttribute('href', href);
  };
  setze('icon', svgAlsAdresse(tabSymbolSvg(farbe)));
  // Nur auf der Webseite: Als Einzeldatei auf dem PC gibt es die Bilder und das Manifest nicht.
  if (location.protocol === 'https:') {
    setze('apple-touch-icon', `icon-180${endung}.png`);
    setze('manifest', `manifest${endung}.webmanifest`);
  }
}
