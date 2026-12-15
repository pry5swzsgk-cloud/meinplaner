import { addDays, endOfMonth, nextSaturday } from 'date-fns';
import type { Datum, Prioritaet } from '../../store/typen';
import { ausDatum, plusTage, wochenStart, wochentag, zuDatum } from '../datum';

/**
 * Plannys eigenes Sprachverständnis: Es zerlegt einen deutschen Satz in Absicht, Art, Titel, Tag und Uhrzeit.
 * Läuft komplett im Browser, ohne Internet und ohne KI-Dienst. Was es nicht sicher erkennt, lässt es leer –
 * das Gespräch fragt dann nach (siehe gespraech.ts).
 */

export type Art = 'termin' | 'erinnerung' | 'aufgabe' | 'todo' | 'ziel';
export type Tageszeit = 'morgens' | 'mittags' | 'nachmittags' | 'abends' | 'nachts';
export type Absicht = 'anlegen' | 'aendern' | 'loeschen' | 'hilfe' | 'gruss' | 'dank' | 'abbruch' | 'ja' | 'nein' | 'unklar';

export interface Zeit {
  stunde: number;
  minute: number;
}

export interface Erkannt {
  absicht: Absicht;
  art?: Art;
  /** Die Art steht ausdrücklich im Satz („Termin“, „To-do“ …), sie ist nicht nur vermutet. */
  artGenannt?: boolean;
  titel?: string;
  datum?: Datum;
  /** Bei Änderungen: der alte Tag („vom 3.1. auf den 5.1.“), hilft beim Finden. */
  alterDatum?: Datum;
  /** Das Datum stand hinter „bis“ (Frist). */
  bisDatum?: boolean;
  /** „nächste Woche“ ohne Tag. */
  naechsteWoche?: boolean;
  start?: Zeit;
  ende?: Zeit;
  dauer?: number;
  /** Uhrzeit wie „um 3“: 03:00 oder 15:00? */
  mehrdeutig?: boolean;
  tageszeit?: Tageszeit;
  prioritaet?: Prioritaet;
  ohneFrist?: boolean;
  /** Bei Änderungen und beim Löschen: Text, mit dem der Eintrag gesucht wird. */
  suche?: string;
  neuerTitel?: string;
  /** „das“, „es“, „ihn“: meint den Eintrag, über den zuletzt gesprochen wurde. */
  bezug?: boolean;
  /** Tag oder Uhrzeit standen hinter „auf“ („Zahnarzt auf 16 Uhr“): vielleicht eine Änderung. */
  auf?: boolean;
  /** Eine Frage zum Plan: „Was steht morgen an?“, „Wann ist der Zahnarzt?“ */
  frage?: boolean;
}

// Wortgrenzen, die auch mit Umlauten funktionieren (\b kennt nur ASCII).
const A = '(?<![\\p{L}\\p{N}])';
const Z = '(?![\\p{L}\\p{N}])';

const ZAHLWOERTER: Record<string, number> = {
  null: 0,
  ein: 1,
  eine: 1,
  einer: 1,
  einem: 1,
  eins: 1,
  zwei: 2,
  drei: 3,
  vier: 4,
  fünf: 5,
  fuenf: 5,
  sechs: 6,
  sieben: 7,
  acht: 8,
  neun: 9,
  zehn: 10,
  elf: 11,
  zwölf: 12,
  zwoelf: 12,
};
/** Stunden als Wort, ohne „ein/eine“ (die wären sonst überall). */
const STUNDE_WORT = '(?:eins|zwei|drei|vier|f(?:ü|ue)nf|sechs|sieben|acht|neun|zehn|elf|zw(?:ö|oe)lf)';
const ANZAHL = '(?:\\d+|eine[mnr]?|ein|zwei|drei|vier|f(?:ü|ue)nf|sechs|sieben|acht|neun|zehn|elf|zw(?:ö|oe)lf)';

const zahlAus = (s: string): number => (/^\d+$/.test(s) ? Number(s) : (ZAHLWOERTER[s.toLowerCase()] ?? NaN));

const MONATE: [RegExp, number][] = [
  [/^(januar|jänner|jan)$/, 1],
  [/^(februar|feb)$/, 2],
  [/^(märz|maerz|mär|mrz)$/, 3],
  [/^(april|apr)$/, 4],
  [/^mai$/, 5],
  [/^(juni|jun)$/, 6],
  [/^(juli|jul)$/, 7],
  [/^(august|aug)$/, 8],
  [/^(september|sept|sep)$/, 9],
  [/^(oktober|okt)$/, 10],
  [/^(november|nov)$/, 11],
  [/^(dezember|dez)$/, 12],
];
const MONAT_MUSTER =
  '(januar|jänner|jan|februar|feb|märz|maerz|mär|mrz|april|apr|mai|juni|jun|juli|jul|august|aug|september|sept|sep|oktober|okt|november|nov|dezember|dez)';
