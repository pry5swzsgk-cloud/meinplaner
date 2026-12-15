import { useT } from '../../i18n';
import { kategorieName } from '../../lib/kategorie';
import { Plus, Trash2 } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { neueId } from '../../lib/id';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import { Modal } from '../ui/Modal';

export const FARBPALETTE = ['#e3894b', '#7b6cc4', '#d4669a', '#5f8798', '#4f9a6a', '#c9a227', '#c4584a', '#3f7fbf', '#8a6f5a', '#6b7280'];

/** Kategorien für ganztägige Einträge. Änderungen gelten sofort. */
export function KategorienDialog() {
  const tx = useT();
  const tk = tx.kategorien;
  const offen = useDialoge((s) => s.offen.kategorien);
  const setOffen = useDialoge((s) => s.setOffen);
  const kategorien = usePlaner((s) => s.kategorien);
  const ganztags = usePlaner((s) => s.ganztags);
  const speichern = usePlaner((s) => s.kategorieSpeichern);
  const loeschen = usePlaner((s) => s.kategorieLoeschen);
  const [hinweis, setHinweis] = useState('');
  const [farbeOffen, setFarbeOffen] = useState<string | null>(null);

  const neu = () => {
    const benutzt = new Set(kategorien.map((k) => k.farbe));
    const farbe = FARBPALETTE.find((f) => !benutzt.has(f)) ?? FARBPALETTE[kategorien.length % FARBPALETTE.length];
    speichern({ id: neueId(), name: tk.neu, farbe });
  };

  return (
    <Modal offen={offen} onClose={() => setOffen('kategorien', false)} titel={tx.navi.kategorien} breite="schmal">
      <p className="hinweis">{tk.hinweis}</p>
      <ul className="kategorien-liste">
        {kategorien.map((k) => {
          const anzahl = ganztags.filter((g) => g.kategorieId === k.id).length;
          const name = kategorieName(k);
          return (
            <li key={k.id} className="kategorie-zeile" style={{ '--kat': k.farbe } as CSSProperties}>
              <button
                type="button"
                className="farbfeld"
                aria-expanded={farbeOffen === k.id}
                aria-label={tk.farbeAendern(name)}
                onClick={() => setFarbeOffen(farbeOffen === k.id ? null : k.id)}
              />
              <input
                className="kategorie-zeile__name"
                value={name}
                aria-label={tk.name}
                maxLength={40}
                onChange={(e) => speichern({ ...k, name: e.target.value })}
              />
              <span className="kategorie-zeile__anzahl">{anzahl > 0 ? `${anzahl}×` : ''}</span>
              <button
                type="button"
                className="icon-knopf"
                aria-label={tk.loeschen(name)}
                onClick={() => {
                  const ok = loeschen(k.id);
                  const ziel = kategorien.find((x) => x.id !== k.id);
                  setHinweis(ok ? (anzahl > 0 && ziel ? tk.verschoben(name, kategorieName(ziel)) : '') : tk.mindestensEine);
                }}
              >
                <Trash2 size={16} />
              </button>
              {farbeOffen === k.id && (
                <div className="palette" role="group" aria-label={tk.farben(name)}>
                  {FARBPALETTE.map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={`palette__farbe${f === k.farbe ? ' palette__farbe--an' : ''}`}
                      style={{ '--kat': f } as CSSProperties}
                      aria-label={tk.farbe(f)}
                      aria-pressed={f === k.farbe}
                      onClick={() => speichern({ ...k, farbe: f })}
                    />
                  ))}
                  <label className="palette__eigene">
                    {tk.eigene}
                    <input type="color" value={k.farbe} onChange={(e) => speichern({ ...k, farbe: e.target.value })} />
                  </label>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {hinweis && (
        <p className="hinweis" role="status">
          {hinweis}
        </p>
      )}
      <button type="button" className="knopf knopf--zweit" onClick={neu}>
        <Plus size={16} aria-hidden="true" /> {tk.neu}
      </button>
    </Modal>
  );
}
