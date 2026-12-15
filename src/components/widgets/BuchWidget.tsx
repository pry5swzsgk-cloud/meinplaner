import { BookOpen, Minus, Plus } from 'lucide-react';
import { buchStand } from '../../lib/buch';
import { formatKurz } from '../../lib/datum';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import type { Datum } from '../../store/typen';

export function BuchWidget({ heute }: { heute: Datum }) {
  const buch = usePlaner((s) => s.buch);
  const anpassen = usePlaner((s) => s.buchAnpassen);
  const setOffen = useDialoge((s) => s.setOffen);
  const oeffnen = () => setOffen('buch', true);

  if (!buch) {
    return (
      <article className="widget widget--buch karte" aria-labelledby="w-buch">
        <header className="widget__kopf">
          <h2 id="w-buch">Lesen</h2>
        </header>
        <div className="buch-zeile">
          <button type="button" className="buch buch--leer" onClick={oeffnen}>
            <BookOpen size={22} aria-hidden="true" />
            <span>Buch festlegen</span>
          </button>
        </div>
        <p className="hinweis">Titel, Seitenzahl und Wunschtermin eintragen. Das Tagesziel rechnet meinplaner aus.</p>
      </article>
    );
  }

  const s = buchStand(buch, heute);
  return (
    <article className="widget widget--buch karte" aria-labelledby="w-buch">
      <header className="widget__kopf">
        <h2 id="w-buch">Lesen</h2>
        {s.anpassung !== 0 && (
          <span className="zaehler" title="Heute von Hand angepasst">
            {s.anpassung > 0 ? '+' : ''}
            {s.anpassung} heute
          </span>
        )}
      </header>
      <div className="buch-zeile">
        <button
          type="button"
          className="icon-knopf icon-knopf--rund"
          aria-label="Tagesziel um eine Seite senken"
          onClick={() => anpassen(-1, heute)}
          disabled={s.seitenHeute === 0}
        >
          <Minus size={16} />
        </button>
        <button type="button" className="buch" onClick={oeffnen} aria-label={`Buch „${buch.titel}“ bearbeiten`}>
          <span className="buch__ruecken" aria-hidden="true" />
          <span className="buch__titel">{buch.titel}</span>
          {s.fertig ? (
            <span className="buch__ziel">
              <strong>Fertig</strong>
              <span>gelesen</span>
            </span>
          ) : (
            <span className="buch__ziel">
              <strong>{s.seitenHeute}</strong>
              <span>{s.seitenHeute === 1 ? 'Seite heute' : 'Seiten heute'}</span>
            </span>
          )}
        </button>
        <button type="button" className="icon-knopf icon-knopf--rund" aria-label="Tagesziel um eine Seite erhöhen" onClick={() => anpassen(1, heute)} disabled={s.fertig}>
          <Plus size={16} />
        </button>
      </div>
      <p className="buch__stand">
        Seite {buch.aktuelleSeite} von {buch.seitenGesamt}
        {!s.fertig && <> · bis {formatKurz(buch.zielDatum)}</>}
        {s.gelesenHeute > 0 && <> · heute {s.gelesenHeute} gelesen</>}
      </p>
      {s.ueberfaellig && !s.fertig && <p className="hinweis hinweis--warnung">Der Wunschtermin ist vorbei. Leg im Buch einen neuen fest.</p>}
    </article>
  );
}
