import { t, useT } from '../i18n';
import { Download, Upload } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import { backupDateiname, backupErstellen, backupLesen } from '../lib/backup';
import { datenAus, datenErsetzen, usePlaner } from '../store';
import { useDialoge } from '../store/dialoge';
import type { Daten } from '../store/typen';
import { austreten, eintreten } from './ui/bewegung';
import { Modal } from './ui/Modal';

type Meldung = { text: string; fehler?: boolean };

/** Kurze Inhaltsangabe, damit man vor dem Ersetzen sieht, was im Backup steckt. */
const inhalt = (d: Daten): string =>
  t().backup.inhalt({ eintraege: d.eintraege.length, ganztags: d.ganztags.length, todos: d.todos.length, ziele: d.ziele.length, vorlagen: d.vorlagen.length });

/** Alle Daten als Datei sichern und wieder einlesen. */
export function BackupDialog() {
  const tx = useT();
  const tb = tx.backup;
  const offen = useDialoge((s) => s.offen.backup);
  const setOffen = useDialoge((s) => s.setOffen);
  const datei = useRef<HTMLInputElement>(null);
  const [meldung, setMeldung] = useState<Meldung | null>(null);
  const [vorschlag, setVorschlag] = useState<{ name: string; daten: Daten } | null>(null);

  const exportieren = () => {
    const url = URL.createObjectURL(backupErstellen(datenAus(usePlaner.getState())));
    const a = document.createElement('a');
    a.href = url;
    a.download = backupDateiname();
    document.body.append(a);
    a.click();
    a.remove();
    // Erst später freigeben: Manche Browser brechen den Download sonst ab.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMeldung({ text: tb.gespeichert(backupDateiname()) });
  };

  const lesen = async (f: File) => {
    const ergebnis = backupLesen(await f.text());
    if ('fehler' in ergebnis) {
      setVorschlag(null);
      setMeldung({ text: ergebnis.fehler, fehler: true });
      return;
    }
    setMeldung(null);
    setVorschlag({ name: f.name, daten: ergebnis.daten });
  };

  const ersetzen = () => {
    if (!vorschlag) return;
    datenErsetzen(vorschlag.daten);
    setVorschlag(null);
    setMeldung({ text: tb.eingelesen });
  };

  return (
    <Modal
      offen={offen}
      onClose={() => {
        setOffen('backup', false);
        setMeldung(null);
        setVorschlag(null);
      }}
      titel={tx.navi.backup}
      breite="schmal"
    >
      <p className="hinweis">
        {tb.hinweis}
      </p>
      <div className="backup-aktionen">
        <button type="button" className="knopf knopf--haupt" onClick={exportieren}>
          <Download size={16} aria-hidden="true" /> {tb.herunterladen}
        </button>
        <button type="button" className="knopf knopf--zweit" onClick={() => datei.current?.click()}>
          <Upload size={16} aria-hidden="true" /> {tb.einlesen}
        </button>
        <input
          ref={datei}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void lesen(f);
            e.target.value = '';
          }}
        />
      </div>
      <AnimatePresence initial={false}>
      {vorschlag && (
        <motion.div key="frage" className="backup-frage" role="group" aria-labelledby="backup-frage-text" {...eintreten} exit={austreten}>
          <p id="backup-frage-text">
            <strong>{vorschlag.name}</strong> {tb.enthaelt(inhalt(vorschlag.daten))}
          </p>
          <div className="formular__aktionen">
            <span className="abstand" />
            <button type="button" className="knopf knopf--leise" onClick={() => setVorschlag(null)}>
              {tx.allgemein.abbrechen}
            </button>
            <button type="button" className="knopf knopf--haupt" onClick={ersetzen}>
              {tb.ersetzen}
            </button>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
      {meldung && (
        <p className={meldung.fehler ? 'fehler' : 'hinweis'} role={meldung.fehler ? 'alert' : 'status'}>
          {meldung.text}
        </p>
      )}
    </Modal>
  );
}
