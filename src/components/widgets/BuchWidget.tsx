import { useT } from '../../i18n';
import { BookOpen, Minus, Pencil, Plus } from 'lucide-react';
import { buchStand } from '../../lib/buch';
import { formatKurz } from '../../lib/datum';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import type { Datum } from '../../store/typen';
import { WidgetKopf } from './WidgetKopf';

export function BuchWidget({ heute }: { heute: Datum }) {
  const tb = useT().buch;
  const buch = usePlaner((s) => s.buch);
  const anpassen = usePlaner((s) => s.buchAnpassen);
  const setOffen = useDialoge((s) => s.setOffen);
  const oeffnen = () => setOffen('buch', true);

  if (!buch) {
    return (
      <article className="widget widget--buch karte" aria-labelledby="w-buch">
        <WidgetKopf id="w-buch" titel={tb.titel} Icon={BookOpen} farbe="buch" />
        <button type="button" className="knopf knopf--gestrichelt" onClick={oeffnen}>
          <Plus size={16} aria-hidden="true" /> {tb.festlegen}
        </button>
        <p className="hinweis">{tb.hinweis}</p>
      </article>
    );
  }

  const s = buchStand(buch, heute);
  const anteil = buch.seitenGesamt > 0 ? Math.min(1, buch.aktuelleSeite / buch.seitenGesamt) : 0;
  return (
    <article className="widget widget--buch karte" aria-labelledby="w-buch">
      <WidgetKopf id="w-buch" titel={tb.titel} Icon={BookOpen} farbe="buch">
        {s.anpassung !== 0 && (
          <span className="zaehler" title={tb.angepasst}>
            {s.anpassung > 0 ? '+' : ''}
            {tb.anpassungHeute(s.anpassung)}
          </span>
        )}
      </WidgetKopf>

      <button type="button" className="textknopf buch-titel" onClick={oeffnen} aria-label={tb.bearbeiten(buch.titel)}>
        <span>{buch.titel}</span>
        <Pencil size={13} aria-hidden="true" />
      </button>

      <div className="buch-zeile">
        <button
          type="button"
          className="icon-knopf icon-knopf--rund"
          aria-label={tb.senken}
          onClick={() => anpassen(-1, heute)}
          disabled={s.seitenHeute === 0}
        >
          <Minus size={18} />
        </button>
        {s.fertig ? (
          <div className="buch__ziel">
            <strong className="buch__zahl punktzahl">{buch.seitenGesamt}</strong>
            <span>{tb.fertig}</span>
          </div>
        ) : (
          <div className="buch__ziel">
            <strong className="buch__zahl punktzahl">{s.seitenHeute}</strong>
            <span>{tb.seitenHeute(s.seitenHeute)}</span>
          </div>
        )}
        <button
          type="button"
          className="icon-knopf icon-knopf--voll"
          aria-label={tb.erhoehen}
          onClick={() => anpassen(1, heute)}
          disabled={s.fertig}
        >
          <Plus size={18} />
        </button>
      </div>

      <div
        className="leiste"
        role="progressbar"
        aria-label={tb.fortschritt}
        aria-valuemin={0}
        aria-valuemax={buch.seitenGesamt}
        aria-valuenow={buch.aktuelleSeite}
      >
        <span style={{ transform: `scaleX(${anteil})` }} />
      </div>
      <p className="buch__stand">
        {tb.seite(buch.aktuelleSeite, buch.seitenGesamt)}
        {!s.fertig && <> · {tb.bis(formatKurz(buch.zielDatum))}</>}
        {s.gelesenHeute > 0 && <> · {tb.gelesen(s.gelesenHeute)}</>}
      </p>
      {s.ueberfaellig && !s.fertig && <p className="hinweis hinweis--warnung">{tb.vorbei}</p>}
    </article>
  );
}
