import type { Datum, Prioritaet } from '../../store/typen';
import { plusTage, wochenStart, wochentag, zeitZuMinuten } from '../datum';
import { ART_NAME, KALENDER_ARTEN, kurzName, kurzTag, tagText, type Aenderung, type Anlage, type Ref, type RefArt, type Speicher } from './ausfuehren';
import { aehnlichkeit, eindeutig, suche, type Treffer } from './suchen';
import { verstehe, zeitText, type Art, type Erkannt, type Tageszeit, type Zeit } from './verstehen';

/**
 * Plannys Gesprächsführung ohne KI-Dienst: Sie sammelt aus einer oder mehreren Nachrichten alles, was für einen
 * Eintrag nötig ist, fragt gezielt nach dem, was fehlt, und gibt erst dann eine Aktion zurück.
 * Reine Funktion: ausgeführt wird die Aktion von der Oberfläche (siehe ausfuehren.ts).
 */

export interface Knopf {
  text: string;
  /** Wird statt `text` verarbeitet, z. B. „@wahl:2“. */
  wert?: string;
}

export interface Antwort {
  text: string;
  knoepfe?: Knopf[];
}

export type Aktion =
  | { typ: 'anlegen'; anlage: Anlage }
  | { typ: 'aendern'; ref: Ref; aenderung: Aenderung }
  | { typ: 'loeschen'; ref: Ref };

type Frage = 'art' | 'titel' | 'wann' | 'datum' | 'zeit' | 'stunde' | 'frist' | 'ziel' | 'auswahl' | 'aenderung' | 'bestaetigen';

interface Zeitangaben {
  datum?: Datum;
  start?: Zeit;
  ende?: Zeit;
  dauer?: number;
  mehrdeutig?: boolean;
  tageszeit?: Tageszeit;
  naechsteWoche?: boolean;
  prioritaet?: Prioritaet;
  ohneFrist?: boolean;
}

interface AnlageEntwurf extends Zeitangaben {
  modus: 'anlegen';
  art?: Art;
  titel?: string;
  frage: Frage;
}

interface AenderungsEntwurf extends Zeitangaben {
  modus: 'aendern' | 'loeschen';
  ref?: Ref;
  kandidaten?: Treffer[];
  /** Art aus dem Satz („den Termin …“), grenzt die Suche ein. */
  art?: Art;
  alterDatum?: Datum;
  neuerTitel?: string;
  frage: Frage;
}

type Entwurf = AnlageEntwurf | AenderungsEntwurf;

export interface Zustand {
  entwurf: Entwurf | null;
  /** Worauf sich „das“ oder „ihn“ bezieht: der zuletzt angelegte oder geänderte Eintrag. */
  zuletzt: Ref | null;
}

export const START: Zustand = { entwurf: null, zuletzt: null };

export interface Kontext {
  heute: Datum;
  /** Minuten seit Mitternacht. */
  jetzt: number;
  speicher: Pick<Speicher, 'eintraege' | 'todos' | 'ziele'>;
}

export interface Schritt {
  zustand: Zustand;
  antwort?: Antwort;
  aktion?: Aktion;
}

export const BEISPIELE: Knopf[] = [
  { text: 'Morgen um 15 Uhr Zahnarzt' },
  { text: 'Erinnere mich Freitag um 9 an die Miete' },
  { text: 'To-do: Steuer bis Sonntag' },
  { text: 'Was steht morgen an?' },
];

export const HILFE =
  'Ich trage Termine, Erinnerungen, To-dos und Ziele für dich ein und ändere sie. Schreib zum Beispiel „Morgen um 15 Uhr Zahnarzt“, ' +
  '„Erinnere mich Freitag um 9 an die Miete“, „To-do: Steuer bis Sonntag“ oder „Verschieb Zahnarzt auf 16 Uhr“. Wenn etwas fehlt, frage ich nach.';

const ART_KNOEPFE: Knopf[] = [{ text: 'Termin' }, { text: 'Erinnerung' }, { text: 'To-do' }, { text: 'Ziel' }];

