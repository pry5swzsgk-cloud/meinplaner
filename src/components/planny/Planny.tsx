import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { ArrowUp, CalendarDays, Check, ChevronLeft, MessageCircle, Settings, SquarePen, Undo2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { heuteDatum } from '../../lib/datum';
import { neueId } from '../../lib/id';
import { aendern, anlegen, loeschen, type Ergebnis, type Ref } from '../../lib/planny/ausfuehren';
import { claudeClient, fehlerText, fragClaude, kontextText, MAX_RUNDEN, type ClaudeRunde } from '../../lib/planny/claude';
import { BEISPIELE, START, verarbeite, type Aktion, type Knopf, type Zustand } from '../../lib/planny/gespraech';
import type { Datum } from '../../store/typen';
import { usePlaner } from '../../store';
import { usePlannyEinstellungen } from '../../store/planny';
import { EASE_IN, EASE_OUT } from '../ui/bewegung';

interface Nachricht {
  id: string;
  von: 'ich' | 'planny' | 'hinweis';
  text: string;
  knoepfe?: Knopf[];
  /** Ausgeführte Aktion: lässt sich zurücknehmen und im Kalender zeigen. */
  aktion?: { rueckgaengig: () => void; tag?: Datum; zurueck?: boolean };
}

const BEGRUESSUNG: Nachricht = {
  id: 'hallo',
  von: 'planny',
  text: 'Hallo, ich bin Planny. Sag mir, was ich eintragen oder ändern soll. Fehlt mir etwas, frage ich nach.',
  knoepfe: BEISPIELE,
};

function fuehreAus(a: Aktion, heute: Datum): Ergebnis {
  const s = usePlaner.getState();
  if (a.typ === 'anlegen') return anlegen(s, a.anlage, heute);
  if (a.typ === 'aendern') return aendern(s, a.ref, a.aenderung, heute);
  return loeschen(s, a.ref);
}

const istSchmal = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches;

/** Planny: Chat unten rechts, der Termine, Erinnerungen, To-dos und Ziele anlegt und ändert. */
export function Planny() {
  const [offen, setOffen] = useState(false);
  const [einstellungenOffen, setEinstellungenOffen] = useState(false);
  const [nachrichten, setNachrichten] = useState<Nachricht[]>([BEGRUESSUNG]);
  const [eingabe, setEingabe] = useState('');
  const [denkt, setDenkt] = useState(false);
  const [entwurfText, setEntwurfText] = useState('');
  const { schluessel, claudeAn } = usePlannyEinstellungen();

  const zustand = useRef<Zustand>(START);
  const verlauf = useRef<ClaudeRunde['verlauf']>([]);
  const runden = useRef(0);
  const abbruch = useRef<AbortController | null>(null);
  const feld = useRef<HTMLInputElement>(null);
  const startKnopf = useRef<HTMLButtonElement>(null);
  const ende = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const zurueckKnopf = useRef<HTMLButtonElement>(null);

  const mitClaude = claudeAn && Boolean(schluessel);

  useEffect(() => {
    ende.current?.scrollIntoView({ block: 'end' });
  }, [nachrichten, entwurfText, offen, einstellungenOffen]);

  useEffect(() => {
    if (!offen) return;
    if (einstellungenOffen) zurueckKnopf.current?.focus();
    else feld.current?.focus();
  }, [offen, einstellungenOffen]);

  // Escape schließt die Einstellungen bzw. Planny, auch wenn der zuletzt geklickte Knopf schon weg ist.
  // Liegt der Fokus in einem anderen Dialog, gehört Escape diesem.
  useEffect(() => {
    if (!offen) return;
    const taste = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const aktiv = document.activeElement;
      if (aktiv && aktiv !== document.body && !panel.current?.contains(aktiv)) return;
      e.preventDefault();
      if (einstellungenOffen) setEinstellungenOffen(false);
      else schliessen();
    };
    document.addEventListener('keydown', taste);
    return () => document.removeEventListener('keydown', taste);
  });

  // Ein neuer Schlüssel oder ein ausgeschaltetes Claude beginnt ein frisches Claude-Gespräch.
  useEffect(() => {
    verlauf.current = [];
    runden.current = 0;
  }, [schluessel, claudeAn]);

  const anhaengen = (...neu: Omit<Nachricht, 'id'>[]) =>
    setNachrichten((alt) => [...alt, ...neu.map((n) => ({ ...n, id: neueId() }))]);

  const ergebnisNachricht = (r: Ergebnis): Omit<Nachricht, 'id'> =>
    r.ok ? { von: 'planny', text: r.text, aktion: { rueckgaengig: r.rueckgaengig, tag: r.tag } } : { von: 'planny', text: r.fehler };

  function merkeZuletzt(ref: Ref | null) {
    if (ref) zustand.current = { ...zustand.current, zuletzt: ref };
  }

  function ohneKi(text: string, wert?: string) {
    const jetzt = new Date();
    const heute = heuteDatum();
    const schritt = verarbeite(zustand.current, wert ?? text, {
      heute,
      jetzt: jetzt.getHours() * 60 + jetzt.getMinutes(),
      speicher: usePlaner.getState(),
    });
    zustand.current = schritt.zustand;
    const neu: Omit<Nachricht, 'id'>[] = [];
    if (schritt.aktion) {
      const r = fuehreAus(schritt.aktion, heute);
      if (r.ok) merkeZuletzt(r.ref);
      neu.push(ergebnisNachricht(r));
    }
    if (schritt.antwort) neu.push({ von: 'planny', text: schritt.antwort.text, knoepfe: schritt.antwort.knoepfe });
    anhaengen(...neu);
  }

  /** Fragt Claude. Gibt false zurück, wenn Planny ohne KI antworten soll. */
  async function fragMitClaude(text: string): Promise<boolean> {
    const ctrl = new AbortController();
    abbruch.current = ctrl;
    setDenkt(true);
    try {
      if (runden.current >= MAX_RUNDEN) {
        verlauf.current = [];
        runden.current = 0;
      }
      const heute = heuteDatum();
      const runde = await fragClaude({
        client: claudeClient(schluessel),
        verlauf: verlauf.current,
        eingabe: text,
        kontext: kontextText(usePlaner.getState(), heute, format(new Date(), 'EEEE, dd.MM.yyyy, HH:mm', { locale: de })),
        speicher: () => usePlaner.getState(),
        heute,
        onText: setEntwurfText,
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted) return true;
      verlauf.current = runde.verlauf;
      runden.current += 1;
      // Claude hat das Gespräch übernommen: ein halb ausgefüllter Entwurf von vorher gilt nicht mehr.
      zustand.current = { ...zustand.current, entwurf: null };
      const neu: Omit<Nachricht, 'id'>[] = runde.ergebnisse.map(ergebnisNachricht);
      for (const r of runde.ergebnisse) merkeZuletzt(r.ref);
      if (runde.text) neu.push({ von: 'planny', text: runde.text });
      if (runde.fehler) neu.push({ von: 'hinweis', text: `${fehlerText(runde.fehler)} Die Aktionen oben gelten trotzdem.` });
      if (!neu.length) neu.push({ von: 'planny', text: 'Erledigt.' });
      anhaengen(...neu);
      return true;
    } catch (fehler) {
      if (ctrl.signal.aborted) return true;
      anhaengen({ von: 'hinweis', text: `${fehlerText(fehler)} Ich antworte ohne KI.` });
      return false;
    } finally {
      if (abbruch.current === ctrl) abbruch.current = null;
      setDenkt(false);
      setEntwurfText('');
    }
  }

  async function senden(text: string, wert?: string) {
    const t = text.trim();
    if (!t || denkt) return;
    anhaengen({ von: 'ich', text: t });
    setEingabe('');
    // Läuft gerade eine Rückfrage von Plannys eigenem Gespräch (etwa nach einem Claude-Ausfall), geht es dort weiter.
    if (mitClaude && !zustand.current.entwurf && !wert?.startsWith('@')) {
      if (await fragMitClaude(wert ?? t)) return;
    }
    ohneKi(t, wert);
  }

  function absenden(e: FormEvent) {
    e.preventDefault();
    void senden(eingabe);
  }

  function rueckgaengig(id: string) {
    const n = nachrichten.find((x) => x.id === id);
    if (!n?.aktion || n.aktion.zurueck) return;
    n.aktion.rueckgaengig();
    setNachrichten((alt) => alt.map((x) => (x.id === id && x.aktion ? { ...x, aktion: { ...x.aktion, zurueck: true } } : x)));
  }

  function zeigen(tag: Datum) {
    usePlaner.getState().oeffne('tag', tag);
    if (istSchmal()) schliessen();
  }

  function neuesGespraech() {
    abbruch.current?.abort();
    zustand.current = START;
    verlauf.current = [];
    runden.current = 0;
    setNachrichten([{ ...BEGRUESSUNG, id: neueId() }]);
    setEingabe('');
    feld.current?.focus();
  }

  function schliessen() {
    abbruch.current?.abort();
    setOffen(false);
    setEinstellungenOffen(false);
    // Nach dem Ausblenden ist der Startknopf wieder da.
    window.setTimeout(() => startKnopf.current?.focus(), 0);
  }

  const letzte = nachrichten[nachrichten.length - 1];

  return (
    <>
      <AnimatePresence initial={false}>
        {!offen && (
          <motion.button
            ref={startKnopf}
            type="button"
            className="planny-knopf"
            aria-label="Planny öffnen"
            onClick={() => setOffen(true)}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1, transition: { duration: 0.16, ease: EASE_OUT } }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1, ease: EASE_IN } }}
          >
            <MessageCircle size={20} aria-hidden="true" />
            <span>Planny</span>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {offen && (
          <motion.section
            ref={panel}
            className="planny"
            role="dialog"
            aria-label="Planny"
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.2, ease: EASE_OUT } }}
            exit={{ opacity: 0, y: 6, scale: 0.98, transition: { duration: 0.12, ease: EASE_IN } }}
          >
            <header className="planny__kopf">
              {einstellungenOffen && (
                <button ref={zurueckKnopf} type="button" className="icon-knopf" aria-label="Zurück zum Chat" onClick={() => setEinstellungenOffen(false)}>
                  <ChevronLeft size={18} />
                </button>
              )}
              <div className="planny__name">
                <strong>{einstellungenOffen ? 'Einstellungen' : 'Planny'}</strong>
                {!einstellungenOffen && <span>{mitClaude ? 'mit Claude' : 'ohne KI, kostenlos'}</span>}
              </div>
              {!einstellungenOffen && (
                <>
                  <button type="button" className="icon-knopf" aria-label="Neues Gespräch" title="Neues Gespräch" onClick={neuesGespraech}>
                    <SquarePen size={17} />
                  </button>
                  <button type="button" className="icon-knopf" aria-label="Einstellungen" title="Einstellungen" onClick={() => setEinstellungenOffen(true)}>
                    <Settings size={17} />
                  </button>
                </>
              )}
              <button type="button" className="icon-knopf" aria-label="Planny schließen" onClick={schliessen}>
                <X size={18} />
              </button>
            </header>

            {einstellungenOffen ? (
              <PlannyEinstellungen onFertig={() => setEinstellungenOffen(false)} />
            ) : (
              <>
                <div className="planny__verlauf" role="log" aria-live="polite" aria-label="Gespräch mit Planny">
                  {nachrichten.map((n) => (
                    <div key={n.id} className={`planny__nachricht planny__nachricht--${n.von}`}>
                      {n.aktion ? (
                        <>
                          <div className="planny__erledigt">
                            {n.aktion.zurueck ? <Undo2 size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
                            <p className={n.aktion.zurueck ? 'planny__zurueck' : undefined}>{n.text}</p>
                          </div>
                          {n.aktion.zurueck ? (
                            <p className="planny__klein">Rückgängig gemacht.</p>
                          ) : (
                            <div className="planny__aktionen">
                              <button type="button" className="knopf knopf--leise knopf--klein" onClick={() => rueckgaengig(n.id)}>
                                <Undo2 size={14} aria-hidden="true" />
                                Rückgängig
                              </button>
                              {n.aktion.tag && (
                                <button type="button" className="knopf knopf--leise knopf--klein" onClick={() => zeigen(n.aktion!.tag!)}>
                                  <CalendarDays size={14} aria-hidden="true" />
                                  Zeigen
                                </button>
                              )}
                            </div>
                          )}
                        </>
                      ) : (
                        <p>{n.text}</p>
                      )}
                    </div>
                  ))}
                  {denkt && (
                    <div className="planny__nachricht planny__nachricht--planny">
                      <p className={entwurfText ? undefined : 'planny__klein'}>{entwurfText || 'Planny denkt nach …'}</p>
                    </div>
                  )}
                  {!denkt && letzte?.knoepfe && letzte.knoepfe.length > 0 && (
                    <div className="planny__knoepfe" aria-label="Antwortvorschläge">
                      {letzte.knoepfe.map((k) => (
                        <button key={k.text + (k.wert ?? '')} type="button" className="knopf knopf--zweit knopf--klein" onClick={() => void senden(k.text, k.wert)}>
                          {k.text}
                        </button>
                      ))}
                    </div>
                  )}
                  <div ref={ende} />
                </div>

                <form className="planny__eingabe" onSubmit={absenden}>
                  <input
                    ref={feld}
                    type="text"
                    value={eingabe}
                    onChange={(e) => setEingabe(e.target.value)}
                    placeholder="Was soll ich eintragen?"
                    aria-label="Nachricht an Planny"
                    autoComplete="off"
                    enterKeyHint="send"
                    maxLength={500}
                  />
                  <button type="submit" className="icon-knopf icon-knopf--voll icon-knopf--feld" aria-label="Senden" disabled={!eingabe.trim() || denkt}>
                    <ArrowUp size={18} />
                  </button>
                </form>
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}

/** Schlüssel und Schalter für den optionalen Claude-Modus. */
function PlannyEinstellungen({ onFertig }: { onFertig: () => void }) {
  const { schluessel, claudeAn, speichern } = usePlannyEinstellungen();
  const [wert, setWert] = useState(schluessel);
  const [an, setAn] = useState(claudeAn || !schluessel);

  return (
    <form
      className="planny__einstellungen"
      onSubmit={(e) => {
        e.preventDefault();
        speichern({ schluessel: wert, claudeAn: an });
        onFertig();
      }}
    >
      <p>
        Planny versteht dich auch ohne KI: kostenlos, ohne Konto und ohne Internet. Das bleibt immer so.
      </p>
      <p>
        Wenn du möchtest, kann Planny zusätzlich Claude von Anthropic nutzen. Dann versteht Planny auch frei formulierte Sätze und
        Fragen zu deinem Plan. Dafür brauchst du einen eigenen API-Schlüssel (console.anthropic.com). Die Nutzung rechnet Anthropic über
        dein Konto ab, meist etwa ein Cent pro Nachricht.
      </p>
      <p>
        Mit Claude gehen deine Nachricht und ein Auszug aus deinem Plan (Termine der nächsten 60 Tage, offene To-dos und Ziele) direkt an
        Anthropic. Der Schlüssel bleibt nur in diesem Browser und kommt nicht ins Backup. Ist Claude nicht erreichbar, antwortet Planny
        ohne KI weiter.
      </p>
      <label className="feld">
        <span className="feld__name">Claude-API-Schlüssel</span>
        <input
          type="password"
          value={wert}
          onChange={(e) => setWert(e.target.value)}
          placeholder="sk-ant-…"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <label className="planny__schalter">
        <input type="checkbox" checked={an} onChange={(e) => setAn(e.target.checked)} disabled={!wert.trim()} />
        <span>Claude verwenden</span>
      </label>
      <div className="planny__fuss">
        {schluessel && (
          <button
            type="button"
            className="knopf knopf--gefahr knopf--klein"
            onClick={() => {
              speichern({ schluessel: '', claudeAn: false });
              setWert('');
              setAn(false);
            }}
          >
            Schlüssel entfernen
          </button>
        )}
        <button type="submit" className="knopf knopf--haupt">
          Speichern
        </button>
      </div>
    </form>
  );
}
