import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { WidgetId } from '../store/typen';

/** So lange muss man ein Widget gedrückt halten, bis es sich bearbeiten lässt. */
export const HALTEN_MS = 3000;
/** Bewegt sich der Finger beim Halten weiter, war es ein Wischen. */
const SPIEL_PX = 10;
/** Erst ab hier gilt ein Zug als Verschieben, vorher bleibt das Widget ruhig liegen. */
const ZUG_AB_PX = 6;
/** In diesem Streifen oben und unten scrollt die Seite beim Ziehen mit. */
const RAND_PX = 96;

interface Druck {
  id: WidgetId;
  zeiger: number;
  x: number;
  y: number;
  timer: number;
}

interface Zug {
  id: WidgetId;
  zeiger: number;
  el: HTMLElement;
  startX: number;
  startY: number;
  /** Scrollstand beim ersten Bild. Vorher kann das Umschalten auf „Anpassen“ die Seite noch verschieben. */
  startScroll: number | null;
  x: number;
  y: number;
  bewegt: boolean;
  ziel: WidgetId | null;
  bild: number;
}

/** Nach dem langen Druck gehört das Loslassen nicht mehr dem Knopf, der zufällig unter dem Finger liegt. */
function naechstenKlickSchlucken() {
  const schlucken = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const ende = () => setTimeout(() => window.removeEventListener('click', schlucken, true), 300);
  window.addEventListener('click', schlucken, true);
  window.addEventListener('pointerup', ende, { once: true });
  window.addEventListener('pointercancel', ende, { once: true });
}

interface Optionen {
  /** Langes Drücken startet das Anpassen (nur in den Planern, nicht unter den Notizen). */
  haltbar: boolean;
  bearbeiten: boolean;
  onHalten: (id: WidgetId, el: HTMLElement) => void;
  onAblegen: (id: WidgetId, ziel: WidgetId) => void;
}

/**
 * Widgets gedrückt halten und verschieben, mit Finger, Stift und Maus. Das Drag-and-drop des Browsers gibt es auf dem
 * iPhone nicht, deshalb läuft alles über Pointer-Events. Nach dem Halten kann man ohne Loslassen direkt weiterziehen.
 */
