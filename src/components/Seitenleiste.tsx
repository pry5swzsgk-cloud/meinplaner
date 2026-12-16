import { Calendar, CalendarDays, CalendarRange, NotebookPen, Settings, Settings2, type LucideIcon } from 'lucide-react';
import { useHeute } from '../hooks/zeit';
import { useT } from '../i18n';
import { formatTagMonatLang } from '../lib/datum';
import { usePlaner } from '../store';
import { useDialoge } from '../store/dialoge';
import type { Ansicht } from '../store/typen';

// „kurz“ steht auf schmalen Bildschirmen da, damit alle Punkte in eine Zeile passen.
const PLANER: { ansicht: Ansicht; Icon: LucideIcon }[] = [
  { ansicht: 'tag', Icon: CalendarDays },
  { ansicht: 'woche', Icon: CalendarRange },
  { ansicht: 'jahr', Icon: Calendar },
];

/**
 * Planer, Notizen und Einstellungen. Am großen Bildschirm eine Spalte links, darunter „Heute“; schmal eine Zeile oben.
 * Look, Sprache, App-Symbol, Kategorien, Backup und Kalender-Übernahme stehen in den Einstellungen.
 */
export function Seitenleiste() {
  const tx = useT();
  const heute = useHeute();
  const ansicht = usePlaner((s) => s.ansicht);
  const bereich = usePlaner((s) => s.bereich);
  const setAnsicht = usePlaner((s) => s.setAnsicht);
  const zeigeNotizen = usePlaner((s) => s.zeigeNotizen);
  const anpassen = usePlaner((s) => s.anpassen);
  const widgetsAnpassen = usePlaner((s) => s.widgetsAnpassen);
  const anpassenBeenden = usePlaner((s) => s.anpassenBeenden);
  const notizenAn = bereich === 'notizen';
  const oeffne = usePlaner((s) => s.oeffne);
  const setOffen = useDialoge((s) => s.setOffen);
  const namen: Record<Ansicht, { name: string; kurz: string }> = {
    tag: { name: tx.navi.tagesplaner, kurz: tx.navi.tagKurz },
    woche: { name: tx.navi.wochenplaner, kurz: tx.navi.wocheKurz },
    jahr: { name: tx.navi.jahresplaner, kurz: tx.navi.jahrKurz },
  };

  return (
    <nav className="seitenleiste" aria-label={tx.navi.planer}>
      <ul className="seitenleiste__planer">
        {PLANER.map(({ ansicht: a, Icon }) => {
          const { name, kurz } = namen[a];
          const an = !notizenAn && ansicht === a;
          const wirdAngepasst = an && anpassen;
          return (
            <li key={a} className={`planer-punkt${an ? ' planer-punkt--an' : ''}`}>
              <button type="button" className={`navi${an ? ' navi--an' : ''}`} aria-current={an ? 'page' : undefined} title={name} onClick={() => setAnsicht(a)}>
                <span className="navi__kachel" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="navi__lang">{name}</span>
                <span className="navi__kurz" aria-hidden="true">
                  {kurz}
                </span>
              </button>
              {/* Nur am großen Bildschirm: öffnet die Widgets dieses Planers zum Anpassen. In der schmalen Leiste
                  hält man dafür ein Widget gedrückt oder geht über die Einstellungen. */}
              <button
                type="button"
                className={`planer-zahnrad${wirdAngepasst ? ' planer-zahnrad--an' : ''}`}
                aria-label={tx.navi.widgetsAnpassen(name)}
                aria-pressed={wirdAngepasst}
                title={tx.navi.widgetsAnpassen(name)}
                onClick={() => (wirdAngepasst ? anpassenBeenden() : widgetsAnpassen(a))}
              >
                <Settings2 size={16} aria-hidden="true" />
              </button>
            </li>
          );
        })}
        <li>
          <button type="button" className={`navi${notizenAn ? ' navi--an' : ''}`} aria-current={notizenAn ? 'page' : undefined} title={tx.navi.notizen} onClick={zeigeNotizen}>
            <span className="navi__kachel" aria-hidden="true">
              <NotebookPen size={18} />
            </span>
            <span className="navi__lang">{tx.navi.notizen}</span>
            <span className="navi__kurz" aria-hidden="true">
              {tx.navi.notizen}
            </span>
          </button>
        </li>
        <li className="seitenleiste__einstellungen">
          <button type="button" className="navi" title={tx.einstellungen.titel} aria-haspopup="dialog" onClick={() => setOffen('einstellungen', true)}>
            <span className="navi__kachel" aria-hidden="true">
              <Settings size={18} />
            </span>
            <span className="navi__lang">{tx.navi.einstellungen}</span>
          </button>
        </li>
      </ul>

      <button type="button" className="seitenleiste__heute" onClick={() => oeffne('tag', heute)}>
        <span>{tx.navi.heute}</span>
        {formatTagMonatLang(heute)}
      </button>
    </nav>
  );
}
