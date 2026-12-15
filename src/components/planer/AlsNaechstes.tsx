import { ArrowRight } from 'lucide-react';
import { useJetztMinuten } from '../../hooks/zeit';
import { abstandText, dauerText, naechsterEintrag } from '../../lib/tag';
import { useDialoge } from '../../store/dialoge';
import type { Eintrag } from '../../store/typen';

/** Leiste mit dem Eintrag, der gerade läuft oder als Nächstes kommt. Ein Klick öffnet ihn. */
export function AlsNaechstes({ eintraege }: { eintraege: Eintrag[] }) {
  const jetzt = useJetztMinuten();
  const oeffneEintrag = useDialoge((s) => s.oeffneEintrag);
  const naechster = naechsterEintrag(eintraege, jetzt);

  if (!naechster) {
    return (
      <div className="fokus fokus--leer">
        <span className="fokus__label">Als Nächstes</span>
        <span className="fokus__text">Für heute steht nichts mehr an.</span>
      </div>
    );
  }

  const { eintrag, laeuft, inMinuten, dauer } = naechster;
  return (
    <button type="button" className="fokus" onClick={() => oeffneEintrag({ modus: 'bearbeiten', id: eintrag.id })}>
      <span className="fokus__inhalt">
        <span className="fokus__label">Als Nächstes · {laeuft ? 'läuft gerade' : abstandText(inMinuten)}</span>
        <span className="fokus__text">
          {eintrag.start} · {eintrag.titel}
          {dauer ? `, ${dauerText(dauer)}` : ''}
        </span>
      </span>
      <span className="fokus__pfeil" aria-hidden="true">
        <ArrowRight size={18} />
      </span>
    </button>
  );
}
