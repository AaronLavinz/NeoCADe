import { describe, expect, it } from 'vitest';
import {
  createInitialRuntimeState,
  lintComponentTags,
  normalizeTag,
  stepSimulation,
  type DomainModule,
} from '../../src/engine';
import type { SheetDocument } from '../../src/model';

describe('Tag Normalization, Didactic Linting & SignalBus Coupling', () => {
  it('normalizes IEC 81346 tags consistently', () => {
    expect(normalizeTag('-KM1')).toBe('KM1');
    expect(normalizeTag('  km1 ')).toBe('KM1');
    expect(normalizeTag('=S1')).toBe('S1');
    expect(normalizeTag('+Q2')).toBe('Q2');
  });

  it('emits DUPLICATE_COIL_TAG and ORPHAN_CONTACT_TAG warnings without blocking simulation', () => {
    const warnings = lintComponentTags([
      {
        id: 'c1',
        type: 'coil_contactor',
        tag: '-KM1',
        position: { x: 40, y: 40 },
        rotation: 0,
        mirrorX: false,
        props: {},
      },
      {
        id: 'c2',
        type: 'coil_contactor',
        tag: 'km1',
        position: { x: 100, y: 40 },
        rotation: 0,
        mirrorX: false,
        props: {},
      },
      {
        id: 'c3',
        type: 'contact_no',
        tag: '-KM9',
        position: { x: 160, y: 40 },
        rotation: 0,
        mirrorX: false,
        props: {},
      },
    ]);

    expect(warnings.some((w) => w.code === 'DUPLICATE_COIL_TAG' && w.tag === 'KM1')).toBe(true);
    expect(warnings.some((w) => w.code === 'ORPHAN_CONTACT_TAG' && w.tag === 'KM9')).toBe(true);
  });

  it('couples multi-chamber pushbuttons sharing the same normalized tag', () => {
    const sheet: SheetDocument = {
      id: 'multi-pb',
      name: 'MultiPB',
      sheetFormat: 'A4_LANDSCAPE',
      showGrid: true,
      titleBlock: {
        drawnBy: '',
        checkedBy: '',
        date: '',
        checkedDate: '',
        firm: '',
        checkedFirm: '',
        entity: '',
        title: 'Multi PB',
        fileName: 'mpb.neocade.json',
        sheetNumber: '1 de 1',
      },
      components: [
        { id: 'l1', type: 'supply_l1', tag: 'L1', position: { x: 40, y: 20 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'n', type: 'supply_n', tag: 'N', position: { x: 40, y: 180 }, rotation: 0, mirrorX: false, props: {} },
        { id: 's1-no', type: 'pushbutton_no', tag: '-S1', position: { x: 40, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'h1', type: 'pilot_lamp', tag: '-H1', position: { x: 40, y: 120 }, rotation: 0, mirrorX: false, props: {} },
        { id: 's1-nc', type: 'pushbutton_nc', tag: 'S1', position: { x: 100, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'h2', type: 'pilot_lamp', tag: '-H2', position: { x: 100, y: 120 }, rotation: 0, mirrorX: false, props: {} },
      ],
      wires: [
        { id: 'w1', x1: 40, y1: 20, x2: 100, y2: 20, style: 'PHASE' },
        { id: 'w2', x1: 40, y1: 20, x2: 40, y2: 40, style: 'PHASE' },
        { id: 'w3', x1: 100, y1: 20, x2: 100, y2: 40, style: 'PHASE' },
        { id: 'w4', x1: 40, y1: 80, x2: 40, y2: 100, style: 'PHASE' },
        { id: 'w5', x1: 100, y1: 80, x2: 100, y2: 100, style: 'PHASE' },
        { id: 'w6', x1: 40, y1: 140, x2: 40, y2: 180, style: 'NEUTRAL' },
        { id: 'w7', x1: 100, y1: 140, x2: 100, y2: 180, style: 'NEUTRAL' },
        { id: 'w8', x1: 40, y1: 180, x2: 100, y2: 180, style: 'NEUTRAL' },
      ],
      junctions: [],
      annotations: [],
    };

    // Unpressed: H1 off, H2 on
    let res = stepSimulation(sheet, createInitialRuntimeState(sheet));
    expect(res.components.get('h1')?.energized).toBe(false);
    expect(res.components.get('h2')?.energized).toBe(true);

    // Press only s1-no by componentId -> BOTH s1-no and s1-nc actuate together!
    res = stepSimulation(sheet, res.state, { pressedComponentIds: ['s1-no'] });
    expect(res.components.get('h1')?.energized).toBe(true);
    expect(res.components.get('h2')?.energized).toBe(false);
  });

  it('couples electrical coils with external DomainModule via SignalBus', () => {
    const sheet: SheetDocument = {
      id: 'bus-test',
      name: 'Bus',
      sheetFormat: 'A4_LANDSCAPE',
      showGrid: true,
      titleBlock: {
        drawnBy: '',
        checkedBy: '',
        date: '',
        checkedDate: '',
        firm: '',
        checkedFirm: '',
        entity: '',
        title: 'Bus Test',
        fileName: 'bus.neocade.json',
        sheetNumber: '1 de 1',
      },
      components: [
        { id: 'l1', type: 'supply_l1', tag: 'L1', position: { x: 40, y: 20 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'n', type: 'supply_n', tag: 'N', position: { x: 40, y: 120 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'y1', type: 'coil_contactor', tag: '-Y1', position: { x: 40, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'sq1', type: 'limit_switch_no', tag: '-SQ1', position: { x: 100, y: 60 }, rotation: 0, mirrorX: false, props: {} },
      ],
      wires: [
        { id: 'w1', x1: 40, y1: 20, x2: 40, y2: 40, style: 'PHASE' },
        { id: 'w2', x1: 40, y1: 80, x2: 40, y2: 120, style: 'NEUTRAL' },
      ],
      junctions: [],
      annotations: [],
    };

    const mockPneumaticDomain: DomainModule<number> = {
      id: 'mock-pneumatic',
      createInitialState: () => 0,
      step(pos, bus, dtMs) {
        const nextPos = bus.getBoolean('Y1') ? Math.min(100, pos + dtMs) : 0;
        bus.setSignal('SQ1', nextPos >= 100);
        return nextPos;
      },
    };

    let state = createInitialRuntimeState(sheet, [mockPneumaticDomain]);
    // Step 1: Y1 energizes, domain extends cylinder to 100 and sets SQ1=true on SignalBus
    let res = stepSimulation(sheet, state, {
      dtMs: 100,
      domainModules: [mockPneumaticDomain],
    });
    state = res.state;
    expect(state.signalBus.getBoolean('Y1')).toBe(true);
    expect(state.signalBus.getBoolean('SQ1')).toBe(true);

    // Step 2: electrical limit switch -SQ1 closes in response to SignalBus!
    res = stepSimulation(sheet, state, {
      dtMs: 50,
      domainModules: [mockPneumaticDomain],
    });
    expect(res.components.get('sq1')?.contactClosed).toEqual([true]);
  });

  it('couples breakers sharing the same normalized tag and drives auxiliary NO/NC contacts', () => {
    const sheet: SheetDocument = {
      id: 'breaker-coupling',
      name: 'BreakerCoupling',
      sheetFormat: 'A4_LANDSCAPE',
      showGrid: true,
      titleBlock: {
        drawnBy: '',
        checkedBy: '',
        date: '',
        checkedDate: '',
        firm: '',
        checkedFirm: '',
        entity: '',
        title: 'Breaker Coupling',
        fileName: 'bc.neocade.json',
        sheetNumber: '1 de 1',
      },
      components: [
        { id: 'l1', type: 'supply_l1', tag: 'L1', position: { x: 40, y: 20 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'n', type: 'supply_n', tag: 'N', position: { x: 40, y: 180 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'qm1-3p', type: 'motor_breaker_3p', tag: '-QM1', position: { x: 200, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'qm1-1p', type: 'motor_breaker_1p', tag: 'QM1', position: { x: 40, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'qm1-no', type: 'contact_no', tag: 'qm1', position: { x: 100, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'qm1-nc', type: 'contact_nc', tag: '-QM1', position: { x: 140, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'h1', type: 'pilot_lamp', tag: '-H1', position: { x: 40, y: 120 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'h2', type: 'pilot_lamp', tag: '-H2', position: { x: 100, y: 120 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'h3', type: 'pilot_lamp', tag: '-H3', position: { x: 140, y: 120 }, rotation: 0, mirrorX: false, props: {} },
      ],
      wires: [
        { id: 'w1', x1: 40, y1: 20, x2: 140, y2: 20, style: 'PHASE' },
        { id: 'w2', x1: 40, y1: 20, x2: 40, y2: 40, style: 'PHASE' },
        { id: 'w3', x1: 100, y1: 20, x2: 100, y2: 40, style: 'PHASE' },
        { id: 'w4', x1: 140, y1: 20, x2: 140, y2: 40, style: 'PHASE' },
        { id: 'w5', x1: 40, y1: 80, x2: 40, y2: 100, style: 'PHASE' },
        { id: 'w6', x1: 100, y1: 80, x2: 100, y2: 100, style: 'PHASE' },
        { id: 'w7', x1: 140, y1: 80, x2: 140, y2: 100, style: 'PHASE' },
        { id: 'w8', x1: 40, y1: 140, x2: 40, y2: 180, style: 'NEUTRAL' },
        { id: 'w9', x1: 100, y1: 140, x2: 100, y2: 180, style: 'NEUTRAL' },
        { id: 'w10', x1: 140, y1: 140, x2: 140, y2: 180, style: 'NEUTRAL' },
        { id: 'w11', x1: 40, y1: 180, x2: 140, y2: 180, style: 'NEUTRAL' },
      ],
      junctions: [],
      annotations: [],
    };

    // No false ORPHAN_CONTACT_TAG warning for auxiliary contacts driven by -QM1
    const lintWarnings = lintComponentTags(sheet.components);
    expect(lintWarnings.some((w) => w.code === 'ORPHAN_CONTACT_TAG' && w.tag === 'QM1')).toBe(false);

    // Initially open: H1 off, H2 (NO) off, H3 (NC) on
    let res = stepSimulation(sheet, createInitialRuntimeState(sheet));
    expect(res.components.get('qm1-3p')?.closed).toBe(false);
    expect(res.components.get('qm1-1p')?.closed).toBe(false);
    expect(res.components.get('qm1-no')?.contactClosed).toEqual([false]);
    expect(res.components.get('qm1-nc')?.contactClosed).toEqual([true]);
    expect(res.components.get('h1')?.energized).toBe(false);
    expect(res.components.get('h2')?.energized).toBe(false);
    expect(res.components.get('h3')?.energized).toBe(true);

    // Toggle only qm1-3p by componentId -> qm1-1p, qm1-no, and qm1-nc all switch together
    res = stepSimulation(sheet, res.state, {
      actions: [{ type: 'TOGGLE_BREAKER', componentId: 'qm1-3p' }],
    });
    expect(res.components.get('qm1-3p')?.closed).toBe(true);
    expect(res.components.get('qm1-1p')?.closed).toBe(true);
    expect(res.components.get('qm1-no')?.contactClosed).toEqual([true]);
    expect(res.components.get('qm1-nc')?.contactClosed).toEqual([false]);
    expect(res.components.get('h1')?.energized).toBe(true);
    expect(res.components.get('h2')?.energized).toBe(true);
    expect(res.components.get('h3')?.energized).toBe(false);

    // Toggle back via qm1-1p -> all return to open
    res = stepSimulation(sheet, res.state, {
      actions: [{ type: 'TOGGLE_BREAKER', componentId: 'qm1-1p' }],
    });
    expect(res.components.get('qm1-3p')?.closed).toBe(false);
    expect(res.components.get('qm1-1p')?.closed).toBe(false);
    expect(res.components.get('qm1-no')?.contactClosed).toEqual([false]);
    expect(res.components.get('qm1-nc')?.contactClosed).toEqual([true]);
  });

  it('trips sibling breakers and opens auxiliary contacts on short circuit', () => {
    const sheet: SheetDocument = {
      id: 'breaker-sc-coupling',
      name: 'BreakerScCoupling',
      sheetFormat: 'A4_LANDSCAPE',
      showGrid: true,
      titleBlock: {
        drawnBy: '',
        checkedBy: '',
        date: '',
        checkedDate: '',
        firm: '',
        checkedFirm: '',
        entity: '',
        title: 'Breaker SC Coupling',
        fileName: 'bsc.neocade.json',
        sheetNumber: '1 de 1',
      },
      components: [
        { id: 'l1', type: 'supply_l1', tag: 'L1', position: { x: 40, y: 20 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'n', type: 'supply_n', tag: 'N', position: { x: 40, y: 120 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'q1-main', type: 'mcb_1p', tag: '-Q1', position: { x: 40, y: 60 }, rotation: 0, mirrorX: false, props: { initialClosed: true } },
        { id: 'q1-aux', type: 'mcb_1p', tag: 'Q1', position: { x: 120, y: 60 }, rotation: 0, mirrorX: false, props: { initialClosed: true } },
        { id: 'q1-no', type: 'contact_no', tag: '-Q1', position: { x: 180, y: 60 }, rotation: 0, mirrorX: false, props: {} },
      ],
      wires: [
        { id: 'w1', x1: 40, y1: 20, x2: 40, y2: 40, style: 'PHASE' },
        { id: 'w2', x1: 40, y1: 80, x2: 40, y2: 120, style: 'PHASE' },
      ],
      junctions: [],
      annotations: [],
    };

    const res = stepSimulation(sheet, createInitialRuntimeState(sheet));
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('q1-main')?.tripped).toBe(true);
    expect(res.components.get('q1-main')?.closed).toBe(false);
    expect(res.components.get('q1-aux')?.tripped).toBe(true);
    expect(res.components.get('q1-aux')?.closed).toBe(false);
    expect(res.components.get('q1-no')?.contactClosed).toEqual([false]);
  });
});
