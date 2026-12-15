import { t } from '../../i18n';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { EASE_IN, EASE_OUT } from './bewegung';

interface ModalProps {
  offen: boolean;
  onClose: () => void;
  titel: string;
  children: ReactNode;
  fuss?: ReactNode;
  breite?: 'schmal' | 'mittel' | 'breit';
}

/** Dialog mit Fokus-Rückgabe, Escape zum Schließen und Klick auf den Hintergrund. */
export function Modal({ offen, onClose, titel, children, fuss, breite = 'mittel' }: ModalProps) {
  return createPortal(
    <AnimatePresence>
      {offen && (
        <motion.div
          className="modal-hintergrund"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.16, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: 0.12, ease: EASE_IN } }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <ModalPanel titel={titel} onClose={onClose} fuss={fuss} breite={breite}>
            {children}
          </ModalPanel>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Offene Dialoge, der letzte liegt oben. Nur er reagiert auf Escape und Tab. */
const stapel: string[] = [];

function ModalPanel({ titel, onClose, children, fuss, breite }: Omit<ModalProps, 'offen'>) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    stapel.push(id);
    const vorher = document.activeElement as HTMLElement | null;
    const erstesFeld =
      panel.current?.querySelector<HTMLElement>('[data-autofocus]') ??
      panel.current?.querySelector<HTMLElement>(
        '.modal__inhalt input:not([type=hidden]), .modal__inhalt select, .modal__inhalt textarea, .modal__inhalt button',
      );
    (erstesFeld ?? panel.current)?.focus();

    const taste = (e: KeyboardEvent) => {
      if (stapel[stapel.length - 1] !== id) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
      if (e.key === 'Tab' && panel.current) {
        const fokussierbar = panel.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        );
        if (fokussierbar.length === 0) return;
        const erstes = fokussierbar[0];
        const letztes = fokussierbar[fokussierbar.length - 1];
        if (e.shiftKey && document.activeElement === erstes) {
          e.preventDefault();
          letztes.focus();
        } else if (!e.shiftKey && document.activeElement === letztes) {
          e.preventDefault();
          erstes.focus();
        }
      }
    };
    document.addEventListener('keydown', taste);
    return () => {
      document.removeEventListener('keydown', taste);
      const i = stapel.indexOf(id);
      if (i >= 0) stapel.splice(i, 1);
      vorher?.focus?.();
    };
  }, [id]);

  return (
    <motion.div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-labelledby={id}
      tabIndex={-1}
      className={`modal modal--${breite}`}
      initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.2, ease: EASE_OUT } }}
      exit={{ opacity: 0, y: 4, filter: 'blur(2px)', transition: { duration: 0.12, ease: EASE_IN } }}
    >
      <header className="modal__kopf">
        <h2 id={id}>{titel}</h2>
        <button type="button" className="icon-knopf" aria-label={t().allgemein.schliessen} onClick={onClose}>
          <X size={18} />
        </button>
      </header>
      <div className="modal__inhalt">{children}</div>
      {fuss && <footer className="modal__fuss">{fuss}</footer>}
    </motion.div>
  );
}
