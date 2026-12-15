import { useHeute } from '../../hooks/zeit';
import { BuchWidget } from './BuchWidget';
import { GymWidget } from './GymWidget';
import { TodoWidget } from './TodoWidget';
import { WasserWidget } from './WasserWidget';
import { ZieleWidget } from './ZieleWidget';

/** Die Widgets unter jeder Planer-Ansicht, in unterschiedlich großen Feldern. */
export function WidgetRaster() {
  const heute = useHeute();
  return (
    <section className="widgets" aria-label="Widgets">
      <TodoWidget heute={heute} />
      <ZieleWidget heute={heute} />
      <WasserWidget heute={heute} />
      <BuchWidget heute={heute} />
      <GymWidget heute={heute} />
    </section>
  );
}
