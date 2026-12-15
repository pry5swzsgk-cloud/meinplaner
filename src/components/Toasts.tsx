import { t as texte } from '../i18n';
import { Bell, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useToasts } from '../store/toasts';
import { austreten, eintreten } from './ui/bewegung';

/** Hinweise unten rechts, z. B. für Erinnerungen. */
export function Toasts() {
  const liste = useToasts((s) => s.liste);
  const schliesse = useToasts((s) => s.schliesse);
  return (
    <div className="toasts" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {liste.map((t) => (
          <motion.div key={t.id} className="toast" initial={eintreten.initial} animate={eintreten.animate} transition={eintreten.transition} exit={austreten}>
            <Bell size={16} aria-hidden="true" className="toast__icon" />
            <div className="toast__text">
              <strong>{t.titel}</strong>
              {t.text && <span>{t.text}</span>}
            </div>
            <button type="button" className="icon-knopf" aria-label={texte().toast.schliessen} onClick={() => schliesse(t.id)}>
              <X size={16} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