const JA_ANFANG = /^(ja|jo|jap|jep|klar|genau|ok(?:ay)?|mach|gerne?|bitte|sicher|unbedingt)(?![\p{L}])/iu;
const NEIN_ANFANG = /^(nein|nee|ne|nö|noe|lieber nicht|lass)(?![\p{L}])/iu;

export function verarbeite(zustand: Zustand, eingabe: string, k: Kontext): Schritt {
  const ent = zustand.entwurf;
  const roh = eingabe.trim();
  // Knappe Antworten auf eine offene Frage ergänzen: „3“ heißt „um 3“, „18.12“ heißt „am 18.12.“.
  let text = roh.startsWith('@') ? '' : roh;
  if (ent && /^\d{1,2}(?:[:.]\d{2})?$/.test(roh) && ['zeit', 'stunde', 'wann'].includes(ent.frage) && !/^\d{1,2}\.\d{1,2}$/.test(roh)) {
    text = `um ${roh}`;
  } else if (ent && /^\d{1,2}\.\d{1,2}\.?(?:\d{2,4})?$/.test(roh) && ['datum', 'frist', 'wann'].includes(ent.frage)) {
    text = `am ${roh}`;
  }
  const e = verstehe(text, k.heute, k.jetzt);

  if (e.absicht === 'abbruch') return { zustand: { ...zustand, entwurf: null }, antwort: { text: ent ? 'Okay, verworfen.' : 'Alles klar.' } };

  if (ent) {
    const schritt = ent.modus === 'anlegen' ? antwortAnlegen(zustand, ent, e, roh, k) : antwortAendern(zustand, ent, e, roh, k);
    if (schritt) return schritt;
  }
  return neu(zustand, e, roh, k);
}

/** Fängt eine Nachricht etwas ganz Neues an, statt die offene Frage zu beantworten? */
function istNeuerBefehl(ent: Entwurf, e: Erkannt): boolean {
  if (e.frage && (e.absicht === 'anlegen' || e.absicht === 'unklar') && !e.start) return true;
  if (ent.modus === 'anlegen') {
    if (e.absicht === 'aendern' || e.absicht === 'loeschen') return Boolean(e.suche || e.neuerTitel);
    return Boolean(e.artGenannt && ent.frage !== 'art' && e.titel && (e.datum || e.start || e.art !== ent.art));
  }
  if (ent.frage === 'bestaetigen') return false;
  if (e.absicht === 'aendern' || e.absicht === 'loeschen') return Boolean(e.suche) && ent.frage !== 'ziel' && ent.frage !== 'auswahl';
  return Boolean(e.artGenannt && e.titel && e.absicht === 'anlegen' && ent.frage !== 'auswahl' && ent.frage !== 'ziel');
}

function neu(zustand: Zustand, e: Erkannt, eingabe: string, k: Kontext): Schritt {
  const z = { ...zustand, entwurf: null };
  if (e.frage && (e.absicht === 'anlegen' || e.absicht === 'unklar') && !e.start) {
    return { zustand: z, antwort: beantworte(e, eingabe, k) };
  }
  switch (e.absicht) {
    case 'gruss':
      return { zustand: z, antwort: { text: 'Hallo! Was soll ich für dich eintragen oder ändern?', knoepfe: BEISPIELE } };
    case 'dank':
      return { zustand: z, antwort: { text: 'Gern geschehen!' } };
    case 'ja':
    case 'nein':
    case 'abbruch':
      return { zustand: z, antwort: { text: 'Alles klar. Was soll ich als Nächstes eintragen?' } };
    case 'hilfe':
      return { zustand: z, antwort: { text: HILFE, knoepfe: BEISPIELE } };
    case 'unklar':
      return { zustand: z, antwort: { text: `Das habe ich nicht verstanden. ${HILFE}`, knoepfe: BEISPIELE } };
    case 'aendern':
    case 'loeschen':
      return weiterAendern(z, { modus: e.absicht, frage: 'ziel', ...zeitAus(e), art: e.art, alterDatum: e.alterDatum, neuerTitel: e.neuerTitel }, e, k);
  }

  // „Zahnarzt auf 16 Uhr“: Gibt es den Zahnarzt schon, ist eine Änderung gemeint.
  if (e.auf && !e.artGenannt && e.titel) {
    const t = eindeutig(suche(k.speicher, e.titel, { heute: k.heute }));
    if (t) return weiterAendern(z, { modus: 'aendern', frage: 'ziel', ...zeitAus(e), ref: { art: t.art, id: t.id } }, null, k);
  }

  let art = e.art;
  if (art === 'aufgabe' && !e.start && (!e.datum || e.bisDatum)) art = 'todo';
  if (!art && !e.start && !e.ende && e.bisDatum) art = 'todo';
  return weiterAnlegen(z, { modus: 'anlegen', frage: 'art', art, titel: e.titel, ...zeitAus(e) }, k);
}

