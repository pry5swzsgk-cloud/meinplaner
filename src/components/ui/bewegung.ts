/**
 * Bewegung nach design-motion-principles, Gewichtung Emil (vorne) · Jakub · Jhey nur für seltene Erfolge.
 * Häufiges (Blättern, Ansicht wechseln, Raster) bleibt ohne Animation.
 */
export const EASE_OUT = [0.23, 1, 0.32, 1] as const;
export const EASE_IN = [0.55, 0, 1, 0.45] as const;

/** Eintreten: Deckkraft + 8 px + Unschärfe, 200 ms. */
export const eintreten = {
  initial: { opacity: 0, y: 8, filter: 'blur(4px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  transition: { duration: 0.2, ease: EASE_OUT },
} as const;

/** Austreten: leiser als das Eintreten, 120 ms. */
export const austreten = {
  opacity: 0,
  y: -4,
  filter: 'blur(2px)',
  transition: { duration: 0.12, ease: EASE_IN },
} as const;

/** Seltene Erfolgsmomente (Wasserziel, Workout erledigt): kleine Feder mit etwas Schwung. */
export const erfolg = {
  initial: { opacity: 0, scale: 0.9, filter: 'blur(4px)' },
  animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
  transition: { type: 'spring', duration: 0.45, bounce: 0.25 },
} as const;