const WOCHENTAGE = ['montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag', 'sonntag'];

/**
 * Hält den Satz und merkt sich, welche Zeichen schon erkannt („verbraucht“) sind. Gesucht wird immer im Rest,
 * so findet die Uhrzeitsuche keine Ziffern, die schon zu einem Datum gehören. Was übrig bleibt, wird zum Titel.
 */
class Satz {
  private verbraucht: boolean[];
  constructor(readonly text: string) {
    this.verbraucht = Array.from(text, () => false);
  }

  /** Text mit Leerzeichen an verbrauchten Stellen; gleiche Länge wie das Original, damit die Indizes passen. */
  private sichtbar(): string {
    let s = '';
    for (let i = 0; i < this.text.length; i++) s += this.verbraucht[i] ? ' ' : this.text[i];
    return s;
  }

  /** Ruft `fn` für jeden Treffer auf; gibt `fn` true zurück, gilt der Treffer als verbraucht. */
  finde(muster: string, fn: (m: RegExpExecArray, davor: string) => boolean | void, nurErster = false) {
    const re = new RegExp(muster, 'giu');
    const s = this.sichtbar();
    for (const m of s.matchAll(re)) {
      const davor = s.slice(Math.max(0, m.index - 12), m.index).toLowerCase();
      if (fn(m as RegExpExecArray, davor)) {
        this.verbrauche(m.index, m.index + m[0].length);
        if (nurErster) return;
      }
    }
  }

  /** Verbraucht direkt vor `bis` stehende Wörter wie „bis“, „am“, „auf den“. */
  verbrauche(von: number, bis: number) {
    for (let i = von; i < bis; i++) this.verbraucht[i] = true;
  }

  /** Verbraucht das Wort unmittelbar vor `index`, wenn es eines der genannten ist. */
  verbraucheDavor(index: number, woerter: string[]) {
    const s = this.sichtbar().slice(0, index);
    const m = s.match(new RegExp(`${A}(${woerter.join('|')})\\s+$`, 'iu'));
    if (m?.index !== undefined) this.verbrauche(m.index, index);
  }

  rest(): string {
    return this.sichtbar().replace(/\s+/g, ' ').trim();
  }
}

/** Nächstes Vorkommen eines Wochentags (1 = Montag); `auchHeute` lässt den heutigen Tag zu. */
function naechsterWochentag(heute: Datum, ziel: number, auchHeute: boolean): Datum {
  const jetzt = wochentag(heute);
  let diff = (ziel - jetzt + 7) % 7;
  if (diff === 0 && !auchHeute) diff = 7;
  return plusTage(heute, diff);
}

/** Ein Datum ohne Jahr liegt im laufenden Jahr, oder im nächsten, wenn es dieses Jahr schon vorbei ist. */
function mitJahr(heute: Datum, tag: number, monat: number, jahr?: number): Datum | undefined {
  if (monat < 1 || monat > 12 || tag < 1 || tag > 31) return undefined;
  let j = jahr ?? Number(heute.slice(0, 4));
  if (j < 100) j += 2000;
  const kandidat = (jj: number) => `${jj}-${String(monat).padStart(2, '0')}-${String(tag).padStart(2, '0')}`;
  let d = kandidat(j);
  // Ungültige Tage wie 31.02. fallen hier heraus.
  const geprueft = zuDatum(ausDatum(d));
  if (geprueft !== d) return undefined;
  if (jahr === undefined && d < heute) d = kandidat(j + 1);
  return d;
}

const ABBRUCH = /^(abbrechen|abbruch|stopp?|vergiss es|egal|lass( es)?|nein danke|doch nicht|cancel)[.!]*$/iu;
const GRUSS = /^(hallo|hi|hey|moin|servus|guten (morgen|tag|abend)|na)( planny)?[.!]*$/iu;
const DANK = /^(danke|danke schön|dankeschön|vielen dank|super|perfekt|top|cool|passt|ok danke)[.!]*$/iu;
const HILFE = /^(hilfe|help|\?|was kannst du( alles)?|wie funktionierst du|was geht)[.!?]*$/iu;
const JA = /^(ja|jo|jap|jep|klar|genau|ok|okay|mach( das)?|gerne?|ja bitte|bitte)[.!]*$/iu;
const NEIN = /^(nein|nee|ne|nö|lieber nicht|auf keinen fall)[.!]*$/iu;
const FRAGE = /^(was|wann|welche[nrs]?|wie\s+sieht|hab(?:e)?\s+ich|hast\s+du|steht|stehen|gibt\s+es|ist|sind)(?![\p{L}])/iu;