function zeitAus(e: Erkannt): Zeitangaben {
  const z: Zeitangaben = {};
  if (e.datum) z.datum = e.datum;
  if (e.start) z.start = e.start;
  if (e.ende) z.ende = e.ende;
  if (e.dauer) z.dauer = e.dauer;
  if (e.mehrdeutig) z.mehrdeutig = true;
  if (e.tageszeit) z.tageszeit = e.tageszeit;
  if (e.naechsteWoche) z.naechsteWoche = true;
  if (e.prioritaet) z.prioritaet = e.prioritaet;
  if (e.ohneFrist) z.ohneFrist = true;
  return z;
}

/** Zeitangaben aus einer Antwort, zusammengeführt mit dem Entwurf. Eine neue Uhrzeit ersetzt die alte samt Mehrdeutigkeit. */
function mischeZeit(ent: Zeitangaben, e: Erkannt, frage: Frage): Zeitangaben {
  const n: Zeitangaben = {
    datum: ent.datum,
    start: ent.start,
    ende: ent.ende,
    dauer: ent.dauer,
    mehrdeutig: ent.mehrdeutig,
    tageszeit: ent.tageszeit,
    naechsteWoche: ent.naechsteWoche,
    prioritaet: ent.prioritaet,
    ohneFrist: ent.ohneFrist,
  };
  if (e.datum) {
    n.datum = e.datum;
    n.naechsteWoche = false;
  }
  if (e.naechsteWoche) n.naechsteWoche = true;
  if (e.start) {
    // Wer auf „03:00 oder 15:00?“ noch einmal „3“ sagt, meint 03:00.
    const wiederholt = frage === 'stunde' && e.mehrdeutig && n.start && e.start.stunde === n.start.stunde;
    n.start = e.start;
    n.mehrdeutig = Boolean(e.mehrdeutig) && !wiederholt;
  } else if (frage === 'stunde' && n.start && e.tageszeit) {
    if ((e.tageszeit === 'nachmittags' || e.tageszeit === 'abends' || e.tageszeit === 'nachts') && n.start.stunde < 12) {
      n.start = { ...n.start, stunde: n.start.stunde + 12 };
    }
    n.mehrdeutig = false;
  }
  if (e.ende) n.ende = e.ende;
  if (e.dauer) n.dauer = e.dauer;
  if (e.tageszeit) n.tageszeit = e.tageszeit;
  if (e.prioritaet) n.prioritaet = e.prioritaet;
  if (e.ohneFrist) n.ohneFrist = true;
  return n;
}

function antwortAnlegen(zustand: Zustand, ent: AnlageEntwurf, e: Erkannt, eingabe: string, k: Kontext): Schritt | null {
  if (istNeuerBefehl(ent, e)) return null;
  if (e.absicht === 'gruss' || e.absicht === 'hilfe' || e.absicht === 'dank') {
    const frage = stelleFrage(ent, k);
    return { zustand, antwort: { text: `${e.absicht === 'dank' ? 'Gern!' : HILFE} ${frage.text}`, knoepfe: frage.knoepfe } };
  }

  const n: AnlageEntwurf = { ...ent, ...mischeZeit(ent, e, ent.frage) };
  if (e.art && (e.artGenannt || ent.frage === 'art')) {
    n.art = e.art === 'aufgabe' && !n.start && !n.datum ? 'todo' : e.art;
  }
  if (ent.frage === 'titel') {
    if (e.titel) n.titel = e.titel;
  } else if (!n.titel && e.titel && e.absicht === 'anlegen') {
    n.titel = e.titel;
  }
  if (ent.frage === 'frist' && /^(keine?|ohne|nein|nö|egal|nie)(?![\p{L}])/iu.test(eingabe)) n.ohneFrist = true;

  const vorher = JSON.stringify(ent);
  const schritt = weiterAnlegen(zustand, n, k);
  // Nichts Brauchbares in der Antwort: freundlich dieselbe Frage noch einmal.
  if (JSON.stringify(n) === vorher && schritt.antwort && !schritt.aktion) {
    schritt.antwort = { ...schritt.antwort, text: `Das habe ich nicht verstanden. ${schritt.antwort.text}` };
  }
  return schritt;
}

