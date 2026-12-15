import { Check, ClipboardPaste, Copy, FileUp } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useT } from '../i18n';
import { formatKurz, formatTagMonat, heuteDatum } from '../lib/datum';
import { kalenderLesen, uebernehmen, vorschau, type Vorschlag } from '../lib/kalender/einordnen';
import { kategorieName } from '../lib/kategorie';
import { usePlaner } from '../store';
import { useDialoge } from '../store/dialoge';
import type { EintragTyp } from '../store/typen';
import { Modal } from './ui/Modal';

/** So viele Zeilen zeigt die Vorschau zuerst; die Auswahl gilt trotzdem für alle. */
const ZUERST = 120;
const TYPEN: EintragTyp[] = ['termin', 'aufgabe', 'erinnerung'];

type Meldung = { text: string; fehler?: boolean };
type Wahl = { typ?: EintragTyp; kategorieId?: string };

/** Tage eines ganztägigen Eintrags; bei Uhrzeit nur der erste Tag, der Eintrag steht dort. */
const zeitraum = (v: Vorschlag) => {
  const { von, bis } = v.termin;
  if (bis === von || !v.ganztags) return formatKurz(von);
  return `${von.slice(0, 4) === bis.slice(0, 4) ? formatTagMonat(von) : formatKurz(von)}–${formatKurz(bis)}`;
};

/**
 * Übernimmt Termine aus dem iPhone-Kalender (über einen Kurzbefehl und die Zwischenablage) oder aus einer .ics-Datei.
 * Erst eine Vorschau mit erkanntem Typ und Kategorie, dann legt ein Klick alles an oder aktualisiert es.
 */
