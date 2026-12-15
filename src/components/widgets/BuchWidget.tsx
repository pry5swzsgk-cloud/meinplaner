import { BookOpen, Minus, Pencil, Plus } from 'lucide-react';
import { buchStand } from '../../lib/buch';
import { formatKurz } from '../../lib/datum';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import type { Datum } from '../../store/typen';
import { WidgetKopf } from './WidgetKopf';

export function BuchWidget({ heute }: { heute: Datum }) {
  const buch = usePlaner((s) => s.buch);
  const anpassen = usePlaner((s) => s.buchAnpassen);
  const setOffen = useDialoge((s) => s.setOffen);
  const oeffnen = () => setOffen('buch', true);

  if (!buch) {
    return (
      <article className="widget widget--buch karte" aria-labelledby="w-buch">
        <WidgetKopf id="w-buch" titel="Lesen" Icon={BookOpen} farbe="buch" />
        <button type="button" className="knopf knopf--gestrichelt" onClick={oeffnen}>
          <Plus size={16} aria-hidden="true" /> Buch festlegen
        </button>
        <p className="hinweis">Titel, Seitenzahl und Wunschtermin eintragen. Das Tagesziel rechnet meinplaner aus.</p>
      </article>
    );
  }

  const s = buchStand(buch, heute);
  const anteil = buch.seitenGesamt > 0 ? Math.min(1, buch.aktuelleSeite / buch.seitenGesamt) : 0;
  return (
    <article className="widget widget--buch karte" aria-labelledby="w-buch">
      <WidgetKopf id="w-buch" titel="Lesen" Icon={BookOpen} farbe="buch">
        {s.anpassung !== 0 && (
          <span className="zaehler" title="Heute von Hand angepasst">
            {s.anpassung > 0 ? '+' : ''}
            {s.anpassung} heute
          </span>
        )}
      </WidgetKopf>

      <button type="button" className="textknopf buch-titel" onClick={oeffnen} aria-label={`Buch „${buch.titel}“ bearbeiten`}>
        <span>{buch.titel}</span>
        <Pencil size={13} aria-hidden="true" />
      </button>

      <div className="buch-zeile">
        <button
          type="button"
          className="icon-knopf icon-knopf--rund"
          aria-label="Tagesziel um eine Seite senken"
          onClick={() => anpassen(-1, heute)}
          disabled={s.seitenHeute === 0}
        >
          <Minus size={18} />
        </button>
        {s.fertig ? (
          <div className="buch__ziel">
            <strong className="buch__zahl punktzahl">{buch.seitenGesamt}</strong>
            <span>Seiten gelesen. Fertig!</span>
          </div>
        ) : (
          <div className="buch__ziel">
            <strong className="buch__zahl punktzahl">{s.seitenHeute}</strong>
            <span>{s.seitenHeute === 1 ? 'Seite heute' : 'Seiten heute'}</span>
          </div>
        )}
        <button
          type="button"
          className="icon-knopf icon-knopf--voll"
          aria-label="Tagesziel um eine Seite erhöhen"
          onClick={() => anpassen(1, heute)}
          disabled={s.fertig}
        >
          <Plus size={18} />
        </button>
      </div>

      <div
        className="leiste"
        role="progressbar"
        aria-label="Fortschritt im Buch"
        aria-valuemin={0}
        aria-valuemax={buch.seitenGesamt}
        aria-valuenow={buch.aktuelleSeite}
      >
        <span style={{ transform: `scaleX(${anteil})` }} />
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