function weiterAnlegen(zustand: Zustand, ent: AnlageEntwurf, k: Kontext): Schritt {
  const n = { ...ent };
  if (!n.art && (n.start || n.ende)) n.art = 'termin';
  if (!n.art) return frage(zustand, n, 'art', k);
  if (!n.titel) return frage(zustand, n, 'titel', k);

  if (KALENDER_ARTEN.includes(n.art)) {
    if (!n.datum && !n.start) return frage(zustand, n, 'wann', k);
    if (!n.datum) return frage(zustand, n, 'datum', k);
    if (!n.start) return frage(zustand, n, 'zeit', k);
    if (n.mehrdeutig) {
      const geklaert = klaereStunde(n.start, n.datum, k);
      if (!geklaert) return frage(zustand, n, 'stunde', k);
      n.start = geklaert;
      n.mehrdeutig = false;
    }
    const ende = endeAus(n.start, n.ende, n.dauer);
    const anlage: Anlage = { art: n.art, titel: n.titel, datum: n.datum, start: zeitText(n.start), ende: ende && zeitText(ende), prioritaet: n.prioritaet };
    return { zustand: { ...zustand, entwurf: null }, aktion: { typ: 'anlegen', anlage } };
  }

  if (!n.datum && !n.ohneFrist) return frage(zustand, n, 'frist', k);
  const anlage: Anlage = { art: n.art, titel: n.titel, datum: n.datum, prioritaet: n.prioritaet };
  return { zustand: { ...zustand, entwurf: null }, aktion: { typ: 'anlegen', anlage } };
}

/** „um 3“: Ist heute 03:00 schon vorbei, 15:00 aber nicht, ist 15:00 gemeint. Sonst lieber fragen. */
function klaereStunde(start: Zeit, datum: Datum | undefined, k: Kontext): Zeit | null {
  if (datum !== k.heute) return null;
  const frueh = start.stunde * 60 + start.minute;
  const spaet = frueh + 12 * 60;
  if (frueh <= k.jetzt && spaet > k.jetzt) return { stunde: start.stunde + 12, minute: start.minute };
  return null;
}

/** Ende aus „bis …“ oder einer Dauer. „Von 2 bis 4“ wird nach einem Beginn um 14:00 zu 16:00. */
function endeAus(start: Zeit, ende: Zeit | undefined, dauer: number | undefined): Zeit | undefined {
  const s = start.stunde * 60 + start.minute;
  if (ende) {
    let e = ende.stunde * 60 + ende.minute;
    if (e <= s && ende.stunde < 12 && e + 12 * 60 > s) e += 12 * 60;
    return e > s && e < 24 * 60 ? { stunde: Math.floor(e / 60), minute: e % 60 } : undefined;
  }
  if (dauer) {
    const e = Math.min(s + dauer, 23 * 60 + 59);
    return e > s ? { stunde: Math.floor(e / 60), minute: e % 60 } : undefined;
  }
  return undefined;
}

function frage(zustand: Zustand, ent: Entwurf, f: Frage, k: Kontext): Schritt {
  const n = { ...ent, frage: f } as Entwurf;
  return { zustand: { ...zustand, entwurf: n }, antwort: stelleFrage(n, k) };
}

function tagKnoepfe(ent: Zeitangaben, k: Kontext): Knopf[] {
  if (ent.naechsteWoche) {
    const montag = plusTage(wochenStart(k.heute), 7);
    return [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const d = plusTage(montag, i);
      return { text: kurzTag(d), wert: `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` };
    });
  }
  return [{ text: 'Heute' }, { text: 'Morgen' }, { text: 'Übermorgen' }];
}

