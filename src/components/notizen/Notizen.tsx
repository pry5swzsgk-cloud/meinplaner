import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { ChevronLeft, NotebookPen, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { letzteSchriften, notizenSortiert, SCHRIFTEN, schriftVon, TEXT_SCHRIFTEN, TITEL_SCHRIFTEN, vorschau } from '../../lib/notizen';
import { usePlaner } from '../../store';
import type { Notiz, SchriftId } from '../../store/typen';

const zeitpunkt = (ms: number) => format(new Date(ms), "d. MMM, HH:mm 'Uhr'", { locale: de });
const woerter = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

/** Was rechts offen ist: nichts, eine bestehende Notiz oder ein neuer Entwurf. Die Nummer hält den Editor stabil. */
type Auswahl = { nr: number; id: string | null } | null;

/** Notizen als eigener Bereich neben den Planern: links die Liste, rechts der Editor. */
export function Notizen() {
  const notizen = usePlaner((s) => s.notizen);
  const [auswahl, setAuswahl] = useState<Auswahl>(null);
  const zaehler = useRef(0);
  const sortiert = notizenSortiert(notizen);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  // Wird die offene Notiz anderswo entfernt (z. B. durch ein Backup), schließt der Editor.
  const offeneFehlt = auswahl?.id != null && !notizen.some((n) => n.id === auswahl.id);
  useEffect(() => {
    if (offeneFehlt) setAuswahl(null);
  }, [offeneFehlt]);

  const oeffne = (id: string | null) => setAuswahl({ nr: ++zaehler.current, id });

  return (
    <section className={`notizen${auswahl ? ' notizen--offen' : ''}`} aria-label="Notizen">
      <header className="kopf">
        <div className="kopf__titel">
          <h1>Notizen</h1>
          <p className="kopf__unter">
            {notizen.length === 0 ? 'Alles, was du festhalten willst.' : `${notizen.length} ${notizen.length === 1 ? 'Notiz' : 'Notizen'}`} · wird
            automatisch gespeichert
          </p>
        </div>
        <div className="kopf__aktionen">
          <button type="button" className="knopf knopf--haupt" onClick={() => oeffne(null)}>
            <Plus size={16} aria-hidden="true" /> Neue Notiz
          </button>
        </div>
      </header>

      <div className="notizen__raster">
        <div className="notizen__liste karte">
          {sortiert.length === 0 ? (
            <p className="leer">Noch keine Notizen. Fang mit „Neue Notiz“ an.</p>
          ) : (
            <ul>
              {sortiert.map((n) => (
                <li key={n.id}>
                  <NotizKarte notiz={n} an={auswahl?.id === n.id} onOeffnen={() => oeffne(n.id)} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="notizen__editor karte">
          {auswahl ? (
            <NotizEditor
              key={auswahl.nr}
              notiz={auswahl.id ? (notizen.find((n) => n.id === auswahl.id) ?? null) : null}
              vorgabe={letzteSchriften(notizen)}
              onAngelegt={(id) => setAuswahl((a) => (a ? { ...a, id } : a))}
              onSchliessen={() => setAuswahl(null)}
            />
          ) : (
            <div className="notiz-leer">
              <span className="widget__icon widget__icon--notizen" aria-hidden="true">
                <NotebookPen size={20} strokeWidth={2.2} />
              </span>
              <p>{notizen.length ? 'Wähl links eine Notiz aus oder fang eine neue an.' : 'Hier entsteht deine erste Notiz.'}</p>
              <button type="button" className="knopf knopf--zweit" onClick={() => oeffne(null)}>
                <Plus size={16} aria-hidden="true" /> Neue Notiz
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function NotizKarte({ notiz, an, onOeffnen }: { notiz: Notiz; an: boolean; onOeffnen: () => void }) {
  const titel = schriftVon(notiz.titelSchrift, TITEL_SCHRIFTEN);
  const text = schriftVon(notiz.textSchrift, TEXT_SCHRIFTEN);
  const kurz = vorschau(notiz.text);
  return (
    <button type="button" className={`notiz-karte${an ? ' notiz-karte--an' : ''}`} aria-current={an ? 'true' : undefined} onClick={onOeffnen}>
      <span className={`notiz-karte__titel schrift-${titel.id}`}>{notiz.titel.trim() || 'Ohne Überschrift'}</span>
      {kurz && <span className={`notiz-karte__text schrift-${text.id}`}>{kurz}</span>}
      <span className="notiz-karte__zeit">{zeitpunkt(notiz.geaendert)}</span>
    </button>
  );
}

interface EditorProps {
  notiz: Notiz | null;
  vorgabe: { titelSchrift: SchriftId; textSchrift: SchriftId };
  onAngelegt: (id: string) => void;
  onSchliessen: () => void;
}

function NotizEditor({ notiz, vorgabe, onAngelegt, onSchliessen }: EditorProps) {
  const anlegen = usePlaner((s) => s.notizAnlegen);
  const aendern = usePlaner((s) => s.notizAendern);
  const loeschen = usePlaner((s) => s.notizLoeschen);
  // Der Editor arbeitet auf einer eigenen Kopie und schreibt jede Änderung sofort in den Speicher.
  const [id, setId] = useState(notiz?.id ?? null);
  const [titel, setTitel] = useState(notiz?.titel ?? '');
  const [text, setText] = useState(notiz?.text ?? '');
  const [titelSchrift, setTitelSchrift] = useState<SchriftId>(schriftVon(notiz?.titelSchrift ?? vorgabe.titelSchrift, TITEL_SCHRIFTEN).id);
  const [textSchrift, setTextSchrift] = useState<SchriftId>(schriftVon(notiz?.textSchrift ?? vorgabe.textSchrift, TEXT_SCHRIFTEN).id);
  const [frageLoeschen, setFrageLoeschen] = useState(false);
  const titelFeld = useRef<HTMLInputElement>(null);
  const textFeld = useRef<HTMLTextAreaElement>(null);

  // Neue Notiz: Es geht mit der Überschrift los. Bestehende: weiter im Text.
  useEffect(() => {
    if (notiz) textFeld.current?.focus({ preventScroll: true });
    else titelFeld.current?.focus({ preventScroll: true });
    // Nur beim Öffnen.
  }, []);

  // Wer eine Notiz ohne Überschrift und ohne Text verlässt, hinterlässt keine leere Karte.
  const stand = useRef({ id, titel, text });
  stand.current = { id, titel, text };
  useEffect(
    () => () => {
      const s = stand.current;
      if (s.id && !s.titel.trim() && !s.text.trim()) usePlaner.getState().notizLoeschen(s.id);
    },
    [],
  );

  const speichern = (patch: Partial<Pick<Notiz, 'titel' | 'text' | 'titelSchrift' | 'textSchrift'>>) => {
    const neu = { titel, text, titelSchrift, textSchrift, ...patch };
    if (id) return aendern(id, patch);
    const neueId = anlegen(neu);
    if (neueId) {
      setId(neueId);
      onAngelegt(neueId);
    }
  };

  const wartetAufTitel = !id && !titel.trim();
  const gespeichert = usePlaner((s) => (id ? s.notizen.find((n) => n.id === id)?.geaendert : undefined));
  const anzahl = woerter(text);

  return (
    <div className="notiz-editor">
      <button type="button" className="knopf knopf--leise knopf--klein notiz-editor__zurueck" onClick={onSchliessen}>
        <ChevronLeft size={16} aria-hidden="true" /> Alle Notizen
      </button>
      <div className="notiz-editor__leiste">
        <label className="notiz-schrift">
          <span>Überschrift</span>
          <select
            className={`schrift-${titelSchrift}`}
            value={titelSchrift}
            onChange={(e) => {
              const wert = e.target.value as SchriftId;
              setTitelSchrift(wert);
              speichern({ titelSchrift: wert });
            }}
          >
            {TITEL_SCHRIFTEN.map((s) => (
              <option key={s} value={s} className={`schrift-${s}`}>
                {SCHRIFTEN[s].name} · {SCHRIFTEN[s].art}
              </option>
            ))}
          </select>
        </label>
        <label className="notiz-schrift">
          <span>Text</span>
          <select
            className={`schrift-${textSchrift}`}
            value={textSchrift}
            onChange={(e) => {
              const wert = e.target.value as SchriftId;
              setTextSchrift(wert);
              speichern({ textSchrift: wert });
            }}
          >
            {TEXT_SCHRIFTEN.map((s) => (
              <option key={s} value={s} className={`schrift-${s}`}>
                {SCHRIFTEN[s].name} · {SCHRIFTEN[s].art}
              </option>
            ))}
          </select>
        </label>
        {id && !frageLoeschen && (
          <button type="button" className="icon-knopf icon-knopf--leise notiz-editor__loeschen" aria-label="Notiz löschen" title="Notiz löschen" onClick={() => setFrageLoeschen(true)}>
            <Trash2 size={16} />
          </button>
        )}
        {id && frageLoeschen && (
          <div className="notiz-editor__frage" role="group" aria-label="Notiz wirklich löschen?">
            <button type="button" className="knopf knopf--gefahr knopf--klein" autoFocus onClick={() => (loeschen(id), onSchliessen())}>
              Löschen
            </button>
            <button type="button" className="knopf knopf--leise knopf--klein" onClick={() => setFrageLoeschen(false)}>
              Abbrechen
            </button>
          </div>
        )}
      </div>

      <input
        ref={titelFeld}
        className={`notiz-editor__titel schrift-${titelSchrift}`}
        value={titel}
        onChange={(e) => {
          setTitel(e.target.value);
          speichern({ titel: e.target.value });
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && titel.trim()) {
            e.preventDefault();
            textFeld.current?.focus();
          }
        }}
        placeholder="Überschrift"
        aria-label="Überschrift"
        maxLength={140}
        autoComplete="off"
      />

      <textarea
        ref={textFeld}
        className={`notiz-editor__text schrift-${textSchrift}`}
        value={text}
        disabled={wartetAufTitel}
        onChange={(e) => {
          setText(e.target.value);
          speichern({ text: e.target.value });
        }}
        placeholder={wartetAufTitel ? 'Zuerst die Überschrift, dann geht es hier weiter.' : 'Schreib einfach los …'}
        aria-label="Text der Notiz"
      />

      <p className="notiz-editor__status">
        {gespeichert ? `Gespeichert · ${zeitpunkt(gespeichert)} · ${anzahl} ${anzahl === 1 ? 'Wort' : 'Wörter'}` : 'Wird gespeichert, sobald eine Überschrift dasteht.'}
      </p>
    </div>
  );
}