export function useWidgetZiehen({ haltbar, bearbeiten, onHalten, onAblegen }: Optionen) {
  const [haelt, setHaelt] = useState<WidgetId | null>(null);
  const [ziehe, setZiehe] = useState<WidgetId | null>(null);
  const [ziel, setZiel] = useState<WidgetId | null>(null);
  const druck = useRef<Druck | null>(null);
  const zug = useRef<Zug | null>(null);
  const rueckruf = useRef({ onHalten, onAblegen });
  rueckruf.current = { onHalten, onAblegen };

  const druckEnde = useCallback(() => {
    if (!druck.current) return;
    clearTimeout(druck.current.timer);
    druck.current = null;
    setHaelt(null);
  }, []);

  const zugEnde = useCallback((ablegen: boolean) => {
    const z = zug.current;
    if (!z) return;
    zug.current = null;
    cancelAnimationFrame(z.bild);
    z.el.style.translate = '';
    setZiehe(null);
    setZiel(null);
    if (ablegen && z.ziel) rueckruf.current.onAblegen(z.id, z.ziel);
  }, []);

  const zugStart = useCallback((id: WidgetId, el: HTMLElement, zeiger: number, x: number, y: number) => {
    const z: Zug = { id, zeiger, el, startX: x, startY: y, startScroll: null, x, y, bewegt: false, ziel: null, bild: 0 };
    zug.current = z;

    const naechstesBild = () => {
      if (zug.current !== z) return;
      z.bild = requestAnimationFrame(naechstesBild);
      z.startScroll ??= window.scrollY;
      if (!z.bewegt) {
        if (Math.hypot(z.x - z.startX, z.y - z.startY) < ZUG_AB_PX) return;
        z.bewegt = true;
        setZiehe(z.id);
      }
      // Am Rand mitscrollen, aber nicht über die Widgets hinaus: Das gezogene Widget würde die Seite sonst endlos verlängern.
      const unten = z.el.parentElement?.getBoundingClientRect().bottom ?? 0;
      if (z.y < RAND_PX) window.scrollBy(0, -10);
      else if (z.y > window.innerHeight - RAND_PX && unten > window.innerHeight - RAND_PX) window.scrollBy(0, 10);

      z.el.style.translate = `${z.x - z.startX}px ${z.y - z.startY + window.scrollY - z.startScroll}px`;

      const platz = document
        .elementsFromPoint(z.x, z.y)
        .map((e) => e.closest<HTMLElement>('[data-widget]'))
        .find((e) => e && e !== z.el);
      const neu = (platz?.dataset.widget as WidgetId | undefined) ?? null;
      if (neu !== z.ziel) {
        z.ziel = neu;
        setZiel(neu);
      }
    };
    z.bild = requestAnimationFrame(naechstesBild);
  }, []);

  useEffect(() => {
    const bewegen = (e: PointerEvent) => {
      const d = druck.current;
      if (d && d.zeiger === e.pointerId && Math.hypot(e.clientX - d.x, e.clientY - d.y) > SPIEL_PX) druckEnde();
      const z = zug.current;
      if (z && z.zeiger === e.pointerId) {
        z.x = e.clientX;
        z.y = e.clientY;
      }
    };
    const ende = (e: PointerEvent) => {
      if (druck.current?.zeiger === e.pointerId) druckEnde();
      if (zug.current?.zeiger === e.pointerId) zugEnde(e.type === 'pointerup');
    };
    window.addEventListener('pointermove', bewegen);
    window.addEventListener('pointerup', ende);
    window.addEventListener('pointercancel', ende);
    return () => {
      window.removeEventListener('pointermove', bewegen);
      window.removeEventListener('pointerup', ende);
      window.removeEventListener('pointercancel', ende);
      druckEnde();
      zugEnde(false);
    };
  }, [druckEnde, zugEnde]);

  // Wer das Anpassen mitten im Ziehen beendet (Escape), lässt das Widget an seinem Platz.
  useEffect(() => {
    if (!bearbeiten) zugEnde(false);
  }, [bearbeiten, zugEnde]);

  /**
   * Beim Ziehen darf die Seite nicht mit dem Finger wegscrollen. Der Zuhörer hängt immer am Raster: Safari fragt nur
   * die, die schon beim Aufsetzen des Fingers da waren.
   */
  const raster = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const festhalten = (e: TouchEvent) => {
      if (zug.current && e.cancelable) e.preventDefault();
    };
    el.addEventListener('touchmove', festhalten, { passive: false });
    return () => el.removeEventListener('touchmove', festhalten);
  }, []);

  const onPointerDown = (id: WidgetId, e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !e.isPrimary) {
      druckEnde();
      return;
    }
    const auf = e.target as Element;
    const el = e.currentTarget;
    const { pointerId: zeiger, clientX: x, clientY: y } = e;

    if (bearbeiten) {
      if (auf.closest('button')) return;
      // Mit dem Finger nur am Griff, damit man auf den Widgets weiter scrollen kann.
      if (e.pointerType !== 'mouse' && !auf.closest('.widget-werkzeug__griff')) return;
      e.preventDefault();
      zugStart(id, el, zeiger, x, y);
      return;
    }
    if (!haltbar || auf.closest('input, textarea, select')) return;
    druckEnde();
    const timer = window.setTimeout(() => {
      druckEnde();
      naechstenKlickSchlucken();
      navigator.vibrate?.(15);
      rueckruf.current.onHalten(id, el);
      zugStart(id, el, zeiger, x, y);
    }, HALTEN_MS);
    druck.current = { id, zeiger, x, y, timer };
    setHaelt(id);
  };

  /** Kein Kontextmenü, solange man hält oder zieht (Android und Windows öffnen es sonst nach einer halben Sekunde). */
  const onContextMenu = (e: { preventDefault: () => void }) => {
    if (druck.current || zug.current) e.preventDefault();
  };

  return { raster, haelt, ziehe, ziel, onPointerDown, onContextMenu };
}