function zeitKnoepfe(tz: Tageszeit | undefined): Knopf[] {
  const zeiten: Record<Tageszeit, string[]> = {
    morgens: ['07:00', '08:00', '09:00', '10:00'],
    mittags: ['12:00', '12:30', '13:00'],
    nachmittags: ['14:00', '15:00', '16:00', '17:00'],
    abends: ['18:00', '19:00', '20:00', '21:00'],
    nachts: ['21:00', '22:00', '23:00'],
  };
  return (tz ? zeiten[tz] : ['09:00', '12:00', '15:00', '18:00']).map((text) => ({ text }));
}

const zweiStunden = (start?: Zeit): Knopf[] =>
  start ? [{ text: zeitText(start) }, { text: zeitText({ stunde: (start.stunde + 12) % 24, minute: start.minute }) }] : [];

function stelleFrage(ent: Entwurf, k: Kontext): Antwort {
  if (ent.modus !== 'anlegen') return frageAendern(ent, k);
  const titel = ent.titel ? `„${ent.titel}“` : 'das';
  const art = ent.art;
  switch (ent.frage) {
    case 'art':
      return { text: `Soll ich ${titel} als Termin, Erinnerung, To-do oder Ziel anlegen?`, knoepfe: ART_KNOEPFE };
    case 'titel':
      return {
        text:
          art === 'erinnerung'
            ? 'Woran soll ich dich erinnern?'
            : art === 'todo'
              ? 'Wie heißt das To-do?'
              : art === 'ziel'
                ? 'Was ist dein Ziel?'
                : art === 'aufgabe'
                  ? 'Wie heißt die Aufgabe?'
                  : 'Wie soll der Termin heißen?',
      };
    case 'wann':
      return {
        text:
          art === 'erinnerung'
            ? `Wann soll ich dich an ${titel} erinnern? Zum Beispiel „morgen um 9 Uhr“.`
            : `Wann ist ${titel}? Zum Beispiel „morgen um 15 Uhr“.`,
        knoepfe: tagKnoepfe(ent, k),
      };
    case 'datum':
      return { text: `An welchem Tag${ent.start ? ` (um ${zeitText(ent.start)})` : ''}?`, knoepfe: tagKnoepfe(ent, k) };
    case 'zeit':
      return {
        text: `Um wie viel Uhr${ent.datum ? ` am ${tagText(ent.datum, k.heute)}` : ''}? Zum Beispiel „15 Uhr“ oder „9:30“.`,
        knoepfe: zeitKnoepfe(ent.tageszeit),
      };
    case 'stunde': {
      const [a, b] = zweiStunden(ent.start);
      return { text: `Meinst du ${a?.text} oder ${b?.text} Uhr?`, knoepfe: zweiStunden(ent.start) };
    }
    case 'frist':
      return {
        text: art === 'ziel' ? `Bis wann willst du ${titel} erreichen?` : `Bis wann soll ${titel} erledigt sein?`,
        knoepfe:
          art === 'ziel'
            ? [{ text: 'Ende des Monats' }, { text: 'In 3 Monaten' }, { text: 'Ohne Frist' }]
            : [{ text: 'Heute' }, { text: 'Morgen' }, { text: wochentag(k.heute) === 7 ? 'Nächsten Sonntag' : 'Sonntag' }, { text: 'Ohne Frist' }],
      };
    default:
      return { text: HILFE };
  }
}

// ---------- Ändern und Löschen ----------

const REF_ARTEN = (art?: Art): RefArt[] | undefined =>
  art === 'todo' ? ['todo'] : art === 'ziel' ? ['ziel'] : art ? ['eintrag'] : undefined;

