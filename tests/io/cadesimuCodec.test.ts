import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getSheetZone } from '../../src/canvas/crossReferences';
import { createInitialRuntimeState, stepSimulation } from '../../src/engine';
import {
  decodeCadBytes,
  encodeCadBytes,
  exportToCad,
  importFromCad,
  isCadContent,
} from '../../src/io/cadesimuCodec';
import {
  CAD_SYMBOL_DESCRIPTORS,
  getDescriptorByCadCode,
} from '../../src/io/cadesimuSymbolMap';
import {
  getComponentSpec,
  getComponentWorldPins,
  isOnGrid,
  NeoCadeDocumentSchema,
  type NeoCadeDocument,
  type SheetDocument,
} from '../../src/model';

function readFixtureBytes(relPath: string): Uint8Array {
  return new Uint8Array(readFileSync(resolve(process.cwd(), relPath)));
}

function loadNeoCadeFixture(relPath: string): NeoCadeDocument {
  const raw = readFileSync(resolve(process.cwd(), relPath), 'utf8');
  return NeoCadeDocumentSchema.parse(JSON.parse(raw));
}

function findComponentByTagAndType(
  sheet: SheetDocument,
  tag: string,
  type?: string
) {
  const norm = tag.trim().toUpperCase().replace(/^[-=+/]+/, '');
  return sheet.components.find((c) => {
    const cNorm = c.tag.trim().toUpperCase().replace(/^[-=+/]+/, '');
    return cNorm === norm && (type === undefined || c.type === type);
  });
}

