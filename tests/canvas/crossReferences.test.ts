import { describe, expect, it } from 'vitest';
import {
  computeCrossReferences,
  getSheetZone,
} from '../../src/canvas/crossReferences';
import { EXAMPLE_CIRCUITS } from '../../src/io/examples';

describe('Automatic IEC 61082 Cross-References', () => {
  it('maps coordinates to exact IEC grid zones across A4 and A3 formats', () => {
    expect(getSheetZone({ x: 30, y: 30 }, 'A4_LANDSCAPE')).toBe('A1');
    expect(getSheetZone({ x: 1150, y: 800 }, 'A4_LANDSCAPE')).toBe('H5');
    expect(getSheetZone({ x: 800, y: 1150 }, 'A4_PORTRAIT')).toBe('F7');
    expect(getSheetZone({ x: 1640, y: 1150 }, 'A3_LANDSCAPE')).toBe('L7');
  });

  it('computes accurate cross-references for all 3 reference circuits', () => {
    for (const example of EXAMPLE_CIRCUITS) {
      const sheet = example.document.sheets[0]!;
      const refs = computeCrossReferences(sheet.components, sheet.sheetFormat);
      expect(refs.size).toBeGreaterThan(0);

      for (const list of refs.values()) {
        for (const entry of list) {
          expect(entry.zone).toMatch(/^[A-L][1-7]$/);
          expect(entry.pinsLabel.length).toBeGreaterThan(0);
        }
      }
    }

    // Star-delta (-KT1) should reference its TON contacts
    const starDelta = EXAMPLE_CIRCUITS.find((e) => e.id === 'star-delta')!;
    const sdSheet = starDelta.document.sheets[0]!;
    const kt1Coil = sdSheet.components.find((c) => c.type === 'coil_ton')!;
    const sdRefs = computeCrossReferences(sdSheet.components, sdSheet.sheetFormat);
    const kt1Refs = sdRefs.get(kt1Coil.id) ?? [];
    expect(kt1Refs.length).toBeGreaterThan(0);
  });
});
