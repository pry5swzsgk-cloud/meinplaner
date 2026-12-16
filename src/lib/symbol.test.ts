import { describe, expect, it } from 'vitest';
import { SYMBOL_FARBEN, symbolEndung, symbolLesen, symbolSvg, tabSymbolSvg } from './symbol';

// Nur die Dateinamen; geladen wird nichts.
const dateien = Object.keys(import.meta.glob('/web/*'));

describe('App-Symbol', () => {
  it('nimmt Himbeer, wenn nichts oder etwas Unbekanntes gespeichert ist', () => {
    expect(symbolLesen(null)).toBe('himbeer');
    expect(symbolLesen('blau')).toBe('himbeer');
    expect(symbolLesen('gruen')).toBe('gruen');
    expect(symbolLesen('abend')).toBe('abend');
  });

  it('hat für jede Farbe beide Bilder und ein Manifest', () => {
    for (const f of SYMBOL_FARBEN) {
      const e = symbolEndung(f);
      expect(dateien).toContain(`/web/icon-180${e}.png`);
      expect(dateien).toContain(`/web/icon-512${e}.png`);
      expect(dateien).toContain(`/web/manifest${e}.webmanifest`);
    }
  });

  it('zeichnet dieselbe Form in drei Farben, mit eigenen Verlaufs-Namen je Bild', () => {
    const formen = SYMBOL_FARBEN.map((f) => symbolSvg(f).match(/<rect x=.*$/)?.[0]);
    expect(formen[0]).toBeTruthy();
    expect(new Set(formen).size).toBe(1);
    expect(new Set(SYMBOL_FARBEN.map((f) => symbolSvg(f))).size).toBe(3);
    expect(new Set(SYMBOL_FARBEN.map((f) => tabSymbolSvg(f))).size).toBe(3);
    expect(symbolSvg('abend', 'x')).toContain("url(#xg)");
  });
});