function antwortAendern(zustand: Zustand, ent: AenderungsEntwurf, e: Erkannt, eingabe: string, k: Kontext): Schritt | null {
  if (istNeuerBefehl(ent, e)) return null;

  if (ent.frage === 'bestaetigen') {
    const ja = e.absicht === 'ja' || JA_ANFANG.test(eingabe) || (e.absicht === 'loeschen' && e.bezug);
    const nein = e.absicht === 'nein' || NEIN_ANFANG.test(eingabe);
    if (ja && !nein && ent.ref) return { zustand: { ...zustand, entwurf: null }, aktion: { typ: 'loeschen', ref: ent.ref } };
    if (nein) return { zustand: { ...zustand, entwurf: null }, antwort: { text: 'Okay, ich lasse es stehen.' } };
    return { zustand, antwort: { text: `Bitte antworte mit Ja oder Nein. ${frageAendern(ent, k).text}`, knoepfe: [{ text: 'Ja' }, { text: 'Nein' }] } };
  }

  let n: AenderungsEntwurf = { ...ent, ...mischeZeit(ent, e, ent.frage) };
  if (e.neuerTitel) n.neuerTitel = e.neuerTitel;

  if (ent.frage === 'auswahl' && ent.kandidaten) {
    const wahl = eingabe.match(/^@wahl:(\d+)$/);
    let ref: Ref | undefined;
    if (wahl) ref = ent.kandidaten[Number(wahl[1])];
    else {
      const besser = ent.kandidaten
        .map((t) => ({ t, p: aehnlichkeit(eingabe, kurzName(k.speicher, t)) }))
        .sort((a, b) => b.p - a.p);
      if (besser.length && besser[0].p >= 0.5 && (besser.length < 2 || besser[0].p - besser[1].p >= 0.2)) ref = besser[0].t;
    }
    if (!ref) {
      const f = frageAendern(ent, k);
      return { zustand, antwort: { text: `Welchen meinst du? ${f.text}`, knoepfe: f.knoepfe } };
    }
    n = { ...n, ref: { art: ref.art, id: ref.id }, kandidaten: undefined };
  } else if (ent.frage === 'ziel') {
    const text = e.suche ?? e.titel ?? eingabe;
    return weiterAendern(zustand, { ...n, ref: undefined }, { ...e, suche: text, bezug: false }, k);
  }
  return weiterAendern(zustand, n, null, k);
}

/** Sucht das Ziel (falls `e` gegeben ist), fragt nach, was fehlt, und gibt am Ende die Aktion zurück. */
function weiterAendern(zustand: Zustand, ent: AenderungsEntwurf, e: Erkannt | null, k: Kontext): Schritt {
  let n = { ...ent };
  if (e && !n.ref) {
    if (e.suche) {
      const treffer = suche(k.speicher, e.suche, { arten: REF_ARTEN(n.art), datum: n.alterDatum, heute: k.heute });
      const eins = eindeutig(treffer);
      if (eins) n.ref = { art: eins.art, id: eins.id };
      else if (treffer.length) return frage(zustand, { ...n, kandidaten: treffer.slice(0, 4) }, 'auswahl', k);
      else {
        return {
          zustand: { ...zustand, entwurf: { ...n, frage: 'ziel' } },
          antwort: { text: `Ich finde nichts zu „${e.suche}“. Wie heißt der Eintrag genau?` },
        };
      }
    } else if (n.alterDatum) {
      // Nur ein Tag genannt („den Termin am Freitag“): alle Einträge dieses Tages kommen in Frage.
      const tag = n.alterDatum;
      const treffer: Treffer[] = (REF_ARTEN(n.art) ?? ['eintrag']).includes('eintrag')
        ? k.speicher.eintraege
            .filter((x) => x.datum === tag)
            .sort((a, b) => a.start.localeCompare(b.start))
            .map((x) => ({ art: 'eintrag' as const, id: x.id, titel: x.titel, punkte: 1 }))
        : [];
      if (treffer.length === 1) n.ref = { art: 'eintrag', id: treffer[0].id };
      else if (treffer.length > 1) return frage(zustand, { ...n, kandidaten: treffer.slice(0, 4) }, 'auswahl', k);
      else {
        return {
          zustand: { ...zustand, entwurf: { ...n, frage: 'ziel' } },
          antwort: { text: `Am ${tagText(tag, k.heute)} finde ich keinen Eintrag. Wie heißt er?` },
        };
      }
    } else if (zustand.zuletzt && existiert(k, zustand.zuletzt)) {
      n.ref = zustand.zuletzt;
    } else {
      return frage(zustand, n, 'ziel', k);
    }
  }
  if (!n.ref) return frage(zustand, n, 'ziel', k);
  const ref = n.ref;

  if (n.modus === 'loeschen') return frage(zustand, n, 'bestaetigen', k);

  const hatAenderung = n.datum || n.start || n.ende || n.dauer || n.neuerTitel || n.prioritaet || n.ohneFrist;
  if (!hatAenderung) return frage(zustand, n, 'aenderung', k);

  const aenderung: Aenderung = {};
  if (n.neuerTitel) aenderung.titel = n.neuerTitel;
  if (n.prioritaet) aenderung.prioritaet = n.prioritaet;
  if (ref.art === 'eintrag') {
    const alt = k.speicher.eintraege.find((x) => x.id === ref.id);
    if (n.datum) aenderung.datum = n.datum;
    let start = n.start;
    if (start && n.mehrdeutig) {
      const geklaert = klaereStunde(start, n.datum ?? alt?.datum, k);
      if (!geklaert) return frage(zustand, n, 'stunde', k);
      start = geklaert;
      n = { ...n, start, mehrdeutig: false };
    }
    if (start) aenderung.start = zeitText(start);
    const altStart = alt ? zeitZuMinuten(alt.start) : 0;
    const basis = start ?? (alt ? { stunde: Math.floor(altStart / 60), minute: altStart % 60 } : undefined);
    if (basis && (n.ende || n.dauer)) {
      const ende = endeAus(basis, n.ende, n.dauer);
      if (ende) aenderung.ende = zeitText(ende);
    }
  } else if (n.datum) {
    aenderung.frist = n.datum;
  } else if (n.ohneFrist) {
    aenderung.frist = null;
  }
  return { zustand: { ...zustand, entwurf: null }, aktion: { typ: 'aendern', ref, aenderung } };
}

