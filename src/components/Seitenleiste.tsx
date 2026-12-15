import { Archive, BellRing, Calendar, CalendarArrowDown, CalendarDays, CalendarRange, Languages, NotebookPen, Settings2, Tags, type LucideIcon } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { useHeute } from '../hooks/zeit';
import { SPRACHEN, useSprache, useT, type Sprache } from '../i18n';
import { formatTagMonatLang } from '../lib/datum';
import type { ThemaWahl } from '../lib/thema';
import { usePlaner } from '../store';
import { useDialoge } from '../store/dialoge';
import { useThemaWahl } from '../store/thema';
import type { Ansicht } from '../store/typen';
import { Segment } from './ui/Auswahl';

// „kurz“ steht auf schmalen Bildschirmen da, damit alle drei Planer in eine Zeile passen.
const PLANER: { ansicht: Ansicht; Icon: LucideIcon }[] = [
  { ansicht: 'tag', Icon: CalendarDays },
  { ansicht: 'woche', Icon: CalendarRange },
  { ansicht: 'jahr', Icon: Calendar },
];

const benachrichtigungStatus = () => ('Notification' in window ? Notification.permission : 'denied');

// Auf dem Handy zeigt die Sprachwahl nur das Kürzel (DE, EN, ES), sonst passt die Leiste nicht in eine Zeile.
const SCHMAL = '(max-width: 640px)';
const abonniereSchmal = (f: () => void) => {
  const m = window.matchMedia(SCHMAL);
  m.addEventListener('change', f);
  return () => m.removeEventListener('change', f);
};
const istSchmal = () => window.matchMedia(SCHMAL).matches;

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
  const [erlaubnis, setErlaubnis] = useState(benachrichtigungStatus);
  const themaWahl = useThemaWahl((s) => s.wahl);
  const setThemaWahl = useThemaWahl((s) => s.setWahl);
  const sprache = useSprache((s) => s.sprache);
  const setSprache = useSprache((s) => s.setSprache);
  const schmal = useSyncExternalStore(abonniereSchmal, istSchmal);
  const namen: Record<Ansicht, { name: string; kurz: string }> = {
    tag: { name: tx.navi.tagesplaner, kurz: tx.navi.tagKurz },
    woche: { name: tx.navi.wochenplaner, kurz: tx.navi.wocheKurz },
    jahr: { name: tx.navi.jahresplaner, kurz: tx.navi.jahrKurz },
  };
  const themen: { wert: ThemaWahl; name: string }[] = [
    { wert: 'auto', name: tx.navi.lookAuto },
    { wert: 'tag', name: tx.navi.lookTag },
    { wert: 'abend', name: tx.navi.lookAbend },
  ];

  return (
    <nav className="seitenleiste" aria-label={tx.navi.planer}>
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
              {/* Eigener Knopf am rechten Rand des Felds: öffnet die Widgets dieses Planers zum Anpassen */}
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
      </ul>

      <button type="button" className="seitenleiste__heute" onClick={() => oeffne('tag', heute)}>
        <span>{tx.navi.heute}</span>
        {formatTagMonatLang(heute)}
      </button>

      <div className="seitenleiste__fuss">
        <div className="thema-wahl" title={tx.navi.lookHinweis}>
          <Segment name={tx.navi.look} wert={themaWahl} optionen={themen} onChange={setThemaWahl} klein />
        </div>
        <label className="sprach-wahl" title={tx.navi.sprache}>
          <span className="navi__kachel" aria-hidden="true">
            <Languages size={16} />
          </span>
          <span className="sprach-wahl__name">{tx.navi.sprache}</span>
          <select value={sprache} onChange={(e) => setSprache(e.target.value as Sprache)} aria-label={tx.navi.sprache}>
            {SPRACHEN.map((s) => (
              <option key={s.wert} value={s.wert} lang={s.wert}>
                {schmal ? s.kurz : s.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="navi navi--klein" onClick={() => setOffen('kategorien', true)}>
          <span className="navi__kachel" aria-hidden="true">
            <Tags size={16} />
          </span>
          {tx.navi.kategorien}
        </button>
        <button type="button" className="navi navi--klein" onClick={() => setOffen('backup', true)}>
          <span className="navi__kachel" aria-hidden="true">
            <Archive size={16} />
          </span>
          {tx.navi.backup}
        </button>
        <button
          type="button"
          className="navi navi--klein"
          onClick={() => setOffen('kalender', true)}
          title={tx.navi.kalenderImport}
        >
          <span className="navi__kachel" aria-hidden="true">
            <CalendarArrowDown size={16} />
          </span>
          <span className="navi__voll">{tx.navi.kalenderImport}</span>
          <span className="navi__knapp" aria-hidden="true">
            {tx.navi.kalenderKurz}
          </span>
        </button>
        {erlaubnis === 'default' && (
          <button
            type="button"
            className="navi navi--klein"
            onClick={async () => setErlaubnis(await Notification.requestPermission())}
            title={tx.navi.benachrichtigungenHinweis}
          >
            <span className="navi__kachel" aria-hidden="true">
              <BellRing size={16} />
            </span>
            {tx.navi.benachrichtigungen}
          </button>
        )}
      </div>
    </nav>
  );
}
