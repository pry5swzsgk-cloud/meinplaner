import { lazy, Suspense, useState } from 'react';
import { useDialoge } from '../../store/dialoge';
import { Modal } from '../ui/Modal';
import { SplitTab } from './SplitTab';
import { VorlagenTab } from './VorlagenTab';

// Das Diagramm (recharts) ist der größte Brocken der App: erst laden, wenn jemand den Fortschritt öffnet.
const FortschrittTab = lazy(() => import('./FortschrittTab').then((m) => ({ default: m.FortschrittTab })));

const TABS = [
  { id: 'split', name: 'Split' },
  { id: 'vorlagen', name: 'Workouts' },
  { id: 'fortschritt', name: 'Fortschritt' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export function GymDialog() {
  const offen = useDialoge((s) => s.offen.gym);
  const setOffen = useDialoge((s) => s.setOffen);
  return (
    <Modal offen={offen} onClose={() => setOffen('gym', false)} titel="Gym-Planer" breite="breit">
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
        aria-label="Bereiche des Gym-Planers"
        onKeyDown={(e) => {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
          const i = TABS.findIndex((t) => t.id === tab);
          const neu = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
          setTab(neu.id);
          document.getElementById(`tab-${neu.id}`)?.focus();
        }}
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className={`tab${tab === t.id ? ' tab--an' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="tab-inhalt">
        {tab === 'split' && <SplitTab onZuVorlagen={() => setTab('vorlagen')} />}
        {tab === 'vorlagen' && <VorlagenTab />}
        {tab === 'fortschritt' && (
          <Suspense fallback={<p className="hinweis">Fortschritt wird geladen …</p>}>
            <FortschrittTab />
          </Suspense>
        )}
      </div>
    </div>
  );
}
