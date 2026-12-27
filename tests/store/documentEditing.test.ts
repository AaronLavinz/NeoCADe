import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_UNDO_HISTORY, useDocumentStore } from '../../src/store/documentStore';
import { useUiStore } from '../../src/store/uiStore';
import {
  buildClipboardPayload,
  parseClipboardPayload,
} from '../../src/store/clipboard';
import {
  copySelection,
  duplicateSelection,
  pasteFromClipboard,
} from '../../src/store/editActions';
import { getComponentSpec } from '../../src/model/componentSpecs';
import { getComponentWorldPins, isOnGrid } from '../../src/model/grid';
import { GRID_STEP } from '../../src/model/types';

describe('Phase 3 document editing, transactional undo/redo, and smart clipboard', () => {
  beforeEach(() => {
    useDocumentStore.getState().newDocument();
    useUiStore.getState().clearSelection();
    useUiStore.getState().setClipboard(null);
  });

  it('ACCEPTANCE #1: dragging 15 components and cables across the sheet records EXACTLY 1 Undo step', () => {
    const doc = useDocumentStore.getState();

    // Place 15 components + 10 connecting wires
    const ids: string[] = [];
    for (let i = 0; i < 15; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const comp = doc.addComponent('coil_contactor', {
        x: 100 + col * 80,
        y: 100 + row * 100,
      });
      expect(comp).not.toBeNull();
      ids.push(comp!.id);
    }

    for (let i = 0; i < 10; i++) {
      doc.addWires(
        [{ x1: 100 + i * 20, y1: 420, x2: 100 + i * 20, y2: 480 }],
        'PHASE'
      );
    }

    const beforeSheet = useDocumentStore.getState().getActiveSheet();
    const allIds = [
      ...beforeSheet.components.map((c) => c.id),
      ...beforeSheet.wires.map((w) => w.id),
    ];
    expect(beforeSheet.components).toHaveLength(15);
    expect(beforeSheet.wires).toHaveLength(10);

    const beforePositions = beforeSheet.components.map((c) => ({ ...c.position }));
    const beforeWires = beforeSheet.wires.map((w) => ({
      x1: w.x1,
      y1: w.y1,
      x2: w.x2,
      y2: w.y2,
    }));
    const pastBeforeDrag = useDocumentStore.getState().past.length;

    // Simulate a multi-frame pointer drag across 12 pointermove increments
    useDocumentStore.getState().beginTransaction();
    for (let step = 0; step < 12; step++) {
      useDocumentStore
        .getState()
        .moveElements(allIds, GRID_STEP, GRID_STEP * 2, { draft: true });
    }
    // During drag, past has not grown yet
    expect(useDocumentStore.getState().past.length).toBe(pastBeforeDrag);

    // Pointer up commits transaction -> EXACTLY 1 undo step
    useDocumentStore.getState().commitTransaction();
    expect(useDocumentStore.getState().past.length).toBe(pastBeforeDrag + 1);

    // Verify all 15 components moved by (+120, +240)
    const afterDrag = useDocumentStore.getState().getActiveSheet();
    afterDrag.components.forEach((c, idx) => {
      expect(c.position).toEqual({
        x: beforePositions[idx]!.x + 120,
        y: beforePositions[idx]!.y + 240,
      });
    });

    // Single Ctrl+Z reverts ALL 15 components and 10 wires back to exact original coordinates
    useDocumentStore.getState().undo();
    const afterUndo = useDocumentStore.getState().getActiveSheet();
    afterUndo.components.forEach((c, idx) => {
      expect(c.position).toEqual(beforePositions[idx]);
    });
    afterUndo.wires.forEach((w, idx) => {
      expect({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2 }).toEqual(beforeWires[idx]);
    });

    // Single Ctrl+Y reapplies the entire drag
    useDocumentStore.getState().redo();
    const afterRedo = useDocumentStore.getState().getActiveSheet();
    afterRedo.components.forEach((c, idx) => {
      expect(c.position).toEqual({
        x: beforePositions[idx]!.x + 120,
        y: beforePositions[idx]!.y + 240,
      });
    });

    // Cancelling an in-flight transaction (Esc mid-drag) restores pre-drag state and adds 0 history
    const pastBeforeCancel = useDocumentStore.getState().past.length;
    useDocumentStore.getState().beginTransaction();
    useDocumentStore.getState().moveElements(allIds, 50, 50, { draft: true });
    useDocumentStore.getState().cancelTransaction();
    expect(useDocumentStore.getState().past.length).toBe(pastBeforeCancel);
    expect(useDocumentStore.getState().getActiveSheet().components[0]?.position).toEqual({
      x: beforePositions[0]!.x + 120,
      y: beforePositions[0]!.y + 240,
    });
  });

  it('ACCEPTANCE #2: duplicating a subcircuit preserves all internal grid connections and smart-renames coils + coupled contacts', () => {
    const doc = useDocumentStore.getState();

    // Build a classic self-latching branch: pushbutton -S1 + contact -KM1 + coil -KM1 + contactor -KM1
    const s1 = doc.addComponent('pushbutton_no', { x: 140, y: 120 })!;
    const km1Contact = doc.addComponent('contact_no', { x: 200, y: 120 })!;
    const km1Coil = doc.addComponent('coil_contactor', { x: 140, y: 200 })!;
    const km1Power = doc.addComponent('contactor_3p', { x: 60, y: 160 })!;

    expect(s1.tag).toBe('-S1');
    expect(km1Contact.tag).toBe('-KM1');
    expect(km1Coil.tag).toBe('-KM1');
    expect(km1Power.tag).toBe('-KM1');

    // Connect S1 bottom pin (140, 140) to KM1 coil A1 (140, 180) and branch to km1Contact bottom pin (200, 140)
    doc.addWires(
      [
        { x1: 140, y1: 140, x2: 140, y2: 180 },
        { x1: 140, y1: 160, x2: 200, y2: 160 },
        { x1: 200, y1: 140, x2: 200, y2: 160 },
      ],
      'PHASE'
    );
    doc.toggleJunction({ x: 140, y: 160 });

    const originalSheet = useDocumentStore.getState().getActiveSheet();
    const originalIds = [
      ...originalSheet.components.map((c) => c.id),
      ...originalSheet.wires.map((w) => w.id),
      ...originalSheet.junctions.map((j) => j.id),
    ];

    useUiStore.getState().setSelectedIds(originalIds);
    const duplicated = duplicateSelection();
    expect(duplicated).toBe(true);

    const nextSheet = useDocumentStore.getState().getActiveSheet();
    const selectedSet = new Set(useUiStore.getState().selectedIds);

    const dupComponents = nextSheet.components.filter((c) => selectedSet.has(c.id));
    const dupWires = nextSheet.wires.filter((w) => selectedSet.has(w.id));
    const dupJunctions = nextSheet.junctions.filter((j) => selectedSet.has(j.id));

    expect(dupComponents).toHaveLength(4);
    expect(dupWires).toHaveLength(originalSheet.wires.length);
    expect(dupJunctions).toHaveLength(originalSheet.junctions.length);

    // Smart auto-renaming on Ctrl+D: coil, its slaves in the block, AND independent components increment!
    const dupCoil = dupComponents.find((c) => c.type === 'coil_contactor')!;
    const dupContact = dupComponents.find((c) => c.type === 'contact_no')!;
    const dupPower = dupComponents.find((c) => c.type === 'contactor_3p')!;
    const dupS1 = dupComponents.find((c) => c.type === 'pushbutton_no')!;

    expect(dupCoil.tag).toBe('-KM2');
    expect(dupContact.tag).toBe('-KM2');
    expect(dupPower.tag).toBe('-KM2');
    expect(dupS1.tag).toBe('-S2');

    // Original block tags are untouched
    expect(nextSheet.components.find((c) => c.id === km1Coil.id)?.tag).toBe('-KM1');
    expect(nextSheet.components.find((c) => c.id === km1Contact.id)?.tag).toBe('-KM1');

    // Verify exact internal connection alignment on the integer grid (+20, +20 offset)
    const dupCoilPins = getComponentWorldPins(
      dupCoil,
      getComponentSpec('coil_contactor')!.pins
    );
    const dupA1 = dupCoilPins.find((p) => p.pinId === 'A1')!;
    const dupS1Pins = getComponentWorldPins(
      dupS1,
      getComponentSpec('pushbutton_no')!.pins
    );
    const dupS1Out = dupS1Pins.find((p) => p.pinId === '4')!;

    expect(isOnGrid(dupA1.x, GRID_STEP)).toBe(true);
    expect(isOnGrid(dupA1.y, GRID_STEP)).toBe(true);

    // The duplicated vertical wire connects dupS1Out directly to dupA1
    const verticalConnectingWire = dupWires.find(
      (w) =>
        w.x1 === dupS1Out.x &&
        w.x2 === dupA1.x &&
        Math.min(w.y1, w.y2) === dupS1Out.y &&
        Math.max(w.y1, w.y2) === dupA1.y
    );
    expect(verticalConnectingWire).toBeDefined();

    // The duplicated junction still lies on the duplicated vertical wire
    expect(dupJunctions[0]).toMatchObject({
      x: dupS1Out.x,
      y: dupS1Out.y + 20,
    });
  });

  it('copies and pastes verbatim without renaming any tags (Ctrl+C / Ctrl+V)', async () => {
    const doc = useDocumentStore.getState();
    const coil = doc.addComponent('coil_contactor', { x: 100, y: 100 })!;
    const contact = doc.addComponent('contact_no', { x: 160, y: 100 })!;
    const motor = doc.addComponent('motor_3ph_3t', { x: 220, y: 100 })!;
    const btn = doc.addComponent('pushbutton_no', { x: 280, y: 100 })!;

    useUiStore.getState().setSelectedIds([coil.id, contact.id, motor.id, btn.id]);
    expect(copySelection()).toBe(true);
    expect(await pasteFromClipboard()).toBe(true);

    const sheet = useDocumentStore.getState().getActiveSheet();
    const pastedIds = new Set(useUiStore.getState().selectedIds);
    const pasted = sheet.components.filter((c) => pastedIds.has(c.id));

    expect(pasted).toHaveLength(4);
    expect(pasted.find((c) => c.type === 'coil_contactor')?.tag).toBe('-KM1');
    expect(pasted.find((c) => c.type === 'contact_no')?.tag).toBe('-KM1');
    expect(pasted.find((c) => c.type === 'motor_3ph_3t')?.tag).toBe('-M1');
    expect(pasted.find((c) => c.type === 'pushbutton_no')?.tag).toBe('-S1');
  });

  it('applies family-scoped smart auto-renaming on Ctrl+D for all component types', () => {
    const doc = useDocumentStore.getState();

    // 1. Thermal relay + thermal contact duplicated together both become -F2
    const f1 = doc.addComponent('thermal_relay_3p', { x: 100, y: 100 })!;
    const f1Contact = doc.addComponent('contact_thermal_nc', { x: 160, y: 100 })!;
    useUiStore.getState().setSelectedIds([f1.id, f1Contact.id]);
    expect(duplicateSelection()).toBe(true);
    {
      const sheet = useDocumentStore.getState().getActiveSheet();
      const dupIds = new Set(useUiStore.getState().selectedIds);
      const dups = sheet.components.filter((c) => dupIds.has(c.id));
      expect(dups.find((c) => c.type === 'thermal_relay_3p')?.tag).toBe('-F2');
      expect(dups.find((c) => c.type === 'contact_thermal_nc')?.tag).toBe('-F2');
    }

    // 2. Motor breaker + thermal contact duplicated together both become -Q2
    const q1 = doc.addComponent('motor_breaker_3p', { x: 100, y: 200 })!;
    const q1Contact = doc.addComponent('contact_thermal_nc', { x: 160, y: 200 })!;
    doc.updateComponent(q1Contact.id, { tag: '-Q1' });
    useUiStore.getState().setSelectedIds([q1.id, q1Contact.id]);
    expect(duplicateSelection()).toBe(true);
    {
      const sheet = useDocumentStore.getState().getActiveSheet();
      const dupIds = new Set(useUiStore.getState().selectedIds);
      const dups = sheet.components.filter((c) => dupIds.has(c.id));
      expect(dups.find((c) => c.type === 'motor_breaker_3p')?.tag).toBe('-Q2');
      expect(dups.find((c) => c.type === 'contact_thermal_nc')?.tag).toBe('-Q2');
    }

    // 3. Standalone auxiliary contact keeps its tag; standalone power contactor scopes to contactor family
    doc.addComponent('coil_contactor', { x: 300, y: 100 }); // -KM1
    doc.addComponent('coil_contactor', { x: 340, y: 100 }); // -KM2
    const km1Power = doc.addComponent('contactor_3p', { x: 300, y: 200 })!; // -KM1
    const km1Aux = doc.addComponent('contact_no', { x: 360, y: 200 })!; // -KM1

    useUiStore.getState().setSelectedIds([km1Power.id]);
    expect(duplicateSelection()).toBe(true);
    {
      const sheet = useDocumentStore.getState().getActiveSheet();
      const dupId = useUiStore.getState().selectedIds[0]!;
      // Even though coils -KM1 and -KM2 exist, standalone power contactor gets -KM2 (matching coil -KM2)
      expect(sheet.components.find((c) => c.id === dupId)?.tag).toBe('-KM2');
    }

    useUiStore.getState().setSelectedIds([km1Aux.id]);
    expect(duplicateSelection()).toBe(true);
    {
      const sheet = useDocumentStore.getState().getActiveSheet();
      const dupId = useUiStore.getState().selectedIds[0]!;
      expect(sheet.components.find((c) => c.id === dupId)?.tag).toBe('-KM1');
    }

    // 4. Single-pole supplies stay fixed; multipole supply X0 increments to X1
    const l1 = doc.addComponent('supply_l1', { x: 40, y: 40 })!;
    const x0 = doc.addComponent('supply_3ph', { x: 100, y: 40 })!;
    useUiStore.getState().setSelectedIds([l1.id, x0.id]);
    expect(duplicateSelection()).toBe(true);
    {
      const sheet = useDocumentStore.getState().getActiveSheet();
      const dupIds = new Set(useUiStore.getState().selectedIds);
      const dups = sheet.components.filter((c) => dupIds.has(c.id));
      expect(dups.find((c) => c.type === 'supply_l1')?.tag).toBe('L1');
      expect(dups.find((c) => c.type === 'supply_3ph')?.tag).toBe('X1');
    }

    // 5. Gap filling (-S1 & -S3 -> -S2), custom numbered prefix (BOMBA1 -> BOMBA2), and non-numbered tag (BOMBA -> BOMBA)
    const s1 = doc.addComponent('pushbutton_no', { x: 40, y: 300 })!;
    const s3 = doc.addComponent('pushbutton_no', { x: 80, y: 300 })!;
    doc.updateComponent(s3.id, { tag: '-S3' });
    const mCustomNum = doc.addComponent('motor_3ph_3t', { x: 140, y: 300 })!;
    doc.updateComponent(mCustomNum.id, { tag: 'BOMBA1' });
    const mCustomPlain = doc.addComponent('motor_3ph_3t', { x: 220, y: 300 })!;
    doc.updateComponent(mCustomPlain.id, { tag: 'BOMBA' });

    useUiStore.getState().setSelectedIds([s1.id, mCustomNum.id, mCustomPlain.id]);
    expect(duplicateSelection()).toBe(true);
    {
      const sheet = useDocumentStore.getState().getActiveSheet();
      const dupIds = new Set(useUiStore.getState().selectedIds);
      const dups = sheet.components.filter((c) => dupIds.has(c.id));
      expect(dups.find((c) => c.type === 'pushbutton_no')?.tag).toBe('-S2');
      const dupMotors = dups.filter((c) => c.type === 'motor_3ph_3t').map((c) => c.tag);
      expect(dupMotors).toContain('BOMBA2');
      expect(dupMotors).toContain('BOMBA');
    }
  });

  it('auto-increments IEC tags on placement and preserves fixed supply labels', () => {
    const doc = useDocumentStore.getState();

    const l1a = doc.addComponent('supply_l1', { x: 40, y: 40 })!;
    const l1b = doc.addComponent('supply_l1', { x: 80, y: 40 })!;
    expect(l1a.tag).toBe('L1');
    expect(l1b.tag).toBe('L1');

    const f1 = doc.addComponent('mcb_3p', { x: 100, y: 100 })!;
    const f2 = doc.addComponent('mcb_1p', { x: 200, y: 100 })!;
    expect(f1.tag).toBe('-F1');
    expect(f2.tag).toBe('-F2');

    const q1 = doc.addComponent('motor_breaker_3p', { x: 100, y: 150 })!;
    const q2 = doc.addComponent('motor_breaker_1p', { x: 200, y: 150 })!;
    expect(q1.tag).toBe('-Q1');
    expect(q2.tag).toBe('-Q2');

    // Placing a contactor -KM1 and then a coil pairs the coil to -KM1; a second coil gets -KM2
    const km1Power = doc.addComponent('contactor_3p', { x: 100, y: 200 })!;
    const km1Coil = doc.addComponent('coil_contactor', { x: 300, y: 200 })!;
    const km2Coil = doc.addComponent('coil_contactor', { x: 360, y: 200 })!;
    expect(km1Power.tag).toBe('-KM1');
    expect(km1Coil.tag).toBe('-KM1');
    expect(km2Coil.tag).toBe('-KM2');
  });

  it('rotates components cleanly while keeping all pins on integer grid multiples', () => {
    const doc = useDocumentStore.getState();
    const comp = doc.addComponent('contactor_3p', { x: 200, y: 200 })!;
    const spec = getComponentSpec('contactor_3p')!;

    for (const expectedRot of [90, 180, 270, 0] as const) {
      doc.rotateComponents([comp.id], 90);
      const updated = useDocumentStore
        .getState()
        .getActiveSheet()
        .components.find((c) => c.id === comp.id)!;
      expect(updated.rotation).toBe(expectedRot);
      for (const pin of getComponentWorldPins(updated, spec.pins)) {
        expect(isOnGrid(pin.x, GRID_STEP)).toBe(true);
        expect(isOnGrid(pin.y, GRID_STEP)).toBe(true);
      }
    }
  });

  it('validates neocade/clipboard-v1 payloads strictly with Zod', () => {
    const doc = useDocumentStore.getState();
    const comp = doc.addComponent('coil_ton', { x: 120, y: 120 })!;
    const sheet = useDocumentStore.getState().getActiveSheet();
    const payload = buildClipboardPayload(sheet, new Set([comp.id]));

    const parsed = parseClipboardPayload(JSON.stringify(payload));
    expect(parsed).not.toBeNull();
    expect(parsed?.format).toBe('neocade/clipboard-v1');
    expect(parsed?.components[0]?.props['delaySec']).toBe(5);

    // Reject diagonal wire in clipboard payload
    const badPayload = {
      format: 'neocade/clipboard-v1',
      components: [],
      wires: [{ id: 'w1', x1: 10, y1: 10, x2: 20, y2: 20, style: 'PHASE' }],
      junctions: [],
      annotations: [],
    };
    expect(parseClipboardPayload(JSON.stringify(badPayload))).toBeNull();
    expect(parseClipboardPayload('not valid json')).toBeNull();
  });

  it('updates component properties atomically and enforces MAX_UNDO_HISTORY cap', () => {
    const doc = useDocumentStore.getState();
    const timer = doc.addComponent('coil_ton', { x: 160, y: 160 })!;
    doc.updateComponent(timer.id, {
      tag: '-KT2',
      rotation: 90,
      mirrorX: true,
      props: { delaySec: 12.5 },
    });

    const updated = useDocumentStore
      .getState()
      .getActiveSheet()
      .components.find((c) => c.id === timer.id)!;
    expect(updated.tag).toBe('-KT2');
    expect(updated.rotation).toBe(90);
    expect(updated.mirrorX).toBe(true);
    expect(updated.props['delaySec']).toBe(12.5);

    // Undo restores previous properties in 1 step
    useDocumentStore.getState().undo();
    const reverted = useDocumentStore
      .getState()
      .getActiveSheet()
      .components.find((c) => c.id === timer.id)!;
    expect(reverted.tag).toBe('-KT1');
    expect(reverted.rotation).toBe(0);
    expect(reverted.props['delaySec']).toBe(5);

    // History cap at MAX_UNDO_HISTORY (100)
    for (let i = 0; i < MAX_UNDO_HISTORY + 25; i++) {
      useDocumentStore.getState().moveElements([timer.id], GRID_STEP, 0);
    }
    expect(useDocumentStore.getState().past.length).toBe(MAX_UNDO_HISTORY);
  });

  it('sets grid visibility without polluting Undo/Redo history or triggering redundant state updates', () => {
    const store = useDocumentStore.getState();
    expect(store.getActiveSheet().showGrid).toBe(true);

    const initialDoc = useDocumentStore.getState().document;
    store.setShowGrid(true);
    expect(useDocumentStore.getState().document).toBe(initialDoc);

    store.setShowGrid(false);
    expect(useDocumentStore.getState().getActiveSheet().showGrid).toBe(false);
    expect(useDocumentStore.getState().past.length).toBe(0);

    store.setShowGrid(true);
    expect(useDocumentStore.getState().getActiveSheet().showGrid).toBe(true);
    expect(useDocumentStore.getState().past.length).toBe(0);
  });

  it('cycles grid styles (dots -> cross -> lines -> none -> dots) with toggleGrid without polluting Undo/Redo', () => {
    const store = useDocumentStore.getState();
    expect(store.getActiveSheet().showGrid).toBe(true);
    expect(store.getActiveSheet().gridStyle ?? 'dots').toBe('dots');

    // dots -> cross
    store.toggleGrid();
    expect(useDocumentStore.getState().getActiveSheet().showGrid).toBe(true);
    expect(useDocumentStore.getState().getActiveSheet().gridStyle).toBe('cross');

    // cross -> lines
    store.toggleGrid();
    expect(useDocumentStore.getState().getActiveSheet().showGrid).toBe(true);
    expect(useDocumentStore.getState().getActiveSheet().gridStyle).toBe('lines');

    // lines -> none
    store.toggleGrid();
    expect(useDocumentStore.getState().getActiveSheet().showGrid).toBe(false);

    // none -> dots
    store.toggleGrid();
    expect(useDocumentStore.getState().getActiveSheet().showGrid).toBe(true);
    expect(useDocumentStore.getState().getActiveSheet().gridStyle).toBe('dots');

    // setGridStyle activates grid and switches directly
    store.setShowGrid(false);
    store.setGridStyle('cross');
    expect(useDocumentStore.getState().getActiveSheet().showGrid).toBe(true);
    expect(useDocumentStore.getState().getActiveSheet().gridStyle).toBe('cross');

    // Redundant setGridStyle is a no-op
    const docBefore = useDocumentStore.getState().document;
    store.setGridStyle('cross');
    expect(useDocumentStore.getState().document).toBe(docBefore);

    expect(useDocumentStore.getState().past.length).toBe(0);
  });
});
