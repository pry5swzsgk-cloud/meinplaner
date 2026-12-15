import { Archive, BellRing, Calendar, CalendarDays, CalendarRange, Tags, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useHeute } from '../hooks/zeit';
import { formatTagMonatLang } from '../lib/datum';
import { usePlaner } from '../store';
import { useDialoge } from '../store/dialoge';
import type { Ansicht } from '../store/typen';

const PLANER: { ansicht: Ansicht; name: string; Icon: LucideIcon }[] = [
  { ansicht: 'tag', name: 'Tagesplaner', Icon: CalendarDays },
  { ansicht: 'woche', name: 'Wochenplaner', Icon: CalendarRange },
  { ansicht: 'jahr', name: 'Jahresplaner', Icon: Calendar },
];

const benachrichtigungStatus = () => ('Notification' in window ? Notification.permission : 'denied');

export function Seitenleiste() {
  const heute = useHeute();
  const ansicht = usePlaner((s) => s.ansicht);
  const setAnsicht = usePlaner((s) => s.setAnsicht);
  const oeffne = usePlaner((s) => s.oeffne);
  const setOffen = useDialoge((s) => s.setOffen);
  const [erlaubnis, setErlaubnis] = useState(benachrichtigungStatus);

  return (
    <nav className="seitenleiste" aria-label="Planer">
      <div className="seitenleiste__marke">
        <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true">
          <rect x="3" y="5" width="26" height="24" rx="5" fill="currentColor" opacity=".9" />
          <rect x="8" y="16" width="6" height="5" rx="1.5" fill="var(--seite)" />
        </svg>
        meinplaner
      </div>

      <ul className="seitenleiste__planer">
        {PLANER.map(({ ansicht: a, name, Icon }) => (
          <li key={a}>
            <button
              type="button"
              className={`navi${ansicht === a ? ' navi--an' : ''}`}
              aria-current={ansicht === a ? 'page' : undefined}
              onClick={() => setAnsicht(a)}
            >
              <Icon size={18} aria-hidden="true" />
              {name}
            </button>
          </li>
        ))}
      </ul>

      <button type="button" className="seitenleiste__heute" onClick={() => oeffne('tag', heute)}>
        <span>Heute</span>
        {formatTagMonatLang(heute)}
      </button>

      <div className="seitenleiste__fuss">
        <button type="button" className="navi navi--klein" onClick={() => setOffen('kategorien', true)}>
          <Tags size={16} aria-hidden="true" /> Kategorien
        </button>
        <button type="button" className="navi navi--klein" onClick={() => setOffen('backup', true)}>
          <Archive size={16} aria-hidden="true" /> Backup
        </button>
        {erlaubnis === 'default' && (
          <button
            type="button"
            className="navi navi--klein"
            onClick={async () => setErlaubnis(await Notification.requestPermission())}
            title="Erinnerungen auch als Browser-Benachrichtigung zeigen"
          >
            <BellRing size={16} aria-hidden="true" /> Benachrichtigungen
          </button>
        )}
      </div>
    </nav>
  );
}
