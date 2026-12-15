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
function inhalt(d: Daten): string {
  const teile = [
    [d.eintraege.length, 'Eintrag', 'Einträge'],
    [d.ganztags.length, 'ganztägigen Eintrag', 'ganztägige Einträge'],
    [d.todos.length, 'To-Do', 'To-Dos'],
    [d.ziele.length, 'Ziel', 'Ziele'],
    [d.vorlagen.length, 'Workout-Vorlage', 'Workout-Vorlagen'],
  ] as const;
  const liste = teile.map(([n, eins, mehr]) => `${n} ${n === 1 ? eins : mehr}`);
  return `${liste.slice(0, -1).join(', ')} und ${liste[liste.length - 1]}`;
}

/** Alle Daten als Datei sichern und wieder einlesen. */
export function BackupDialog() {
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
    setMeldung({ text: `Gespeichert als ${backupDateiname()} in deinem Download-Ordner.` });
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
    setMeldung({ text: 'Backup eingelesen.' });
  };

  return (
    <Modal
      offen={offen}
      onClose={() => {
        setOffen('backup', false);
        setMeldung(null);
        setVorschlag(null);
      }}
      titel="Backup"
      breite="schmal"
    >
      <p className="hinweis">
        meinplaner speichert alles nur in diesem Browser. Mit einem Backup sicherst du deine Daten als Datei oder nimmst sie auf einen anderen Rechner mit.
      </p>
      <div className="backup-aktionen">
        <button type="button" className="knopf knopf--haupt" onClick={exportieren}>
          <Download size={16} aria-hidden="true" /> Backup herunterladen
        </button>
        <button type="button" className="knopf knopf--zweit" onClick={() => datei.current?.click()}>
          <Upload size={16} aria-hidden="true" /> Backup einlesen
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
            <strong>{vorschlag.name}</strong> enthält {inhalt(vorschlag.daten)}. Es ersetzt alles, was gerade in meinplaner steht.
          </p>
          <div className="formular__aktionen">
            <span className="abstand" />
            <button type="button" className="knopf knopf--leise" onClick={() => setVorschlag(null)}>
              Abbrechen
            </button>
            <button type="button" className="knopf knopf--haupt" onClick={ersetzen}>
              Daten ersetzen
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