function existiert(k: Kontext, ref: Ref): boolean {
  const liste = ref.art === 'eintrag' ? k.speicher.eintraege : ref.art === 'todo' ? k.speicher.todos : k.speicher.ziele;
  return liste.some((x) => x.id === ref.id);
}

function frageAendern(ent: AenderungsEntwurf, k: Kontext): Antwort {
  const name = ent.ref ? kurzName(k.speicher, ent.ref) : '';
  switch (ent.frage) {
    case 'ziel':
      return { text: ent.modus === 'loeschen' ? 'Was soll ich löschen?' : 'Welchen Eintrag soll ich ändern?' };
    case 'auswahl':
      return {
        text: 'Ich habe mehrere gefunden. Welchen meinst du?',
        knoepfe: (ent.kandidaten ?? []).map((t, i) => ({ text: kurzName(k.speicher, t), wert: `@wahl:${i}` })),
      };
    case 'aenderung':
      return { text: `Was soll ich an „${name}“ ändern? Zum Beispiel „auf 16 Uhr“, „auf Freitag“ oder „in … umbenennen“.` };
    case 'stunde': {
      const [a, b] = zweiStunden(ent.start);
      return { text: `Meinst du ${a?.text} oder ${b?.text} Uhr?`, knoepfe: zweiStunden(ent.start) };
    }
    case 'bestaetigen':
      return { text: `Soll ich „${name}“ wirklich löschen?`, knoepfe: [{ text: 'Ja' }, { text: 'Nein' }] };
    default:
      return { text: HILFE };
  }
}

// ---------- Fragen zum Plan ----------

const FRAGE_FUELL = new Set(
  (
    'was wann wo wie welche welcher welches welchen sieht aus steht stehen ist sind hab habe hast ich mir mich mein meine meinen meinem ' +
    'der die das den dem des an auf im in vor noch so alles etwas eigentlich denn da es gibt geht für fuer bei beim zu zum zur mit ' +
    'plan programm termine termin kalender eintrag einträge eintraege heute morgen übermorgen woche diese dieser nächste nächsten frei zeit los an'
  ).split(' '),
);