export function KalenderDialog() {
  const tx = useT();
  const tu = tx.uebernahme;
  const offen = useDialoge((s) => s.offen.kalender);
  const setOffen = useDialoge((s) => s.setOffen);
  const eintraege = usePlaner((s) => s.eintraege);
  const ganztags = usePlaner((s) => s.ganztags);
  const kategorien = usePlaner((s) => s.kategorien);
  const eintraegeErsetzen = usePlaner((s) => s.eintraegeErsetzen);

  const datei = useRef<HTMLInputElement>(null);
  const feld = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [dateiname, setDateiname] = useState('');
  const [abwahl, setAbwahl] = useState<Set<string>>(() => new Set());
  const [wahl, setWahl] = useState<Record<string, Wahl>>({});
  const [entfernen, setEntfernen] = useState(false);
  const [alleZeigen, setAlleZeigen] = useState(false);
  const [meldung, setMeldung] = useState<Meldung | null>(null);
  const [kopiert, setKopiert] = useState(false);

  const gelesen = useMemo(() => (text.trim() ? kalenderLesen(text, heuteDatum(), dateiname) : null), [text, dateiname]);
  const vs = useMemo(
    () => (gelesen?.termine.length ? vorschau(gelesen.termine, { eintraege, ganztags, kategorien }) : null),
    [gelesen, eintraege, ganztags, kategorien],
  );
  const zeilen = useMemo(() => (vs ? vs.vorschlaege.filter((v) => v.status !== 'vorhanden') : []), [vs]);
  const mit = (v: Vorschlag): Vorschlag => ({ ...v, ...wahl[v.schluessel] });
  const gewaehlt = zeilen.filter((v) => !abwahl.has(v.schluessel)).map(mit);
  const entfallenZahl = vs ? vs.entfallen.eintraege.length + vs.entfallen.ganztags.length : 0;
  const anzahl = gewaehlt.length + (entfernen ? entfallenZahl : 0);

  const zuruecksetzen = () => {
    setText('');
    setDateiname('');
    setAbwahl(new Set());
    setWahl({});
    setEntfernen(false);
    setAlleZeigen(false);
    setMeldung(null);
  };

  const neuerText = (s: string, name: string) => {
    zuruecksetzen();
    setText(s);
    setDateiname(name);
  };

  const ausZwischenablage = async () => {
    try {
      const s = await navigator.clipboard.readText();
      if (!s.trim()) throw new Error('leer');
      neuerText(s, '');
    } catch {
      setMeldung({ text: tu.zwischenablageFehlt, fehler: true });
      feld.current?.focus();
    }
  };

  const vorlageKopieren = async () => {
    try {
      await navigator.clipboard.writeText(tu.vorlage);
      setKopiert(true);
      setTimeout(() => setKopiert(false), 2000);
    } catch {
      // Die Vorlage steht darunter zum Markieren.
    }
  };

  const umschalten = (schluessel: string[], an: boolean) =>
    setAbwahl((alt) => {
      const neu = new Set(alt);
      for (const k of schluessel) {
        if (an) neu.delete(k);
        else neu.add(k);
      }
      return neu;
    });

  const los = () => {
    if (!vs) return;
    const s = usePlaner.getState();
    const ergebnis = uebernehmen(gewaehlt, entfernen ? vs.entfallen : { eintraege: [], ganztags: [] }, s);
    eintraegeErsetzen(ergebnis.eintraege, ergebnis.ganztags);
    setEntfernen(false);
    setMeldung({ text: tu.fertig(ergebnis) });
  };

  // Kalender mit Anzahl, zum Ein- und Ausschalten ganzer Kalender
  const kalenderListe = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const v of zeilen) {
      const name = v.termin.kalender ?? '';
      m.set(name, [...(m.get(name) ?? []), v.schluessel]);
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [zeilen]);

  // Was die Auswahl ergibt: Typen bei Einträgen mit Uhrzeit, Kategorien bei ganztägigen
  const zaehler = useMemo(() => {
    const n = new Map<string, number>();
    for (const v of gewaehlt) {
      const k = v.ganztags ? `k:${v.kategorieId}` : `t:${v.typ}`;
      n.set(k, (n.get(k) ?? 0) + 1);
    }
    return [
      ...TYPEN.map((t) => ({ name: tx.typ[t], zahl: n.get(`t:${t}`) ?? 0 })),
      ...kategorien.map((k) => ({ name: kategorieName(k), zahl: n.get(`k:${k.id}`) ?? 0 })),
    ].filter((x) => x.zahl > 0);
  }, [gewaehlt, kategorien, tx]);

  const stand = vs
    ? {
        neu: vs.vorschlaege.filter((v) => v.status === 'neu').length,
        geaendert: vs.vorschlaege.filter((v) => v.status === 'geaendert').length,
        vorhanden: vs.vorschlaege.filter((v) => v.status === 'vorhanden').length,
      }
    : null;
  const sichtbar = alleZeigen ? zeilen : zeilen.slice(0, ZUERST);
  const alleAn = zeilen.length > 0 && abwahl.size === 0;

  return (
    <Modal
      offen={offen}
      onClose={() => {
        setOffen('kalender', false);
        zuruecksetzen();
      }}
      titel={tx.navi.kalenderImport}
      breite="breit"
      fuss={
        vs && (zeilen.length > 0 || entfallenZahl > 0) ? (
          <>
            <span className="abstand" />
            <button type="button" className="knopf knopf--haupt" disabled={anzahl === 0} onClick={los}>
              {gewaehlt.length === 0 && entfernen ? tu.nurEntfernen(entfallenZahl) : tu.los(gewaehlt.length)}
            </button>
          </>
        ) : undefined
      }
    >
      <p className="hinweis">{tu.hinweis}</p>
      <div className="backup-aktionen">
        <button type="button" className="knopf knopf--haupt" onClick={() => void ausZwischenablage()}>
          <ClipboardPaste size={16} aria-hidden="true" /> {tu.einfuegen}
        </button>
        <button type="button" className="knopf knopf--zweit" onClick={() => datei.current?.click()}>
          <FileUp size={16} aria-hidden="true" /> {tu.datei}
        </button>
        <input
          ref={datei}
          type="file"
          accept=".ics,.ical,.ifb,.json,.txt,text/calendar,application/json,text/plain"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) neuerText(await f.text(), f.name);
          }}
        />
      </div>

      <label className="feld">
        <span className="feld__name">{tu.feld}</span>
        <textarea
          ref={feld}
          className="kal-text"
          rows={3}
          value={text}
          placeholder={tu.platzhalter}
          spellCheck={false}
          onChange={(e) => neuerText(e.target.value, '')}
        />
      </label>

      {meldung && (
        <p className={meldung.fehler ? 'fehler' : 'hinweis'} role={meldung.fehler ? 'alert' : 'status'}>
          {meldung.text}
        </p>
      )}
      {text.trim() && !gelesen?.termine.length && !meldung && (
        <p className="fehler" role="alert">
          {tu.nichtsErkannt}
        </p>
      )}

      {vs && stand && (
        <section className="kal-vorschau" aria-label={tx.navi.kalenderImport}>
          <p className="kal-stand">
            {tu.stand(stand)}
            {gelesen && gelesen.uebersprungen > 0 && <span className="hinweis"> {tu.uebersprungen(gelesen.uebersprungen)}</span>}
          </p>

          {zeilen.length === 0 && entfallenZahl === 0 && <p className="hinweis">{tu.nichtsNeues}</p>}

          {kalenderListe.length > 1 && (
            <div className="kal-kalender" role="group" aria-label={tu.kalender}>
              {kalenderListe.map(([name, schluessel]) => {
                const an = schluessel.every((k) => !abwahl.has(k));
                return (
                  <button key={name} type="button" aria-pressed={an} onClick={() => umschalten(schluessel, !an)}>
                    {name || tu.ohneKalender} <span className="kal-kalender__zahl">{schluessel.length}</span>
                  </button>
                );
              })}
            </div>
          )}

          {zaehler.length > 0 && (
            <p className="kal-zaehler">
              {zaehler.map((z) => (
                <span key={z.name} className="zaehler">
                  {z.name} {z.zahl}
                </span>
              ))}
            </p>
          )}

          {zeilen.length > 0 && (
            <>
              <button
                type="button"
                className="knopf-link kal-alle"
                onClick={() => umschalten(zeilen.map((v) => v.schluessel), !alleAn)}
              >
                {alleAn ? tu.keine : tu.alle}
              </button>
              <ul className="kal-liste">
                {sichtbar.map((roh) => {
                  const v = mit(roh);
                  const an = !abwahl.has(v.schluessel);
                  const farbe = kategorien.find((k) => k.id === v.kategorieId)?.farbe;
                  const zeit = v.ganztags ? tu.ganztags : v.termin.ende ? `${v.termin.start}–${v.termin.ende}` : v.termin.start;
                  return (
                    <li key={v.schluessel} className={`kal-zeile${an ? '' : ' kal-zeile--aus'}`}>
                      <input
                        type="checkbox"
                        checked={an}
                        aria-label={tu.auswaehlen(v.termin.titel)}
                        onChange={(e) => umschalten([v.schluessel], e.target.checked)}
                      />
                      <span className="kal-zeile__zeit">
                        {zeitraum(v)} <span className="kal-zeile__uhr">{zeit}</span>
                      </span>
                      <span className="kal-zeile__text">
                        <span className="kal-zeile__titel">{v.termin.titel}</span>
                        <span className="kal-zeile__neben">
                          {[v.termin.kalender, v.status === 'geaendert' ? tu.geaendert : ''].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <span className="kal-zeile__wahl">
                        {v.ganztags && <span className="kal-punkt" style={{ background: farbe }} aria-hidden="true" />}
                        {v.ganztags ? (
                          <select
                            value={v.kategorieId}
                            aria-label={tu.kategorieVon(v.termin.titel)}
                            onChange={(e) => setWahl((w) => ({ ...w, [v.schluessel]: { ...w[v.schluessel], kategorieId: e.target.value } }))}
                          >
                            {kategorien.map((k) => (
                              <option key={k.id} value={k.id}>
                                {kategorieName(k)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <select
                            value={v.typ}
                            aria-label={tu.art(v.termin.titel)}
                            onChange={(e) =>
                              setWahl((w) => ({ ...w, [v.schluessel]: { ...w[v.schluessel], typ: e.target.value as EintragTyp } }))
                            }
                          >
                            {TYPEN.map((t) => (
                              <option key={t} value={t}>
                                {tx.typ[t]}
                              </option>
                            ))}
                          </select>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {!alleZeigen && zeilen.length > ZUERST && (
                <button type="button" className="knopf knopf--zweit kal-mehr" onClick={() => setAlleZeigen(true)}>
                  {tu.mehr(zeilen.length)}
                </button>
              )}
            </>
          )}

          {entfallenZahl > 0 && (
            <div className="kal-entfallen">
              <p>{tu.entfallen(entfallenZahl)}</p>
              <label>
                <input type="checkbox" checked={entfernen} onChange={(e) => setEntfernen(e.target.checked)} />
                {tu.entfernen(entfallenZahl)}
              </label>
            </div>
          )}
        </section>
      )}

      <details className="erledigt kal-anleitung">
        <summary>{tu.anleitung}</summary>
        <ol className="kal-schritte">
          {tu.schritte.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <div className="kal-vorlage-kopf">
          <button type="button" className="knopf knopf--zweit" onClick={() => void vorlageKopieren()}>
            {kopiert ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}{' '}
            {kopiert ? tu.vorlageKopiert : tu.vorlageKopieren}
          </button>
        </div>
        <pre className="kal-vorlage">{tu.vorlage}</pre>
        <p className="sr-only" role="status">
          {kopiert ? tu.vorlageKopiert : ''}
        </p>
        <p className="hinweis">{tu.namen}</p>
      </details>
    </Modal>
  );
}
