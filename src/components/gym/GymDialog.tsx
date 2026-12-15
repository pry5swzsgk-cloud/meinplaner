import { t } from '../../i18n';
import { lazy, Suspense, useState } from 'react';
import { useDialoge } from '../../store/dialoge';
import { Modal } from '../ui/Modal';
import { SplitTab } from './SplitTab';
import { VorlagenTab } from './VorlagenTab';

// Das Diagramm (recharts) ist der größte Brocken der App: erst laden, wenn jemand den Fortschritt öffnet.
const FortschrittTab = lazy(() => import('./FortschrittTab').then((m) => ({ default: m.FortschrittTab })));

const TABS = [
  { id: 'split', get name() { return t().gymDialog.split; } },
  { id: 'vorlagen', get name() { return t().gymDialog.workouts; } },
  { id: 'fortschritt', get name() { return t().gymDialog.fortschritt; } },
] as const;
type TabId = (typeof TABS)[number]['id'];

export function GymDialog() {
  const offen = useDialoge((s) => s.offen.gym);
  const setOffen = useDialoge((s) => s.setOffen);
  return (
    <Modal offen={offen} onClose={() => setOffen('gym', false)} titel={t().gymDialog.titel} breite="breit">
      <GymInhalt />
    </Modal>
  );
}

function GymInhalt() {
  const [tab, setTab] = useState<TabId>('split');
  return (
    <div className="gym">
      <div
        className="tabs"
        role="tablist"
        aria-label={t().gymDialog.bereiche}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
          const i = TABS.findIndex((x) => x.id === tab);
          const neu = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
          setTab(neu.id);
          document.getElementById(`tab-${neu.id}`)?.focus();
        }}
      >
        {TABS.map((tb) => (
          <button
            key={tb.id}
            id={`tab-${tb.id}`}
            type="button"
            role="tab"
            aria-selected={tab === tb.id}
            aria-controls={`panel-${tb.id}`}
            tabIndex={tab === tb.id ? 0 : -1}
            className={`tab${tab === tb.id ? ' tab--an' : ''}`}
            onClick={() => setTab(tb.id)}
          >
            {tb.name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="tab-inhalt">
        {tab === 'split' && <SplitTab onZuVorlagen={() => setTab('vorlagen')} />}
        {tab === 'vorlagen' && <VorlagenTab />}
        {tab === 'fortschritt' && (
          <Suspense fallback={<p className="hinweis">{t().gymDialog.laedt}</p>}>
            <FortschrittTab />
          </Suspense>
        )}
      </div>
    </div>
  );
}