describe('CADe_SIMU Bidirectional Codec (.cad <-> NeoCadeDocument)', () => {
  it('decodes Windows-1252 accents losslessly and round-trips bytes cleanly', () => {
    const bytes = readFixtureBytes(
      'ejemplos_cadesimu/10-estrella-triangulo-automatico.cad'
    );
    expect(isCadContent(bytes)).toBe(true);
    const decoded = decodeCadBytes(bytes);
    expect(decoded).toContain('Estrela triângulo');
    expect(decoded).toContain('rotação automático');
    expect(decoded).not.toContain('\uFFFD');

    const { document } = importFromCad(bytes, {
      fileName: '10-estrella-triangulo-automatico.cad',
    });
    const tb = document.sheets[0]!.titleBlock;
    expect(tb.drawnBy).toBe('Rodrigo B.');
    expect(tb.title).toBe('Est. Triang. Rev. Autom.');

    const reEncoded = encodeCadBytes('Estrela triângulo — Automação');
    expect(decodeCadBytes(reEncoded)).toBe('Estrela triângulo — Automação');
  });

  it('imports all 12 real .cad files in ejemplos_cadesimu/ with strict Zod validation and integer grid alignment', () => {
    const dir = resolve(process.cwd(), 'ejemplos_cadesimu');
    const cadFiles = readdirSync(dir)
      .filter((f) => f.toLowerCase().endsWith('.cad'))
      .sort();

    expect(cadFiles.length).toBeGreaterThanOrEqual(12);

    for (const fileName of cadFiles) {
      const bytes = readFixtureBytes(`ejemplos_cadesimu/${fileName}`);
      const { document } = importFromCad(bytes, { fileName });

      // Must strictly pass NeoCadeDocumentSchema
      expect(() => NeoCadeDocumentSchema.parse(document)).not.toThrow();

      const sheet = document.sheets[0]!;
      expect(sheet.components.length).toBeGreaterThan(0);
      expect(sheet.wires.length).toBeGreaterThan(0);

      // Every wire must be strictly orthogonal, non-zero, and on GRID_STEP = 10
      for (const w of sheet.wires) {
        expect(isOnGrid(w.x1)).toBe(true);
        expect(isOnGrid(w.y1)).toBe(true);
        expect(isOnGrid(w.x2)).toBe(true);
        expect(isOnGrid(w.y2)).toBe(true);
        expect(w.x1 === w.x2 || w.y1 === w.y2).toBe(true);
        expect(w.x1 === w.x2 && w.y1 === w.y2).toBe(false);
      }

      // Every component pin must land on GRID_STEP = 10
      for (const comp of sheet.components) {
        const spec = getComponentSpec(comp.type);
        expect(spec).toBeDefined();
        for (const pin of getComponentWorldPins(comp, spec!.pins)) {
          expect(isOnGrid(pin.x)).toBe(true);
          expect(isOnGrid(pin.y)).toBe(true);
        }
      }
    }
  });

  it('simulates real imported inversor-giro.cad end-to-end (CW, interlock, stop, CCW)', () => {
    const bytes = readFixtureBytes('tests/io/fixtures/inversor-giro.cad');
    const rawCheck = importFromCad(bytes, { fileName: 'inversor-giro.cad' });
    expect(rawCheck.warnings).toHaveLength(0);
    // The 2017 fixture uses CADe_SIMU 3011 (L+N+PE), 6003 (mcb_3p) and 6006 (rcd_4p)
    expect(
      rawCheck.document.sheets[0]!.components.some(
        (c) => c.type === 'supply_1ph_n_pe'
      )
    ).toBe(true);
    expect(
      rawCheck.document.sheets[0]!.components.some((c) => c.type === 'mcb_3p')
    ).toBe(true);
    expect(
      rawCheck.document.sheets[0]!.components.some((c) => c.type === 'rcd_4p')
    ).toBe(true);

    // Swap the 2017 fixture's L+N+PE (3011) for 3-phase L1+L2+L3 (3004) to verify full 3-phase motor simulation
    const fixed3ph = decodeCadBytes(bytes).replace('*3011#', '*3004#');
    const { document, warnings } = importFromCad(fixed3ph, {
      fileName: 'inversor-giro.cad',
    });

    expect(warnings).toHaveLength(0);
    const sheet = document.sheets[0]!;
    const motor = findComponentByTagAndType(sheet, '-M', 'motor_3ph_3t');
    expect(motor).toBeDefined();

    // Verify graphic text annotations were imported
    const texts = sheet.annotations
      .filter((a) => a.kind === 'text')
      .map((a) => a.text);
    expect(texts).toContain('FUERZA');
    expect(texts).toContain('MANDO');

    let state = createInitialRuntimeState(sheet);
    // Close all manual disconnectors (-F)
    let res = stepSimulation(sheet, state, {
      actions: [{ type: 'SET_BREAKER_CLOSED', tag: '-F', closed: true }],
    });
    state = res.state;
    expect(res.status).toBe('RUNNING');
    expect(res.components.get(motor!.id)?.motor).toEqual({
      state: 'STOPPED',
      mode: 'NONE',
    });

    // Press MAR1 -> KM1 seals in, motor runs CW
    res = stepSimulation(sheet, state, { pressedTags: ['MAR1'] });
    state = res.state;
    res = stepSimulation(sheet, state);
    state = res.state;
    expect(res.components.get(motor!.id)?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });

    // Press MAR2 while running CW -> electrical interlock prevents short circuit
    res = stepSimulation(sheet, state, { pressedTags: ['MAR2'] });
    state = res.state;
    expect(res.status).toBe('RUNNING');
    expect(res.components.get(motor!.id)?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });

    // Press stop -S -> motor stops
    res = stepSimulation(sheet, state, { pressedTags: ['-S'] });
    state = res.state;
    expect(res.components.get(motor!.id)?.motor).toEqual({
      state: 'STOPPED',
      mode: 'NONE',
    });

    // Press MAR2 -> KM2 seals in, motor runs CCW
    res = stepSimulation(sheet, state, { pressedTags: ['MAR2'] });
    state = res.state;
    res = stepSimulation(sheet, state);
    state = res.state;
    expect(res.components.get(motor!.id)?.motor).toEqual({
      state: 'RUNNING_CCW',
      mode: 'DIRECT',
    });
  });

  it('imports TON timers and 6-terminal Star-Delta motors preserving native CADe_SIMU A4 zones and pin compensation', () => {
    // 1. TON timer fixture (llenado-tanque-ton.cad) — A4 Landscape matching CADe_SIMU zones (L1 in A1, N in A4)
    const tonBytes = readFixtureBytes('tests/io/fixtures/llenado-tanque-ton.cad');
    const tonRes = importFromCad(tonBytes, { fileName: 'llenado-tanque-ton.cad' });
    const tonSheet = tonRes.document.sheets[0]!;
    expect(tonSheet.sheetFormat).toBe('A4_LANDSCAPE');
    const t1Coil = findComponentByTagAndType(tonSheet, 'T1', 'coil_ton');
    expect(t1Coil).toBeDefined();
    expect(t1Coil?.props['delaySec']).toBe(2);

    const l1Supply = tonSheet.components.find((c) => c.type === 'supply_l1');
    const nSupply = tonSheet.components.find((c) => c.type === 'supply_n');
    expect(l1Supply).toBeDefined();
    expect(nSupply).toBeDefined();
    expect(getSheetZone(l1Supply!.position, tonSheet.sheetFormat)).toBe('A1');
    expect(getSheetZone(nSupply!.position, tonSheet.sheetFormat)).toBe('A4');

    // 2. 6-terminal Star-Delta fixture (estrella-triangulo-6t.cad, fmt=1 A4 Landscape with un-truncated EOF tail)
    const ydBytes = readFixtureBytes('tests/io/fixtures/estrella-triangulo-6t.cad');
    const ydRes = importFromCad(ydBytes, { fileName: 'estrella-triangulo-6t.cad' });
    const ydSheet = ydRes.document.sheets[0]!;
    // With ISO 5457 1 mm = 4 u. (1190×840) A4 Landscape, CADe_SIMU A4 sheets fit natively without A3 promotion
    expect(ydSheet.sheetFormat).toBe('A4_LANDSCAPE');
    const m6 = ydSheet.components.find((c) => c.type === 'motor_3ph_6t');
    expect(m6).toBeDefined();

    // Verify all 6 winding terminals (U1,V1,W1,W2,U2,V2) of the 6t motor touch imported/bridged wires
    const spec6 = getComponentSpec('motor_3ph_6t')!;
    const worldPins = getComponentWorldPins(m6!, spec6.pins);
    for (const pinId of ['U1', 'V1', 'W1', 'W2', 'U2', 'V2']) {
      const pin = worldPins.find((p) => p.pinId === pinId)!;
      const connected = ydSheet.wires.some(
        (w) =>
          (w.x1 === pin.x && w.y1 === pin.y) ||
          (w.x2 === pin.x && w.y2 === pin.y) ||
          (w.y1 === w.y2 &&
            pin.y === w.y1 &&
            pin.x >= Math.min(w.x1, w.x2) &&
            pin.x <= Math.max(w.x1, w.x2)) ||
          (w.x1 === w.x2 &&
            pin.x === w.x1 &&
            pin.y >= Math.min(w.y1, w.y2) &&
            pin.y <= Math.max(w.y1, w.y2))
      );
      expect(connected).toBe(true);
    }
  });

  it('emits explicit warnings without silent data loss on unsupported Phase 7–10 symbols, diagonal wires, and multi-sheet docs', () => {
    const mixedBytes = readFixtureBytes(
      'tests/io/fixtures/dosificadora-logo-pneumatics.cad'
    );
    const { document, warnings } = importFromCad(mixedBytes, {
      fileName: 'dosificadora-logo-pneumatics.cad',
    });

    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings.some((w) => w.code === 'UNSUPPORTED_SYMBOL' && w.message.includes('10202'))).toBe(true);
    expect(warnings.some((w) => w.code === 'UNSUPPORTED_SYMBOL' && w.message.includes('10501'))).toBe(true);
    expect(warnings.some((w) => w.code === 'UNSUPPORTED_SYMBOL' && w.message.includes('Ladder'))).toBe(true);

    // Electrical parts (DC supplies, solenoid coils Y1..Y3, pilot lamps) are still imported
    const sheet = document.sheets[0]!;
    expect(sheet.components.some((c) => c.type === 'supply_dc_pos')).toBe(true);
    expect(sheet.components.some((c) => c.type === 'coil_solenoid')).toBe(true);
    expect(sheet.components.some((c) => c.type === 'pilot_lamp')).toBe(true);

    // Synthetic diagonal wire orthogonalization warning
    const diagCad =
      'CADe_SIMU*0*4000##########*0*0*0*0*0*0*0*0*30*30*60*60*0*0*0*0*0*0*0*0*0*0*0#$$$*1*1*1*2*4*0*1*0*0*279*210&&&*           *           *           *           *                         *Diag                     *22-Dec-2026*1          *1          *diag.cad             *1*1*1*1*1*1*1*1*1*1*1*1*1*1***$$$&&&';
    const diagRes = importFromCad(diagCad, { fileName: 'diag.cad' });
    expect(
      diagRes.warnings.some((w) => w.code === 'DIAGONAL_WIRE_ORTHOGONALIZED')
    ).toBe(true);
    expect(diagRes.document.sheets[0]!.wires.length).toBe(2);

    // Multi-sheet export truncation warning
    const multiDoc: NeoCadeDocument = {
      ...document,
      sheets: [
        document.sheets[0]!,
        { ...document.sheets[0]!, id: 'sheet-2', name: 'Hoja 2' },
      ],
    };
    const multiExport = exportToCad(multiDoc);
    expect(
      multiExport.warnings.some((w) => w.code === 'MULTISHEET_TRUNCATED')
    ).toBe(true);
  });

  it('preserves full simulation fidelity across NeoCade -> .cad -> NeoCade round-trip for all 3 reference circuits', () => {
    // 1. Direct Start
    const directOrig = loadNeoCadeFixture(
      'tests/circuits/fixtures/01-direct-start.neocade.json'
    );
    const directCad = exportToCad(directOrig);
    expect(directCad.warnings).toHaveLength(0);
    const directRt = importFromCad(directCad.bytes, {
      fileName: '01-direct-start.cad',
    });
    expect(directRt.warnings).toHaveLength(0);
    const ds = directRt.document.sheets[0]!;
    const dsMotor = findComponentByTagAndType(ds, '-M1', 'motor_3ph_3t')!;
    let state = createInitialRuntimeState(ds);
    let res = stepSimulation(ds, state, {
      actions: [
        { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
        { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
      ],
    });
    state = res.state;
    res = stepSimulation(ds, state, { pressedTags: ['-S1'] });
    state = res.state;
    res = stepSimulation(ds, state);
    state = res.state;
    expect(res.components.get(dsMotor.id)?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });

    // 2. Reversing Starter
    const revOrig = loadNeoCadeFixture(
      'tests/circuits/fixtures/02-reversing-starter.neocade.json'
    );
    const revCad = exportToCad(revOrig);
    expect(revCad.warnings).toHaveLength(0);
    const revRt = importFromCad(revCad.bytes, {
      fileName: '02-reversing-starter.cad',
    });
    const rs = revRt.document.sheets[0]!;
    const rsMotor = findComponentByTagAndType(rs, '-M1', 'motor_3ph_3t')!;
    state = createInitialRuntimeState(rs);
    res = stepSimulation(rs, state, {
      actions: [
        { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
        { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
      ],
    });
    state = res.state;
    res = stepSimulation(rs, state, { pressedTags: ['-S2'] });
    state = res.state;
    res = stepSimulation(rs, state);
    state = res.state;
    expect(res.components.get(rsMotor.id)?.motor).toEqual({
      state: 'RUNNING_CCW',
      mode: 'DIRECT',
    });

    // 3. Star-Delta Starter (Y -> Δ after 5 s)
    const ydOrig = loadNeoCadeFixture(
      'tests/circuits/fixtures/03-star-delta.neocade.json'
    );
    const ydCad = exportToCad(ydOrig);
    expect(ydCad.warnings).toHaveLength(0);
    const ydRt = importFromCad(ydCad.bytes, {
      fileName: '03-star-delta.cad',
    });
    const yds = ydRt.document.sheets[0]!;
    const ydMotor = findComponentByTagAndType(yds, '-M1', 'motor_3ph_6t')!;
    state = createInitialRuntimeState(yds);
    res = stepSimulation(yds, state, {
      actions: [
        { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
        { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
      ],
    });
    state = res.state;
    res = stepSimulation(yds, state, { pressedTags: ['-S1'] });
    state = res.state;
    res = stepSimulation(yds, state);
    state = res.state;
    expect(res.components.get(ydMotor.id)?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'STAR',
    });

    // Advance 5100 ms -> transitions cleanly to DELTA
    res = stepSimulation(yds, state, { dtMs: 5100 });
    state = res.state;
    expect(res.status).toBe('RUNNING');
    expect(res.components.get(ydMotor.id)?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DELTA',
    });
  });

  it('ignores CADe_SIMU v4 internal 20000#XXX sentinel and simulates 01-motor-arranque-directo.cad with zero warnings', () => {
    const bytes = readFixtureBytes(
      'ejemplos_cadesimu/01-motor-arranque-directo.cad'
    );
    const { document, warnings } = importFromCad(bytes, {
      fileName: '01-motor-arranque-directo.cad',
    });

    expect(warnings).toHaveLength(0);
    const sheet = document.sheets[0]!;
    expect(sheet.components).toHaveLength(15);
    expect(findComponentByTagAndType(sheet, '-Q1', 'motor_breaker_3p')).toBeDefined();
    expect(findComponentByTagAndType(sheet, '-Q1', 'motor_breaker_1p')).toBeDefined();

    const motor = findComponentByTagAndType(sheet, '-M', 'motor_3ph_3t')!;
    const lampRun = findComponentByTagAndType(sheet, '-H1', 'pilot_lamp')!;
    const lampFault = findComponentByTagAndType(sheet, '-H2', 'pilot_lamp')!;

    let state = createInitialRuntimeState(sheet);
    let res = stepSimulation(sheet, state, {
      actions: [{ type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true }],
    });
    state = res.state;
    expect(res.components.get(motor.id)?.motor?.state).toBe('STOPPED');

    // Press -S1 -> latches -K1, starts -M, turns on -H1
    res = stepSimulation(sheet, state, { pressedTags: ['-S1'] });
    state = res.state;
    res = stepSimulation(sheet, state);
    state = res.state;
    expect(res.components.get(motor.id)?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });
    expect(res.components.get(lampRun.id)?.energized).toBe(true);
    expect(res.components.get(lampFault.id)?.energized).toBe(false);

    // Trip thermal relay -F1 -> stops -M, turns off -H1, turns on -H2
    res = stepSimulation(sheet, state, {
      actions: [{ type: 'TRIP_THERMAL', tag: '-F1' }],
    });
    state = res.state;
    expect(res.components.get(motor.id)?.motor?.state).toBe('STOPPED');
    expect(res.components.get(lampRun.id)?.energized).toBe(false);
    expect(res.components.get(lampFault.id)?.energized).toBe(true);
  });

  it('maintains a consistent, unique 180-symbol bidirectional CADe_SIMU catalog map', () => {
    const seenCodes = new Set<number>();
    for (const desc of CAD_SYMBOL_DESCRIPTORS) {
      expect(seenCodes.has(desc.cadTypeCode)).toBe(false);
      seenCodes.add(desc.cadTypeCode);

      const spec = getComponentSpec(desc.neoType);
      expect(spec).toBeDefined();
      expect(isOnGrid(desc.anchorOffset.dx)).toBe(true);
      expect(isOnGrid(desc.anchorOffset.dy)).toBe(true);

      const validPinIds = new Set(spec!.pins.map((p) => p.id));
      for (const pinId of Object.keys(desc.cadPinsInSteps)) {
        expect(validPinIds.has(pinId)).toBe(true);
      }
    }

    // Verified critical CADe_SIMU category mappings
    expect(getDescriptorByCadCode(5005)?.neoType).toBe('fuse_disconnector_1p');
    expect(getDescriptorByCadCode(5009)?.neoType).toBe('fuse_disconnector_3p_n');
    expect(getDescriptorByCadCode(6000)?.neoType).toBe('mcb_1p');
    expect(getDescriptorByCadCode(6003)?.neoType).toBe('mcb_3p');
    expect(getDescriptorByCadCode(6005)?.neoType).toBe('rcd_2p');
    expect(getDescriptorByCadCode(6006)?.neoType).toBe('rcd_4p');
    expect(getDescriptorByCadCode(6008)?.neoType).toBe('motor_breaker_2p');
    expect(getDescriptorByCadCode(6009)?.neoType).toBe('motor_breaker_3p');
    expect(getDescriptorByCadCode(6010)?.neoType).toBe('motor_breaker_1p');
    expect(getDescriptorByCadCode(6012)?.neoType).toBe('motor_breaker_4p');
    expect(getDescriptorByCadCode(6013)?.neoType).toBe('spd_1p_n');
    expect(getDescriptorByCadCode(6014)?.neoType).toBe('spd_3p_n');
    expect(getDescriptorByCadCode(2000)?.neoType).toBe('contactor_2p');
    expect(getDescriptorByCadCode(2007)?.neoType).toBe('switch_rotary_1p');
    expect(getDescriptorByCadCode(2008)?.neoType).toBe('contactor_3p_arc');
    expect(getDescriptorByCadCode(8003)?.neoType).toBe('pushbutton_changeover');
    expect(getDescriptorByCadCode(8005)?.neoType).toBe('emergency_stop_nc');
    expect(getDescriptorByCadCode(8008)?.neoType).toBe('selector_no');
    expect(getDescriptorByCadCode(8012)?.neoType).toBe('limit_switch_no');
    expect(getDescriptorByCadCode(1002)?.neoType).toBe('motor_1ph');
    expect(getDescriptorByCadCode(1003)?.neoType).toBe('motor_3ph_dahlander');
    expect(getDescriptorByCadCode(4012)?.neoType).toBe('terminal_block');
    expect(getDescriptorByCadCode(4013)?.neoType).toBe('net_link_out');
  });

  it('imports, simulates full 3-motor Star-Delta sequence, and exports split pin wires for 12-secuencia-tres-motores.cad', () => {
    const bytes = readFixtureBytes(
      'ejemplos_cadesimu/12-secuencia-tres-motores.cad'
    );
    const { document, warnings } = importFromCad(bytes, {
      fileName: '12-secuencia-tres-motores.cad',
    });
    expect(warnings).toHaveLength(0);

    // Export back to .cad and verify wire passing through KM3 pin 5 (75,81) is split
    const exported = exportToCad(document);
    expect(exported.warnings).toHaveLength(0);
    expect(exported.rawCad).toContain('*75*66*75*81*');
    expect(exported.rawCad).toContain('*75*81*75*87*');
    expect(exported.rawCad).not.toContain('*75*66*75*87*');

    const roundTripped = importFromCad(exported.bytes, {
      fileName: '12-secuencia-tres-motores-rt.cad',
    });
    expect(roundTripped.warnings).toHaveLength(0);

    for (const sheet of [document.sheets[0]!, roundTripped.document.sheets[0]!]) {
      const m1 = findComponentByTagAndType(sheet, 'M1', 'motor_3ph_6t')!;
      const m2 = findComponentByTagAndType(sheet, 'M2', 'motor_3ph_6t')!;
      const m3 = findComponentByTagAndType(sheet, 'M3', 'motor_3ph_6t')!;
      const fuses = sheet.components.filter(
        (c) => c.type === 'fuse_3p' || c.type === 'fuse_1p'
      );

      let state = createInitialRuntimeState(sheet);
      let res = stepSimulation(sheet, state);
      state = res.state;
      expect(res.status).toBe('RUNNING');

      // Press & release S1 -> M1 starts in STAR (KT1 NC left -> KM2, KT1 NO right -> KM3 open)
      res = stepSimulation(sheet, state, { pressedTags: ['S1'] });
      state = res.state;
      res = stepSimulation(sheet, state);
      state = res.state;
      expect(res.components.get(m1.id)?.motor).toEqual({
        state: 'RUNNING_CW',
        mode: 'STAR',
      });
      expect(res.components.get(m2.id)?.motor?.state).toBe('STOPPED');
      expect(res.components.get(m3.id)?.motor?.state).toBe('STOPPED');

      // +3.1s -> M1 DELTA
      res = stepSimulation(sheet, state, { dtMs: 3100 });
      state = res.state;
      expect(res.components.get(m1.id)?.motor).toEqual({
        state: 'RUNNING_CW',
        mode: 'DELTA',
      });

      // +3.1s -> M2 STAR, +3.1s -> M2 DELTA
      res = stepSimulation(sheet, state, { dtMs: 3100 });
      state = res.state;
      expect(res.components.get(m2.id)?.motor).toEqual({
        state: 'RUNNING_CW',
        mode: 'STAR',
      });
      res = stepSimulation(sheet, state, { dtMs: 3100 });
      state = res.state;
      expect(res.components.get(m2.id)?.motor).toEqual({
        state: 'RUNNING_CW',
        mode: 'DELTA',
      });

      // +3.1s -> M3 STAR, +3.1s -> M3 DELTA (all 3 running in DELTA)
      res = stepSimulation(sheet, state, { dtMs: 3100 });
      state = res.state;
      expect(res.components.get(m3.id)?.motor).toEqual({
        state: 'RUNNING_CW',
        mode: 'STAR',
      });
      res = stepSimulation(sheet, state, { dtMs: 3100 });
      state = res.state;
      expect(res.components.get(m1.id)?.motor).toEqual({
        state: 'RUNNING_CW',
        mode: 'DELTA',
      });
      expect(res.components.get(m2.id)?.motor).toEqual({
        state: 'RUNNING_CW',
        mode: 'DELTA',
      });
      expect(res.components.get(m3.id)?.motor).toEqual({
        state: 'RUNNING_CW',
        mode: 'DELTA',
      });

      // No fuses blown throughout the entire sequence
      for (const f of fuses) {
        expect(res.components.get(f.id)?.blownPoles ?? []).toHaveLength(0);
      }

      // Press S0 -> all 3 motors stop cleanly
      res = stepSimulation(sheet, state, { pressedTags: ['S0'] });
      state = res.state;
      res = stepSimulation(sheet, state);
      state = res.state;
      expect(res.components.get(m1.id)?.motor?.state).toBe('STOPPED');
      expect(res.components.get(m2.id)?.motor?.state).toBe('STOPPED');
      expect(res.components.get(m3.id)?.motor?.state).toBe('STOPPED');
    }
  });
});