const AENDERN = `${A}(verschieb\\p{L}*|verleg\\p{L}*|(?:ä|ae)nder\\p{L}*|aktualisier\\p{L}*|korrigier\\p{L}*|umbenenn\\p{L}*|benenn\\p{L}*|pass(?:e|en|t)?(?=\\s.*${A}an${Z}))${Z}`;
const LOESCHEN = `${A}(l(?:ö|oe)sch\\p{L}*|entfern\\p{L}*|streich\\p{L}*|absag\\p{L}*)${Z}`;

/** Zerlegt eine Nachricht. `heute` ist das heutige Datum (JJJJ-MM-TT), `jetzt` die Uhrzeit in Minuten (für „in 2 Stunden“). */
export function verstehe(eingabe: string, heute: Datum, jetzt?: number): Erkannt {
  const roh = eingabe.trim();
  const kurz = roh.toLowerCase();
  if (!roh) return { absicht: 'unklar' };
  if (ABBRUCH.test(kurz)) return { absicht: 'abbruch' };
  if (NEIN.test(kurz)) return { absicht: 'nein' };
  if (JA.test(kurz)) return { absicht: 'ja' };
  if (GRUSS.test(kurz)) return { absicht: 'gruss' };
  if (DANK.test(kurz)) return { absicht: 'dank' };
  if (HILFE.test(kurz)) return { absicht: 'hilfe' };

  // Eine Begrüßung am Anfang gehört nicht zum Eintrag: „Hallo Planny, trag morgen … ein“.
  const text = roh.replace(/^(hallo|hi|hey|moin|servus|guten\s+(?:morgen|tag|abend))(\s+planny)?\s*[,!.:]?\s+(?=\S)/iu, '');
  const satz = new Satz(text);
  const e: Erkannt = { absicht: 'anlegen' };
  if (FRAGE.test(text)) e.frage = true;

  // Titel in Anführungszeichen gilt wörtlich.
  satz.finde('[„"“»](.+?)[“"”«]', (m) => {
    if (e.titel) return false;
    e.titel = m[1].trim();
    return true;
  });

  // Umbenennen: „Benenne Zahnarzt in Kieferorthopäde um“, „Zahnarzt in Kieferorthopäde umbenennen“.
  satz.finde(`${A}benenn\\p{L}*\\s+(.+?)\\s+(?:in|zu)\\s+(.+?)\\s+um${Z}`, (m) => {
    e.absicht = 'aendern';
    e.suche = m[1];
    e.neuerTitel = m[2];
    return true;
  });
  satz.finde(`${A}(?:(.+?)\\s+)?(?:in|zu)\\s+(.+?)\\s+umbenennen${Z}`, (m) => {
    e.absicht = 'aendern';
    e.suche = m[1];
    e.neuerTitel = m[2];
    return true;
  });
  satz.finde(`${A}(?:soll|sollte)\\s+(?:jetzt\\s+|lieber\\s+|stattdessen\\s+)?(.+?)\\s+hei(?:ß|ss)en${Z}`, (m) => {
    e.absicht = 'aendern';
    e.neuerTitel = m[1];
    return true;
  });
  satz.finde(`${A}(?:neuer\\s+(?:titel|name)|umbenennen\\s+in)\\s*:?\\s+(.+)$`, (m) => {
    e.absicht = 'aendern';
    e.neuerTitel = m[1];
    return true;
  });

  satz.finde(LOESCHEN, () => {
    e.absicht = 'loeschen';
    return true;
  });
  // „sag den Zahnarzt ab“
  satz.finde(`${A}sag\\p{L}*${Z}(?=.*${A}ab${Z})`, () => {
    e.absicht = 'loeschen';
    return true;
  });
  if (e.absicht !== 'loeschen') {
    satz.finde(AENDERN, () => {
      e.absicht = 'aendern';
      return true;
    });
  }

  // Art des Eintrags.
  satz.finde(`${A}(erinner\\p{L}*|reminder|denk\\p{L}*\\s+(?:mich\\s+)?(?:da)?ran)${Z}`, () => {
    e.art = 'erinnerung';
    e.artGenannt = true;
    return true;
  });
  satz.finde(`${A}(?:(?:auf\\s+)?(?:die|meine)\\s+)?(to[\\s-]?dos?(?:[\\s-]?liste)?|aufgabenliste)${Z}`, () => {
    e.art ??= 'todo';
    e.artGenannt = true;
    return true;
  });
  satz.finde(`${A}(?:mein(?:e|em)?\\s+|neue[sn]?\\s+)?ziele?${Z}`, () => {
    e.art ??= 'ziel';
    e.artGenannt = true;
    return true;
  });
  satz.finde(`${A}aufgabe${Z}`, () => {
    e.art ??= 'aufgabe';
    e.artGenannt = true;
    return true;
  });
  satz.finde(`${A}(?:termine?|kalendereintrag)${Z}`, () => {
    e.art ??= 'termin';
    e.artGenannt = true;
    return true;
  });
  // „Meeting“, „Treffen“ … bleiben im Titel stehen, zeigen aber einen Termin an.
  if (!e.art && new RegExp(`${A}(meeting|besprechung|treffen|verabredung|arzt|zahnarzt|friseur|date|\\p{L}+termin|doctor|dentist|hairdresser|barber|reuni[oó]n|m[eé]dico|dentista|peluquer[ií]a)${Z}`, 'iu').test(text)) {
    e.art = 'termin';
  }

  // Daten. Bei Änderungen zählt das Datum hinter „auf/nach“ als neues, das hinter „vom/am“ als altes.
  const daten: { datum: Datum; davor: string }[] = [];
  const merke = (datum: Datum | undefined, davor: string, m?: RegExpExecArray) => {
    if (!datum) return false;
    daten.push({ datum, davor });
    // Präpositionen davor gehören nicht in den Titel: „bis Freitag“, „am 3.1.“.
    if (m) satz.verbraucheDavor(m.index, PRAEPOSITIONEN);
    return true;
  };
  satz.finde(`${A}(\\d{4})-(\\d{2})-(\\d{2})${Z}`, (m, davor) => merke(mitJahr(heute, +m[3], +m[2], +m[1]), davor, m));
  satz.finde(`${A}(\\d{1,2})\\.(\\d{1,2})\\.(?:(\\d{4}|\\d{2})${Z})?`, (m, davor) => {
    if (/(um|ab|gegen)\s+$/.test(davor)) return false;
    return merke(mitJahr(heute, +m[1], +m[2], m[3] ? +m[3] : undefined), davor, m);
  });
  satz.finde(`(?<=${A}(?:am|zum|bis|vom|auf\\s+den)\\s+)(\\d{1,2})\\.(\\d{1,2})(?![\\d.:])(?!\\s*uhr)`, (m, davor) =>
    merke(mitJahr(heute, +m[1], +m[2]), davor, m),
  );
  satz.finde(`${A}(\\d{1,2})\\.?\\s*${MONAT_MUSTER}(?![\\p{L}])\\.?(?:\\s+(\\d{4})(?!\\d))?`, (m, davor) => {
    const monat = MONATE.find(([re]) => re.test(m[2].toLowerCase()))?.[1];
    return monat ? merke(mitJahr(heute, +m[1], monat, m[3] ? +m[3] : undefined), davor, m) : false;
  });
  // Nur ein Monat: „bis Ende Juni“, „Anfang März“, „im Oktober“ (ohne Vorwort zählt der Monat nicht, „Jan“ kann ein Name sein).
  satz.finde(
    `${A}((?:im|bis|zum|ab)\\s+)?(?:(ende|anfang|mitte)\\s+)?(januar|februar|m(?:ä|ae)rz|april|mai|juni|juli|august|september|oktober|november|dezember)(?:\\s+(\\d{4}))?${Z}`,
    (m, davor) => {
      if (!m[1] && !m[2]) return false;
      const monat = MONATE.find(([re]) => re.test(m[3].toLowerCase()))?.[1];
      if (!monat) return false;
      const wann = m[2]?.toLowerCase();
      const j = m[4] ? +m[4] : Number(heute.slice(0, 4));
      const letzter = endOfMonth(new Date(j, monat - 1, 1)).getDate();
      let d = mitJahr(heute, wann === 'anfang' ? 1 : wann === 'mitte' ? 15 : letzter, monat, m[4] ? j : undefined);
      // Ende Februar im nächsten Jahr kann einen anderen letzten Tag haben.
      if (!d && !m[4] && wann !== 'anfang' && wann !== 'mitte') d = zuDatum(endOfMonth(new Date(j + 1, monat - 1, 1)));
      return merke(d, m[1]?.toLowerCase().startsWith('bis') ? 'bis ' : davor, m);
    },
  );
  satz.finde(`${A}(?:(?:zum|bis\\s+zum|am)\\s+)?(?:jahresende|ende\\s+des\\s+jahres)${Z}`, (m, davor) =>
    merke(`${heute.slice(0, 4)}-12-31`, /bis/i.test(m[0]) ? 'bis ' : davor, m),
  );
  satz.finde(`${A}(?:(?:zum|bis\\s+zum|am)\\s+)?ende\\s+der\\s+woche${Z}`, (m, davor) =>
    merke(plusTage(wochenStart(heute), 6), /bis/i.test(m[0]) ? 'bis ' : davor, m),
  );
  // „nächste Woche Dienstag“, „Dienstag nächste Woche“.
  const WT = '(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)s?';
  const NW = '(?:in\\s+der\\s+)?n(?:ä|ae)chste[nr]?\\s+woche';
  satz.finde(`${A}(?:${NW}\\s+(?:am\\s+)?${WT}|(?:am\\s+)?${WT.replace('(', '(?<wt2>')}\\s+${NW})${Z}`, (m, davor) => {
    const tag = (m[1] ?? m.groups?.wt2 ?? '').toLowerCase();
    const i = WOCHENTAGE.indexOf(tag);
    return i >= 0 ? merke(plusTage(wochenStart(heute), 7 + i), davor, m) : false;
  });
  satz.finde(`${A}(heute|heut|morgen|(?:ü|ue)bermorgen)${Z}`, (m, davor) => {
    const w = m[1].toLowerCase();
    const plus = w.startsWith('heut') ? 0 : w === 'morgen' ? 1 : 2;
    return merke(plusTage(heute, plus), davor, m);
  });
  satz.finde(
    `${A}(?:(n(?:ä|ae)chste[nrs]?|kommende[nrs]?|diese[nrs]?)\\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)s?${Z}`,
    (m, davor) => {
      const ziel = WOCHENTAGE.indexOf(m[2].toLowerCase()) + 1;
      const zusatz = m[1]?.toLowerCase() ?? '';
      return merke(naechsterWochentag(heute, ziel, zusatz === '' || zusatz.startsWith('dies')), davor, m);
    },
  );
  satz.finde(`${A}in\\s+(${ANZAHL})\\s+(tag(?:en)?|woche(?:n)?|monat(?:en)?)${Z}`, (m, davor) => {
    const n = zahlAus(m[1]);
    if (!Number.isFinite(n)) return false;
    const einheit = m[2].toLowerCase();
    const d = einheit.startsWith('tag') ? plusTage(heute, n) : einheit.startsWith('woche') ? plusTage(heute, 7 * n) : zuDatum(addDays(ausDatum(heute), 30 * n));
    return merke(d, davor, m);
  });
  satz.finde(`${A}(?:am\\s+|bis\\s+zum\\s+|zum\\s+)?(?:(?:dieses|n(?:ä|ae)chste[ns]?|kommende[ns]?)\\s+)?wochenende${Z}`, (m, davor) =>
    merke(zuDatum(wochentag(heute) === 6 ? ausDatum(heute) : nextSaturday(ausDatum(heute))), /bis/i.test(m[0]) ? 'bis ' : davor, m),
  );
  satz.finde(`${A}(?:(?:zum|bis\\s+zum|am)\\s+)?(?:monatsende|ende\\s+des\\s+monats)${Z}`, (m, davor) =>
    merke(zuDatum(endOfMonth(ausDatum(heute))), /bis/i.test(m[0]) ? 'bis ' : davor, m),
  );
  satz.finde(`${A}(?:in\\s+der\\s+)?n(?:ä|ae)chste[nr]?\\s+woche${Z}`, () => {
    if (daten.length) return false;
    e.naechsteWoche = true;
    return true;
  });

  // Uhrzeiten.
  let nurStunde = false;
  let mitUhr = false;
  const setzeStart = (h: number, min: number, ohneMinuten: boolean, uhr: boolean, davor = '') => {
    if (!(h >= 0 && h <= 24 && min >= 0 && min < 60)) return false;
    if (e.start) return false;
    e.start = { stunde: h % 24, minute: min };
    nurStunde = ohneMinuten;
    mitUhr = uhr;
    if (/auf\s+$/.test(davor)) e.auf = true;
    return true;
  };
  // Von jetzt an: „in 2 Stunden“, „in einer halben Stunde“, „in 10 Minuten“.
  if (jetzt !== undefined) {
    satz.finde(
      `${A}in\\s+(?:(einer\\s+(?:halben\\s+stunde|viertelstunde|dreiviertelstunde))|(${ANZAHL}|\\d+(?:[,.]\\d+)?)\\s*(stunden?|std\\.?|h|minuten|min\\.?))(?![\\p{L}])`,
      (m) => {
        let minuten: number;
        if (m[1]) {
          const w = m[1].toLowerCase();
          minuten = w.includes('halben') ? 30 : w.includes('dreiviertel') ? 45 : 15;
        } else {
          const n = /^\d/.test(m[2]) ? Number(m[2].replace(',', '.')) : zahlAus(m[2]);
          if (!Number.isFinite(n) || n <= 0) return false;
          minuten = m[3].toLowerCase().startsWith('m') ? n : n * 60;
        }
        const ziel = Math.round(jetzt + minuten);
        daten.push({ datum: plusTage(heute, Math.floor(ziel / 1440)), davor: '' });
        return setzeStart(Math.floor((ziel % 1440) / 60), ziel % 60, false, true);
      },
      true,
    );
  }
  const T = '(\\d{1,2})(?:[:.](\\d{2}))?';
  // „15h“, „um 9h“: eine Uhrzeit. „2h“ ohne „um“ ist eher eine Dauer (siehe unten).
  satz.finde(`${A}(um\\s+|ab\\s+|gegen\\s+)?${T}\\s*h${Z}`, (m, davor) => {
    if (/(f(?:ü|ue)r|dauert)\s+$/.test(davor)) return false;
    if (!m[1] && +m[2] < 5) return false;
    return setzeStart(+m[2], m[3] ? +m[3] : 0, !m[3], true, davor);
  }, true);
  // Spanne: „von 14 bis 15 Uhr“, „14–15:30“.
  satz.finde(`${A}(von\\s+|zwischen\\s+)?${T}\\s*(uhr\\s*)?(?:-|–|bis|und)\\s*${T}\\s*(uhr)?${Z}`, (m) => {
    const hatUhr = Boolean(m[4] || m[7]);
    const hatDoppelpunkt = Boolean(m[3] || m[6]);
    if (!m[1] && !hatUhr && !hatDoppelpunkt) return false;
    if (m[0].toLowerCase().includes('und') && !m[1]) return false;
    const h1 = +m[2];
    const h2 = +m[5];
    const min1 = m[3] ? +m[3] : 0;
    const min2 = m[6] ? +m[6] : 0;
    if (h1 > 24 || h2 > 24 || min1 > 59 || min2 > 59) return false;
    if (!setzeStart(h1, min1, !m[3], hatUhr)) return false;
    e.ende = { stunde: h2 % 24, minute: min2 };
    return true;
  });
  satz.finde(`${A}(?:um|ab|gegen|so\\s+um)?\\s*${T}\\s*uhr${Z}`, (m, davor) => setzeStart(+m[1], m[2] ? +m[2] : 0, !m[2], true, davor), true);
  satz.finde(`${A}(?:um|ab|gegen)\\s+${T}${Z}(?!\\s*(?:min|std|stunde|tag|woche))`, (m, davor) => setzeStart(+m[1], m[2] ? +m[2] : 0, !m[2], false, davor), true);
  satz.finde(`${A}(\\d{1,2}):(\\d{2})${Z}`, (m, davor) => setzeStart(+m[1], +m[2], false, false, davor), true);
  satz.finde(`${A}(?:um\\s+)?(${STUNDE_WORT})\\s+uhr${Z}`, (m) => setzeStart(zahlAus(m[1]), 0, true, true), true);
  satz.finde(`${A}um\\s+(${STUNDE_WORT})${Z}`, (m) => setzeStart(zahlAus(m[1]), 0, true, false), true);
  satz.finde(`${A}(?:um\\s+)?halb\\s+(\\d{1,2}|${STUNDE_WORT})${Z}`, (m) => {
    const h = zahlAus(m[1]);
    return setzeStart(h === 0 ? 23 : h - 1, 30, true, false);
  }, true);
  satz.finde(`${A}(?:um\\s+)?viertel\\s+(nach|vor)\\s+(\\d{1,2}|${STUNDE_WORT})${Z}`, (m) => {
    const h = zahlAus(m[2]);
    return m[1].toLowerCase() === 'nach' ? setzeStart(h, 15, true, false) : setzeStart(h === 0 ? 23 : h - 1, 45, true, false);
  }, true);
  // Ende: „bis 16 Uhr“.
  satz.finde(`${A}bis\\s+${T}(?:\\s*uhr)?${Z}`, (m) => {
    if (e.ende || +m[1] > 24) return false;
    e.ende = { stunde: +m[1] % 24, minute: m[2] ? +m[2] : 0 };
    return true;
  }, true);
  // Dauer: „für 2 Stunden“, „eine halbe Stunde“, „90 Minuten“.
  satz.finde(`${A}(?:f(?:ü|ue)r\\s+|dauert\\s+)?(?:eine\\s+)?halbe\\s+stunde${Z}`, () => {
    e.dauer = 30;
    return true;
  }, true);
  satz.finde(`${A}(?:f(?:ü|ue)r\\s+|dauert\\s+)?(?:eine\\s+)?dreiviertel\\s+stunde${Z}`, () => {
    e.dauer ??= 45;
    return true;
  }, true);
  satz.finde(`${A}(?:f(?:ü|ue)r\\s+|dauert\\s+)?(anderthalb|eineinhalb)\\s+stunden${Z}`, () => {
    e.dauer ??= 90;
    return true;
  }, true);
  satz.finde(`${A}(?:f(?:ü|ue)r\\s+|dauert\\s+)?(\\d+(?:[,.]\\d+)?|${ANZAHL})\\s*(stunden?|std\\.?|h|minuten|min\\.?)(?![\\p{L}])`, (m) => {
    if (e.dauer) return false;
    const n = /^\d/.test(m[1]) ? Number(m[1].replace(',', '.')) : zahlAus(m[1]);
    if (!Number.isFinite(n) || n <= 0) return false;
    e.dauer = Math.round(m[2].toLowerCase().startsWith('m') ? n : n * 60);
    return true;
  }, true);

  // Tageszeit.
  satz.finde(`${A}(morgens|früh|frueh|vormittags?|mittags?|nachmittags?|abends?|nachts?|in\\s+der\\s+nacht)${Z}`, (m) => {
    const w = m[1].toLowerCase();
    e.tageszeit = w.startsWith('nachm')
      ? 'nachmittags'
      : w.startsWith('mitt')
        ? 'mittags'
        : w.startsWith('abend')
          ? 'abends'
          : w.startsWith('nacht') || w.includes('nacht')
            ? 'nachts'
            : 'morgens';
    return true;
  });
  if (e.start) {
    const h = e.start.stunde;
    const tz = e.tageszeit;
    if ((tz === 'nachmittags' || tz === 'abends') && h < 12) e.start.stunde = h + 12;
    else if (tz === 'nachts' && h >= 6 && h < 12) e.start.stunde = h + 12;
    else if (tz === 'mittags' && h >= 1 && h <= 4) e.start.stunde = h + 12;
    else if (!tz && nurStunde && h >= 1 && (h <= 6 || (h <= 8 && !mitUhr))) e.mehrdeutig = true;
    if (e.ende && e.ende.stunde < e.start.stunde && e.ende.stunde < 12 && e.start.stunde >= 12) e.ende.stunde += 12;
  }

  // Priorität und Frist.
  satz.finde(`${A}(unwichtig|nicht\\s+(?:so\\s+)?wichtig|niedrige[rn]?\\s+priorit(?:ä|ae)t|priorit(?:ä|ae)t\\s+niedrig)${Z}`, () => {
    e.prioritaet = 3;
    return true;
  });
  satz.finde(`${A}(sehr\\s+wichtig|wichtig|dringend|eilig|hohe[rn]?\\s+priorit(?:ä|ae)t|priorit(?:ä|ae)t\\s+hoch)${Z}`, () => {
    e.prioritaet ??= 1;
    return true;
  });
  satz.finde(`${A}(ohne\\s+(?:frist|datum|termin)|keine\\s+frist|kein\\s+datum|egal\\s+wann|irgendwann)${Z}`, () => {
    e.ohneFrist = true;
    return true;
  });

  // Welches Datum ist neu, welches nur zum Finden? „Verschieb den Termin am Freitag auf 16 Uhr“: Freitag sucht, 16 Uhr ist neu.
  const istNeu = (davor: string) => /(auf|nach|zum|zu|auf den)\s+$/.test(davor);
  const istAlt = (davor: string) => /(vom|von|am)\s+$/.test(davor);
  if (daten.length) {
    if (e.absicht === 'loeschen') {
      e.alterDatum = daten[0].datum;
    } else if (e.absicht === 'aendern') {
      const neuIdx = daten.findIndex((d) => istNeu(d.davor));
      const sonstEtwas = Boolean(e.start || e.ende || e.dauer || e.neuerTitel || e.prioritaet);
      if (daten.length > 1) {
        e.datum = (neuIdx >= 0 ? daten[neuIdx] : daten[daten.length - 1]).datum;
        e.alterDatum = daten.find((d) => d.datum !== e.datum)?.datum;
      } else if (neuIdx !== 0 && istAlt(daten[0].davor) && sonstEtwas) {
        e.alterDatum = daten[0].datum;
      } else {
        e.datum = daten[0].datum;
      }
    } else {
      e.datum = daten[0].datum;
      e.bisDatum = /bis\s+(zum\s+)?$/.test(daten[0].davor);
      if (daten.some((d) => /auf\s+(den\s+)?$/.test(d.davor))) e.auf = true;
    }
  }

  const rest = aufraeumen(satz.rest());
  if (e.absicht === 'aendern' || e.absicht === 'loeschen') {
    const suche = aufraeumen(e.suche ? `${e.suche}` : rest, true);
    if (e.neuerTitel) e.neuerTitel = titelForm(aufraeumen(e.neuerTitel));
    if (suche && !BEZUG.test(suche)) e.suche = suche;
    else {
      e.suche = undefined;
      e.bezug = true;
    }
    if (!e.suche && !e.bezug) e.bezug = true;
  } else if (!e.titel && rest) {
    e.titel = titelForm(rest);
  } else if (e.titel) {
    e.titel = titelForm(e.titel);
  }

  // Doch nur eine Änderung: „Zahnarzt doch um 16 Uhr“.
  if (e.absicht === 'anlegen' && !e.frage && /(?<![\p{L}])doch(?![\p{L}])/iu.test(text) && (e.start || e.datum) && !e.artGenannt) {
    e.absicht = 'aendern';
    const suche = aufraeumen((e.titel ?? '').replace(/(?<![\p{L}])doch(?![\p{L}])/giu, ' '), true);
    e.titel = undefined;
    if (suche && !BEZUG.test(suche)) e.suche = suche;
    else e.bezug = true;
  }

  if (e.absicht === 'anlegen' && !e.art && !e.datum && !e.start && !e.naechsteWoche && !e.titel) e.absicht = 'unklar';
  return e;
}

