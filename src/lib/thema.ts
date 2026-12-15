/** Tag-Look (Himbeer-Glas) oder Abend-Look (Pflaumen-Glas). */
export type Thema = 'tag' | 'abend';
export type ThemaWahl = 'auto' | Thema;

export const THEMA_SCHLUESSEL = 'meinplaner-thema';

/** Abend gilt von 18 bis 6 Uhr. Dieselbe Regel steht als kleines Skript in index.html, damit beim Laden nichts flackert. */
export const istAbend = (minuten: number): boolean => minuten >= 18 * 60 || minuten < 6 * 60;

export const themaFuer = (wahl: ThemaWahl, minuten: number): Thema => (wahl === 'auto' ? (istAbend(minuten) ? 'abend' : 'tag') : wahl);
