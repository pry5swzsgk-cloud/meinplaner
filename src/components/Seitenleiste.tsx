import { Archive, BellRing, Calendar, CalendarDays, CalendarRange, NotebookPen, Settings2, Tags, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useHeute } from '../hooks/zeit';
import { formatTagMonatLang } from '../lib/datum';
import type { ThemaWahl } from '../lib/thema';
import { usePlaner } from '../store';
import { useDialoge } from '../store/dialoge';
import { useThemaWahl } from '../store/thema';
import type { Ansicht } from '../store/typen';
import { Segment } from './ui/Auswahl';

const THEMEN: { wert: ThemaWahl; name: string }[] = [
  { wert: 'auto', name: 'Auto' },
  { wert: 'tag', name: 'Tag' },
  { wert: 'abend', name: 'Abend' },
];

// „kurz“ steht auf schmalen Bildschirmen da, damit alle drei Planer in eine Zeile passen.
const PLANER: { ansicht: Ansicht; name: string; kurz: string; Icon: LucideIcon }[] = [
  { ansicht: 'tag', name: 'Tagesplaner', kurz: 'Tag', Icon: CalendarDays },
  { ansicht: 'woche', name: 'Wochenplaner', kurz: 'Woche', Icon: CalendarRange },
  { ansicht: 'jahr', name: 'Jahresplaner', kurz: 'Jahr', Icon: Calendar },
];

const benachrichtigungStatus = () => ('Notification' in window ? Notification.permission : 'denied');

export function Seitenleiste() {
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
  const [erlaubnis, setErlaubnis] = useState(benachrichtigungStatus);
  const themaWahl = useThemaWahl((s) => s.wahl);
  const setThemaWahl = useThemaWahl((s) => s.setWahl);

  return (
    <nav className="seitenleiste" aria-label="Planer">
      <div className="seitenleiste__marke">
        <span className="seitenleiste__logo" aria-hidden="true">
          <svg viewBox="0 0 32 32" width="24" height="24">
            <rect x="4" y="6" width="24" height="22" rx="6" fill="none" stroke="currentColor" strokeWidth="2.6" />
            <path d="M4 13 H28" stroke="currentColor" strokeWidth="2.6" />
            <rect x="9.5" y="17.5" width="6" height="5" rx="1.6" fill="currentColor" />
          </svg>
        </span>
        <span className="seitenleiste__name">
          <strong>mein</strong>
          <span>planer</span>
        </span>
      </div>

      <ul className="seitenleiste__planer">
        {PLANER.map(({ ansicht: a, name, kurz, Icon }) => {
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
              {/* Eigener Knopf am rechten Rand des Felds: öffnet die Widgets dieses Planers zum Anpassen */}
              <button
                type="button"
                className={`planer-zahnrad${wirdAngepasst ? ' planer-zahnrad--an' : ''}`}
                aria-label={`Widgets im ${name} anpassen`}
                aria-pressed={wirdAngepasst}
                title={`Widgets im ${name} anpassen`}
                onClick={() => (wirdAngepasst ? anpassenBeenden() : widgetsAnpassen(a))}
              >
                <Settings2 size={16} aria-hidden="true" />
              </button>
            </li>
          );
        })}
        <li>
          <button type="button" className={`navi${notizenAn ? ' navi--an' : ''}`} aria-current={notizenAn ? 'page' : undefined} title="Notizen" onClick={zeigeNotizen}>
            <span className="navi__kachel" aria-hidden="true">
              <NotebookPen size={18} />
            </span>
            <span className="navi__lang">Notizen</span>
            <span className="navi__kurz" aria-hidden="true">
              Notizen
            </span>
          </button>
        </li>
      </ul>

      <button type="button" className="seitenleiste__heute" onClick={() => oeffne('tag', heute)}>
        <span>Heute</span>
        {formatTagMonatLang(heute)}
      </button>

      <div className="seitenleiste__fuss">
        <div className="thema-wahl" title="Auto: Tag-Look bis 18 Uhr, danach Abend-Look">
          <Segment name="Look" wert={themaWahl} optionen={THEMEN} onChange={setThemaWahl} klein />
        </div>
        <button type="button" className="navi navi--klein" onClick={() => setOffen('kategorien', true)}>
          <span className="navi__kachel" aria-hidden="true">
            <Tags size={16} />
          </span>
          Kategorien
        </button>
        <button type="button" className="navi navi--klein" onClick={() => setOffen('backup', true)}>
          <span className="navi__kachel" aria-hidden="true">
            <Archive size={16} />
          </span>
          Backup
        </button>
        {erlaubnis === 'default' && (
          <button
            type="button"
            className="navi navi--klein"
            onClick={async () => setErlaubnis(await Notification.requestPermission())}
            title="Erinnerungen auch als Browser-Benachrichtigung zeigen"
          >
            <span className="navi__kachel" aria-hidden="true">
              <BellRing size={16} />
            </span>
            Benachrichtigungen
          </button>
        )}
      </div>
    </nav>
  );
}