const PRAEPOSITIONEN = ['bis zum', 'bis', 'auf den', 'am', 'zum', 'vom', 'ab', 'für', 'fuer', 'den'];

const BEZUG = /^(das|es|ihn|den|die|dies|diese[nsm]?|den termin|das to-?do|das ziel|ihn bitte|das bitte|es bitte)$/iu;

// Füllwörter am Anfang und Ende, die nie zum Titel gehören.
const VORNE = new Set(
  (
    'planny hey hallo bitte mal kannst könntest kannste würdest du ich wir mir mich uns möchte will muss müssen hab habe haben hätte gern gerne brauche ' +
    'erstelle erstell erstellen leg lege trag trage füg füge fueg fuege notier notiere plane merk merke setz setze schreib schreibe mach mache neu neuen neue neues neuer ' +
    'einen eine einem ein am um an ans für fuer den die das der dem daran dran dass zu zum zur beim auf bis ab vom von im in und noch :'
  ).split(' '),
);
const HINTEN = new Set(
  'ein eintragen einzutragen hinzu hinzufügen hinzufuegen anlegen erstellen notieren an ab auf bis um am uhr bitte und zu . , ! ? : -'.split(' '),
);
const AENDERN_FUELL = new Set(
  'verschieben verlegen ändern aendern machen termin eintrag to-do todo ziel uhrzeit zeit datum tag titel namen name priorität prioritaet nach auf vom von am um mit ' +
    'lieber besser stattdessen jetzt eher doch ganze alle bitte mal'.split(' '),
);

