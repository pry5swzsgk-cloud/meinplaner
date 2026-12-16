import { Archive, BellRing, CalendarArrowDown, ChevronRight, LayoutGrid, Tags, type LucideIcon } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { SPRACHEN, useSprache, useT, type Sprache } from '../i18n';
import { SYMBOL_FARBEN, svgAlsAdresse, symbolSvg, type SymbolFarbe } from '../lib/symbol';
import type { ThemaWahl } from '../lib/thema';
import { usePlaner } from '../store';
import { useDialoge } from '../store/dialoge';
import { useSymbolFarbe } from '../store/symbol';
import { useThemaWahl } from '../store/thema';
import { Segment } from './ui/Auswahl';
import { Modal } from './ui/Modal';

const benachrichtigungStatus = () => ('Notification' in window ? Notification.permission : 'denied');
/** Läuft meinplaner gerade als App vom Home-Bildschirm? Dann braucht der Hinweis zum Symbol die lange Fassung. */
const alsApp = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/**
 * Allgemeine Einstellungen: Look, Sprache, Farbe des App-Symbols und der Weg zu Kategorien, Backup, Kalender-Übernahme
 * und Widgets. Die Unterdialoge öffnen sich über diesem; wer sie schließt, landet wieder hier.
 */
export function EinstellungenDialog() {
  const tx = useT();
  const te = tx.einstellungen;
  const offen = useDialoge((s) => s.offen.einstellungen);
  const setOffen = useDialoge((s) => s.setOffen);
  const themaWahl = useThemaWahl((s) => s.wahl);
  const setThemaWahl = useThemaWahl((s) => s.setWahl);
  const sprache = useSprache((s) => s.sprache);
  const setSprache = useSprache((s) => s.setSprache);
  const symbol = useSymbolFarbe((s) => s.farbe);
  const setSymbol = useSymbolFarbe((s) => s.setFarbe);
  const ansicht = usePlaner((s) => s.ansicht);
  const widgetsAnpassen = usePlaner((s) => s.widgetsAnpassen);
  const [erlaubnis, setErlaubnis] = useState(benachrichtigungStatus);
  const sprachFeld = useId();
  const symbolTitel = useId();

  const themen: { wert: ThemaWahl; name: string }[] = [
    { wert: 'auto', name: tx.navi.lookAuto },
    { wert: 'tag', name: tx.navi.lookTag },
    { wert: 'abend', name: tx.navi.lookAbend },
  ];
  // Die Vorschaubilder ändern sich nie, also nur einmal bauen.
  const bilder = useMemo(
    () => Object.fromEntries(SYMBOL_FARBEN.map((f) => [f, svgAlsAdresse(symbolSvg(f, `e${f}`))])) as Record<SymbolFarbe, string>,
    [],
  );

  const schliessen = () => setOffen('einstellungen', false);

  const zeilen: { Icon: LucideIcon; titel: string; text: string; los: () => void }[] = [
    { Icon: Tags, titel: tx.navi.kategorien, text: te.kategorienText, los: () => setOffen('kategorien', true) },
    { Icon: Archive, titel: tx.navi.backup, text: te.backupText, los: () => setOffen('backup', true) },
    { Icon: CalendarArrowDown, titel: tx.navi.kalenderImport, text: te.kalenderText, los: () => setOffen('kalender', true) },
    {
      Icon: LayoutGrid,
      titel: tx.anpassen.titel,
      text: te.widgetsText,
      // Anpassen passiert auf der Seite selbst, also Einstellungen zu.
      los: () => {
        schliessen();
        widgetsAnpassen(ansicht);
      },
    },
  ];
  if (erlaubnis === 'default') {
    zeilen.push({
      Icon: BellRing,
      titel: tx.navi.benachrichtigungen,
      text: te.benachrichtigungenText,
      los: async () => setErlaubnis(await Notification.requestPermission()),
    });
  }

  return (
    <Modal offen={offen} onClose={schliessen} titel={te.titel}>
      <div className="einstellungen">
        <section className="einstellung">
          <h3 className="einstellung__titel">{te.look}</h3>
          <Segment name={te.look} wert={themaWahl} optionen={themen} onChange={setThemaWahl} />
          <p className="einstellung__hinweis">{tx.navi.lookHinweis}</p>
        </section>

        <section className="einstellung">
          <label className="einstellung__titel" htmlFor={sprachFeld}>
            {tx.navi.sprache}
          </label>
          <div className="feld einstellung__sprache">
            <select id={sprachFeld} value={sprache} onChange={(e) => setSprache(e.target.value as Sprache)}>
              {SPRACHEN.map((s) => (
                <option key={s.wert} value={s.wert} lang={s.wert}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="einstellung">
          <h3 className="einstellung__titel" id={symbolTitel}>
            {te.symbol}
          </h3>
          <div className="symbol-wahl" role="radiogroup" aria-labelledby={symbolTitel}>
            {SYMBOL_FARBEN.map((f) => (
              <label key={f} className={`symbol-wahl__teil${f === symbol ? ' symbol-wahl__teil--an' : ''}`}>
                <input type="radio" name={symbolTitel} checked={f === symbol} onChange={() => setSymbol(f)} />
                <img src={bilder[f]} alt="" width={64} height={64} />
                <span>{te.symbolNamen[f]}</span>
              </label>
            ))}
          </div>
          <p className="einstellung__hinweis">{alsApp() ? te.symbolApp : te.symbolBrowser}</p>
        </section>

        <section className="einstellung">
          <h3 className="einstellung__titel">{te.planer}</h3>
          <ul className="einstellung__liste">
            {zeilen.map(({ Icon, titel, text, los }) => (
              <li key={titel}>
                <button type="button" className="einstellung-zeile" onClick={los}>
                  <span className="navi__kachel" aria-hidden="true">
                    <Icon size={16} />
                  </span>
                  <span className="einstellung-zeile__text">
                    <strong>{titel}</strong>
                    <span>{text}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" className="einstellung-zeile__pfeil" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Modal>
  );
}