function thema(titel: string | undefined): string {
  return (titel ?? '')
    .toLowerCase()
    .replace(/[?!.,:;„“"]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !FRAGE_FUELL.has(w))
    .join(' ');
}

const spanne = (start: string, ende?: string) => (ende ? `${start}–${ende}` : start);

function tagesListe(k: Kontext, tag: Datum): string[] {
  const zeilen = k.speicher.eintraege
    .filter((x) => x.datum === tag)
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((x) => `${spanne(x.start, x.ende)} ${x.titel}${x.erledigt ? ' (erledigt)' : ''}`);
  const faellig = k.speicher.todos.filter((t) => t.frist === tag && !t.erledigt).map((t) => `To-do: ${t.titel}`);
  return [...zeilen, ...faellig];
}

/** Beantwortet Fragen wie „Was steht morgen an?“, „Wann ist der Zahnarzt?“ oder „Welche To-dos habe ich?“ aus dem Planer. */
function beantworte(e: Erkannt, eingabe: string, k: Kontext): Antwort {
  const s = k.speicher;
  const th = thema(e.titel);

  if (!th && e.art === 'todo') {
    const offen = s.todos.filter((t) => !t.erledigt).sort((a, b) => (a.frist ?? '9999').localeCompare(b.frist ?? '9999'));
    if (!offen.length) return { text: 'Du hast keine offenen To-dos.' };
    return { text: `Offene To-dos:\n${offen.slice(0, 10).map((t) => `${t.titel}${t.frist ? ` (bis ${kurzTag(t.frist)})` : ''}`).join('\n')}` };
  }
  if (!th && e.art === 'ziel') {
    const offen = s.ziele.filter((z) => !z.erreicht);
    if (!offen.length) return { text: 'Du hast gerade keine offenen Ziele.' };
    return { text: `Deine Ziele:\n${offen.slice(0, 10).map((z) => `${z.titel}${z.frist ? ` (bis ${kurzTag(z.frist)})` : ''}`).join('\n')}` };
  }

  if (th && !e.datum && !e.naechsteWoche) {
    const treffer = suche(s, th, { arten: REF_ARTEN(e.art), heute: k.heute });
    const t = treffer[0];
    if (!t) return { text: `Zu „${th}“ finde ich nichts in deinem Planer.` };
    if (t.art === 'eintrag') {
      const x = s.eintraege.find((y) => y.id === t.id);
      if (x) return { text: `„${x.titel}“ ist am ${tagText(x.datum, k.heute)} um ${spanne(x.start, x.ende)}.` };
    } else if (t.art === 'todo') {
      const x = s.todos.find((y) => y.id === t.id);
      if (x) {
        const frist = x.frist ? `ist bis ${tagText(x.frist, k.heute)} fällig` : 'hat keine Frist';
        return { text: `To-do „${x.titel}“ ${frist}${x.erledigt ? ' und ist schon erledigt' : ''}.` };
      }
    } else {
      const x = s.ziele.find((y) => y.id === t.id);
      if (x) return { text: `Ziel „${x.titel}“ ${x.frist ? `bis ${tagText(x.frist, k.heute)}` : 'ohne Frist'}${x.erreicht ? ', schon erreicht' : ''}.` };
    }
  }

  const woche = /(diese|n(?:ä|ae)chste|kommende)\s+woche/iu.exec(eingabe);
  if (woche || e.naechsteWoche) {
    const naechste = e.naechsteWoche || !/diese/i.test(woche?.[1] ?? '');
    const montag = plusTage(wochenStart(k.heute), naechste ? 7 : 0);
    const tage = [0, 1, 2, 3, 4, 5, 6].map((i) => plusTage(montag, i)).filter((d) => d >= k.heute);
    const zeilen = tage.flatMap((d) => {
      const liste = tagesListe(k, d);
      return liste.length ? [`${kurzTag(d)}: ${liste.join(', ')}`] : [];
    });
    const name = naechste ? 'Nächste Woche' : 'Diese Woche';
    return { text: zeilen.length ? `${name}:\n${zeilen.join('\n')}` : `${name} ist noch nichts eingetragen.` };
  }

  const tag = e.datum ?? k.heute;
  const liste = tagesListe(k, tag);
  const wann = tag === k.heute ? 'Heute' : tag === plusTage(k.heute, 1) ? 'Morgen' : `Am ${tagText(tag, k.heute)}`;
  if (!liste.length) return { text: `${wann} ist noch nichts eingetragen.` };
  return { text: `${wann}:\n${liste.join('\n')}` };
}

export const artName = (a: Art) => ART_NAME[a];