function aufraeumen(s: string, aendern = false): string {
  let t = s
    .replace(/[„"“”»«]/g, ' ')
    .replace(/(?<![\p{L}])(in\s+(?:den|meinen)\s+kalender|im\s+kalender|in\s+den\s+planer|auf\s+(?:die|meine)\s+liste)(?![\p{L}])/giu, ' ')
    .replace(/\s+([,.!?:;])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  const woerter = t.split(' ').filter(Boolean);
  const weg = (w: string) => w.toLowerCase().replace(/[,.!?:;]+$/, '');
  let geaendert = true;
  while (geaendert && woerter.length) {
    geaendert = false;
    const erstes = weg(woerter[0]);
    if (VORNE.has(erstes) || (aendern && AENDERN_FUELL.has(erstes)) || /^[,.!?:;-]+$/.test(woerter[0])) {
      woerter.shift();
      geaendert = true;
      continue;
    }
    const letztes = weg(woerter[woerter.length - 1]);
    if (HINTEN.has(letztes) || (aendern && AENDERN_FUELL.has(letztes)) || /^[,.!?:;-]+$/.test(woerter[woerter.length - 1]) || letztes === '') {
      woerter.pop();
      geaendert = true;
    }
  }
  t = woerter.join(' ').replace(/^[,.!?:;\s-]+|[,.!?:;\s-]+$/g, '');
  if (aendern) {
    t = t
      .split(' ')
      .filter((w) => !/^\d+([:.]\d+)?$/.test(w))
      .join(' ');
  }
  return t.trim();
}

/** Erster Buchstabe groß, Rest wie getippt. */
function titelForm(s: string): string {
  const t = s.trim().replace(/\s+/g, ' ').slice(0, 120);
  return t ? t[0].toLocaleUpperCase('de') + t.slice(1) : t;
}

export const zeitText = (z: Zeit): string => `${String(z.stunde).padStart(2, '0')}:${String(z.minute).padStart(2, '0')}`;
