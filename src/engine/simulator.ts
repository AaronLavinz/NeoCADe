import {
  getComponentSpec,
  getFusiblePoleIndices,
  type ComponentInstance,
  type Potential,
  type PowerDriveKind,
  type SheetDocument,
} from '../model';
import { DisjointSetUnion } from './dsu';
import { isTwoTerminalLoadEnergized } from './evaluators/coilsAndLamps';
import {
  evaluateLinearActuator,
  evaluateMotor1Ph,
  evaluateMotor1PhCap,
  evaluateMotor2Speed,
  evaluateMotor3Ph3T,
  evaluateMotor3Ph6T,
  evaluateMotorDahlander,
  evaluateMotorDcPm,
  evaluateMotorDcShunt,
  evaluateMotorSteinmetz,
  evaluateMotorWoundRotor,
  type MotorEvaluation,
} from './evaluators/motors';
import {
  advanceThermalClock,
  createInitialThermalState,
  getThermalTripMs,
  hasThermalPhaseLoss,
  type ThermalRuntimeState,
} from './evaluators/thermals';
import {
  advanceTimerClock,
  applyTimerEnergization,
  createInitialTimerState,
  getTimerPresetMs,
  type TimerKind,
  type TimerRuntimeState,
} from './evaluators/timers';
import {
  resolveShortCircuits,
  type ZeroImpedanceEdge,
} from './faultProtection';
import {
  collectSourceInjections,
  detectShortCircuits,
  isAcPhase,
  propagatePotentials,
  type PotentialPair,
} from './potentials';
import { DefaultSignalBus, type DomainModule, type SignalBus } from './signalBus';
import {
  lintComponentTags,
  normalizeTag,
  type LintingWarning,
} from './tagNormalizer';
import {
  extractTopology,
  pinKey,
  type CircuitTopology,
} from './topology';

export const MAX_ITERATIONS = 32;

export interface ProtectionState {
  readonly closed: boolean;
  readonly tripped: boolean;
  readonly blownPoles: ReadonlySet<number>;
}

export interface ManualSwitchState {
  readonly actuated: boolean;
  readonly position3: -1 | 0 | 1;
}

export interface PowerDriveRuntimeState {
  readonly driveKind: PowerDriveKind;
  readonly direction: 'STOP' | 'FWD' | 'REV';
  readonly rampMs: number;
  readonly rampRatio: number;
  readonly nominalFreqHz: number;
  readonly outputFreqHz: number;
}

export type PhaseRelayStatus = 'OK' | 'SEQUENCE_FAULT' | 'PHASE_LOSS';

export interface DeviceRuntimeState {
  readonly protection?: ProtectionState;
  readonly manualSwitch?: ManualSwitchState;
  readonly timer?: TimerRuntimeState;
  readonly thermal?: ThermalRuntimeState;
  readonly thermalOverloaded?: boolean;
  readonly coilEnergized?: boolean;
  readonly impulseLatched?: boolean;
  readonly prevCoilEnergized?: boolean;
  readonly prevCountUpEnergized?: boolean;
  readonly prevCountDownEnergized?: boolean;
  readonly counterValue?: number;
  readonly counterPreset?: number;
  readonly electronicRelayMode?: 'OFF' | 'FWD' | 'REV';
  readonly converterActive?: boolean;
  readonly linearPosition?: number;
  readonly linearDirection?: 'STOP' | 'FWD' | 'REV';
  readonly drive?: PowerDriveRuntimeState;
  readonly phaseStatus?: PhaseRelayStatus;
}

export interface EngineRuntimeState {
  readonly timeMs: number;
  readonly devices: ReadonlyMap<string, DeviceRuntimeState>;
  readonly energizedCoilsByTag: ReadonlyMap<string, boolean>;
  readonly tonActiveByTag: ReadonlyMap<string, boolean>;
  readonly tofActiveByTag: ReadonlyMap<string, boolean>;
  readonly tonTofActiveByTag: ReadonlyMap<string, boolean>;
  readonly thermalTrippedByTag: ReadonlyMap<string, boolean>;
  readonly drivesByTag: ReadonlyMap<string, PowerDriveRuntimeState>;
  readonly signalBus: SignalBus;
  readonly domainStates: ReadonlyMap<string, unknown>;
}

export type SimulationAction =
  | {
      readonly type: 'SET_BREAKER_CLOSED';
      readonly componentId?: string;
      readonly tag?: string;
      readonly closed: boolean;
    }
  | {
      readonly type: 'TOGGLE_BREAKER';
      readonly componentId?: string;
      readonly tag?: string;
    }
  | {
      readonly type: 'RESET_TRIP';
      readonly componentId?: string;
      readonly tag?: string;
    }
  | {
      readonly type: 'TRIP_THERMAL';
      readonly componentId?: string;
      readonly tag?: string;
    }
  | {
      readonly type: 'RESET_THERMAL';
      readonly componentId?: string;
      readonly tag?: string;
    }
  | {
      readonly type: 'BLOW_FUSE_POLE';
      readonly componentId?: string;
      readonly tag?: string;
      readonly poleIndex: number;
    }
  | {
      readonly type: 'TOGGLE_FUSE_POLE';
      readonly componentId?: string;
      readonly tag?: string;
      readonly poleIndex: number;
    }
  | {
      readonly type: 'TOGGLE_FUSE_ALL';
      readonly componentId?: string;
      readonly tag?: string;
    }
  | {
      readonly type: 'SET_SWITCH_STATE';
      readonly componentId?: string;
      readonly tag?: string;
      readonly actuated?: boolean;
      readonly position3?: -1 | 0 | 1;
    }
  | {
      readonly type: 'TOGGLE_SWITCH';
      readonly componentId?: string;
      readonly tag?: string;
    }
  | {
      readonly type: 'RESET_COUNTER';
      readonly componentId?: string;
      readonly tag?: string;
    };

export interface SimulationInput {
  readonly dtMs?: number;
  readonly pressedComponentIds?: ReadonlySet<string> | readonly string[];
  readonly pressedTags?: ReadonlySet<string> | readonly string[];
  readonly actions?: readonly SimulationAction[];
  readonly domainModules?: readonly DomainModule[];
}

export interface DiagnosticEvent {
  readonly kind: 'PROTECTION_TRIPPED' | 'FAULT_STOP' | 'CHATTERING';
  readonly componentId?: string;
  readonly tag?: string;
  readonly faultPair?: PotentialPair;
  readonly message: string;
}

export interface ComponentSnapshot {
  readonly id: string;
  readonly type: string;
  readonly tag: string;
  readonly normalizedTag: string;
  readonly energized: boolean;
  readonly closed?: boolean;
  readonly tripped?: boolean;
  readonly blownPoles?: readonly number[];
  readonly actuated?: boolean;
  readonly position3?: -1 | 0 | 1;
  readonly counterValue?: number;
  readonly counterPreset?: number;
  readonly linearPosition?: number;
  readonly timer?: TimerRuntimeState;
  readonly thermal?: ThermalRuntimeState;
  readonly motor?: MotorEvaluation;
  readonly drive?: PowerDriveRuntimeState;
  readonly phaseStatus?: PhaseRelayStatus;
  readonly contactClosed?: readonly boolean[];
}

export interface SimulationStepResult {
  readonly status: 'RUNNING' | 'FAULT_STOP';
  readonly timeMs: number;
  readonly iterations: number;
  readonly chatteringTags: readonly string[];
  readonly faultNetIds: readonly number[];
  readonly faultPairs: readonly PotentialPair[];
  readonly diagnostics: readonly DiagnosticEvent[];
  readonly warnings: readonly LintingWarning[];
  readonly topology: CircuitTopology;
  readonly wirePotentials: ReadonlyMap<string, readonly Potential[]>;
  readonly wireFaulted: ReadonlySet<string>;
  readonly netPotentials: ReadonlyMap<number, readonly Potential[]>;
  readonly components: ReadonlyMap<string, ComponentSnapshot>;
  readonly state: EngineRuntimeState;
}

function getCounterPreset(
  props: Readonly<Record<string, string | number | boolean>>
): number {
  const raw = props['countPreset'];
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 1) {
    return Math.round(raw);
  }
  if (typeof raw === 'string') {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      return parsed;
    }
  }
  return 3;
}

function isTimerCoilKind(kind: string): kind is TimerKind {
  return (
    kind === 'ton' ||
    kind === 'tof' ||
    kind === 'ton_tof' ||
    kind === 'flasher' ||
    kind === 'pulse_gen' ||
    kind === 'time_switch'
  );
}

/**
 * Create the initial runtime state for a sheet before running the first simulation step.
 */
export function createInitialRuntimeState(
  sheet: SheetDocument,
  domainModules: readonly DomainModule[] = []
): EngineRuntimeState {
  const devices = new Map<string, DeviceRuntimeState>();

  for (const comp of sheet.components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      continue;
    }

    switch (spec.role.kind) {
      case 'protection': {
        const defaultClosed =
          typeof comp.props['initialClosed'] === 'boolean'
            ? comp.props['initialClosed']
            : !spec.role.manualSwitch;
        devices.set(comp.id, {
          protection: {
            closed: defaultClosed,
            tripped: false,
            blownPoles: new Set<number>(),
          },
        });
        break;
      }
      case 'thermal_relay': {
        devices.set(comp.id, {
          thermal: createInitialThermalState(getThermalTripMs(comp.props)),
          thermalOverloaded: false,
        });
        break;
      }
      case 'manual_switch': {
        const defaultActuated =
          typeof comp.props['initialActuated'] === 'boolean'
            ? comp.props['initialActuated']
            : false;
        const rawPos = comp.props['initialPosition3'];
        const fallbackPos: -1 | 0 | 1 =
          spec.role.threePositionMode === 'all_active' ? -1 : 0;
        const position3: -1 | 0 | 1 =
          rawPos === -1 || rawPos === 0 || rawPos === 1 ? rawPos : fallbackPos;
        devices.set(comp.id, {
          manualSwitch: {
            actuated: defaultActuated,
            position3,
          },
        });
        break;
      }
      case 'electronic_relay': {
        if (spec.role.relayKind === 'photo_barrier_3w') {
          devices.set(comp.id, {
            manualSwitch: { actuated: false, position3: 0 },
            electronicRelayMode: 'OFF',
          });
        } else {
          devices.set(comp.id, { electronicRelayMode: 'OFF' });
        }
        break;
      }
      case 'coil': {
        if (isTimerCoilKind(spec.role.coilKind)) {
          const fallbackSec =
            spec.role.coilKind === 'flasher' ||
            spec.role.coilKind === 'pulse_gen' ||
            spec.role.coilKind === 'time_switch'
              ? 1
              : 5;
          const presetMs = getTimerPresetMs(comp.props, 'delaySec', fallbackSec);
          const offPresetMs =
            comp.props['offDelaySec'] !== undefined
              ? getTimerPresetMs(comp.props, 'offDelaySec', fallbackSec)
              : presetMs;
          devices.set(comp.id, {
            coilEnergized: false,
            timer: createInitialTimerState(
              spec.role.coilKind,
              presetMs,
              offPresetMs
            ),
          });
        } else if (
          spec.role.coilKind === 'impulse' ||
          spec.role.coilKind === 'latching'
        ) {
          devices.set(comp.id, {
            coilEnergized: false,
            impulseLatched: false,
            prevCoilEnergized: false,
          });
        } else if (spec.role.coilKind === 'pulse_counter') {
          devices.set(comp.id, {
            coilEnergized: false,
            prevCoilEnergized: false,
            counterValue: 0,
            counterPreset: getCounterPreset(comp.props),
          });
        } else {
          devices.set(comp.id, { coilEnergized: false });
        }
        break;
      }
      case 'power_drive': {
        const rawRamp = comp.props['rampSec'];
        const rampSec =
          typeof rawRamp === 'number' && Number.isFinite(rawRamp) && rawRamp >= 0.1
            ? Math.min(60, rawRamp)
            : 3;
        const rawFreq = comp.props['freqHz'];
        const nominalFreqHz =
          typeof rawFreq === 'number' && Number.isFinite(rawFreq) && rawFreq >= 5
            ? Math.min(100, rawFreq)
            : 50;
        devices.set(comp.id, {
          drive: {
            driveKind: spec.role.driveKind,
            direction: 'STOP',
            rampMs: Math.round(rampSec * 1000),
            rampRatio: 0,
            nominalFreqHz,
            outputFreqHz: 0,
          },
        });
        break;
      }
      case 'phase_relay': {
        devices.set(comp.id, {
          phaseStatus: 'PHASE_LOSS',
        });
        break;
      }
      case 'motor': {
        if (spec.role.motorKind === 'linear_actuator') {
          devices.set(comp.id, {
            linearPosition: 0,
            linearDirection: 'STOP',
          });
        }
        break;
      }
      default:
        break;
    }
  }

  const domainStates = new Map<string, unknown>();
  for (const mod of domainModules) {
    domainStates.set(mod.id, mod.createInitialState());
  }

  return {
    timeMs: 0,
    devices,
    energizedCoilsByTag: new Map(),
    tonActiveByTag: new Map(),
    tofActiveByTag: new Map(),
    tonTofActiveByTag: new Map(),
    thermalTrippedByTag: new Map(),
    drivesByTag: new Map(),
    signalBus: new DefaultSignalBus(),
    domainStates,
  };
}

function matchesActionTarget(
  comp: ComponentInstance,
  action: { readonly componentId?: string; readonly tag?: string }
): boolean {
  if (action.componentId !== undefined) {
    return comp.id === action.componentId;
  }
  if (action.tag !== undefined) {
    return normalizeTag(comp.tag) === normalizeTag(action.tag);
  }
  return false;
}

function resolveActionTargets(
  sheet: SheetDocument,
  action: { readonly componentId?: string; readonly tag?: string },
  coupleByTag: boolean
): ComponentInstance[] {
  if (action.componentId !== undefined) {
    const primary = sheet.components.find((c) => c.id === action.componentId);
    if (!primary) {
      return [];
    }
    if (!coupleByTag) {
      return [primary];
    }
    const normTag = normalizeTag(primary.tag);
    if (!normTag) {
      return [primary];
    }
    const targets: ComponentInstance[] = [primary];
    for (const comp of sheet.components) {
      if (comp.id !== primary.id && normalizeTag(comp.tag) === normTag) {
        targets.push(comp);
      }
    }
    return targets;
  }
  if (action.tag !== undefined) {
    const normTarget = normalizeTag(action.tag);
    if (!normTarget) {
      return [];
    }
    return sheet.components.filter((c) => normalizeTag(c.tag) === normTarget);
  }
  return [];
}

function applyActions(
  sheet: SheetDocument,
  devices: Map<string, DeviceRuntimeState>,
  actions: readonly SimulationAction[]
): void {
  for (const action of actions) {
    const coupleByTag =
      action.type !== 'BLOW_FUSE_POLE' &&
      action.type !== 'TOGGLE_FUSE_POLE' &&
      action.type !== 'TOGGLE_FUSE_ALL';
    const targets = resolveActionTargets(sheet, action, coupleByTag);
    if (targets.length === 0) {
      continue;
    }

    if (action.type === 'TOGGLE_BREAKER') {
      const primaryProt = targets
        .map((c) => devices.get(c.id)?.protection)
        .find((p): p is ProtectionState => p !== undefined);
      if (!primaryProt) {
        continue;
      }
      const shouldReset = primaryProt.tripped;
      const nextClosed = shouldReset ? false : !primaryProt.closed;
      for (const comp of targets) {
        const existing = devices.get(comp.id);
        if (!existing?.protection) {
          continue;
        }
        if (shouldReset) {
          devices.set(comp.id, {
            ...existing,
            protection: {
              ...existing.protection,
              tripped: false,
              closed: false,
              blownPoles: new Set<number>(),
            },
          });
        } else {
          const canClose = !existing.protection.tripped;
          devices.set(comp.id, {
            ...existing,
            protection: {
              ...existing.protection,
              closed: nextClosed ? canClose : false,
            },
          });
        }
      }
      continue;
    }

    if (action.type === 'TOGGLE_SWITCH') {
      const primarySw = targets
        .map((c) => devices.get(c.id)?.manualSwitch)
        .find((m): m is ManualSwitchState => m !== undefined);
      if (!primarySw) {
        continue;
      }
      const nextActuated = !primarySw.actuated;
      for (const comp of targets) {
        const existing = devices.get(comp.id);
        if (!existing?.manualSwitch) {
          continue;
        }
        devices.set(comp.id, {
          ...existing,
          manualSwitch: {
            ...existing.manualSwitch,
            actuated: nextActuated,
          },
        });
      }
      continue;
    }

    for (const comp of targets) {
      const existing = devices.get(comp.id);
      if (!existing) {
        continue;
      }

      switch (action.type) {
        case 'SET_BREAKER_CLOSED': {
          if (existing.protection) {
            const canClose = !existing.protection.tripped;
            devices.set(comp.id, {
              ...existing,
              protection: {
                ...existing.protection,
                closed: action.closed ? canClose : false,
              },
            });
          }
          break;
        }
        case 'RESET_TRIP': {
          if (existing.protection) {
            devices.set(comp.id, {
              ...existing,
              protection: {
                ...existing.protection,
                tripped: false,
                blownPoles: new Set<number>(),
              },
            });
          }
          break;
        }
        case 'BLOW_FUSE_POLE': {
          if (existing.protection) {
            const nextBlown = new Set(existing.protection.blownPoles);
            nextBlown.add(action.poleIndex);
            devices.set(comp.id, {
              ...existing,
              protection: {
                ...existing.protection,
                blownPoles: nextBlown,
              },
            });
          }
          break;
        }
        case 'TOGGLE_FUSE_POLE': {
          if (existing.protection) {
            const compSpec = getComponentSpec(comp.type);
            const fusiblePoles = compSpec ? getFusiblePoleIndices(compSpec) : [0];
            if (!fusiblePoles.includes(action.poleIndex)) {
              break;
            }
            const nextBlown = new Set(existing.protection.blownPoles);
            if (existing.protection.tripped && nextBlown.size === 0) {
              for (const idx of fusiblePoles) {
                nextBlown.add(idx);
              }
            }
            if (nextBlown.has(action.poleIndex)) {
              nextBlown.delete(action.poleIndex);
            } else {
              nextBlown.add(action.poleIndex);
            }
            devices.set(comp.id, {
              ...existing,
              protection: {
                ...existing.protection,
                tripped: false,
                blownPoles: nextBlown,
              },
            });
          }
          break;
        }
        case 'TOGGLE_FUSE_ALL': {
          if (existing.protection) {
            const compSpec = getComponentSpec(comp.type);
            const fusiblePoles = compSpec ? getFusiblePoleIndices(compSpec) : [0];
            const allBlown =
              existing.protection.tripped ||
              (fusiblePoles.length > 0 &&
                fusiblePoles.every((idx) => existing.protection!.blownPoles.has(idx)));
            const nextBlown = allBlown
              ? new Set<number>()
              : new Set<number>(fusiblePoles);
            devices.set(comp.id, {
              ...existing,
              protection: {
                ...existing.protection,
                tripped: false,
                blownPoles: nextBlown,
              },
            });
          }
          break;
        }
        case 'TRIP_THERMAL': {
          if (existing.thermal) {
            devices.set(comp.id, {
              ...existing,
              thermal: {
                ...existing.thermal,
                tripped: true,
              },
            });
          } else if (existing.protection) {
            devices.set(comp.id, {
              ...existing,
              protection: {
                ...existing.protection,
                tripped: true,
                closed: false,
              },
            });
          }
          break;
        }
        case 'RESET_THERMAL': {
          if (existing.thermal) {
            devices.set(comp.id, {
              ...existing,
              thermal: {
                ...existing.thermal,
                tripped: false,
                overloadMs: 0,
              },
            });
          }
          break;
        }
        case 'SET_SWITCH_STATE': {
          if (existing.manualSwitch) {
            devices.set(comp.id, {
              ...existing,
              manualSwitch: {
                actuated:
                  action.actuated !== undefined
                    ? action.actuated
                    : existing.manualSwitch.actuated,
                position3:
                  action.position3 !== undefined
                    ? action.position3
                    : existing.manualSwitch.position3,
              },
            });
          }
          break;
        }
        case 'RESET_COUNTER': {
          if (existing.counterValue !== undefined) {
            devices.set(comp.id, {
              ...existing,
              counterValue: 0,
            });
          }
          break;
        }
      }
    }
  }
}

function toStringSet(
  input: ReadonlySet<string> | readonly string[] | undefined
): Set<string> {
  if (!input) {
    return new Set<string>();
  }
  return new Set(input);
}

function resolveMechanicalInterlocks(
  components: readonly ComponentInstance[]
): ReadonlyArray<readonly [string, string]> {
  const pairs: Array<readonly [string, string]> = [];
  const contactorCandidates = components.filter((c) => {
    const s = getComponentSpec(c.type);
    return (
      s?.role.kind === 'slave_contact' &&
      s.role.driver === 'coil' &&
      (c.type.startsWith('contactor_') || s.role.contacts.length >= 2)
    );
  });

  for (const comp of components) {
    const spec = getComponentSpec(comp.type);
    if (spec?.role.kind !== 'mechanical_interlock') {
      continue;
    }
    const parts = comp.tag
      .split(/[,/;|\s]+/)
      .map((t) => normalizeTag(t))
      .filter((t) => t.length > 0);
    if (parts.length >= 2 && parts[0] && parts[1] && parts[0] !== parts[1]) {
      pairs.push([parts[0], parts[1]]);
      continue;
    }

    // Spatial fallback: nearest contactors immediately left and right
    let leftBest: { tag: string; dist: number } | null = null;
    let rightBest: { tag: string; dist: number } | null = null;
    for (const cand of contactorCandidates) {
      if (Math.abs(cand.position.y - comp.position.y) > 40) {
        continue;
      }
      const dx = cand.position.x - comp.position.x;
      const nTag = normalizeTag(cand.tag);
      if (!nTag) {
        continue;
      }
      if (dx < 0 && (!leftBest || -dx < leftBest.dist)) {
        leftBest = { tag: nTag, dist: -dx };
      } else if (dx > 0 && (!rightBest || dx < rightBest.dist)) {
        rightBest = { tag: nTag, dist: dx };
      }
    }
    if (leftBest && rightBest && leftBest.tag !== rightBest.tag) {
      pairs.push([leftBest.tag, rightBest.tag]);
    }
  }
  return pairs;
}

function hasAllThreeAcPhases(
  p1: ReadonlySet<Potential> | undefined,
  p2: ReadonlySet<Potential> | undefined,
  p3: ReadonlySet<Potential> | undefined
): boolean {
  const eval3 = evaluateMotor3Ph3T(p1, p2, p3);
  return eval3.state === 'RUNNING_CW' || eval3.state === 'RUNNING_CCW';
}

function hasDcLoadEnergized(
  netA: number | undefined,
  netB: number | undefined,
  potA: ReadonlySet<Potential> | undefined,
  potB: ReadonlySet<Potential> | undefined
): boolean {
  if (netA === undefined || netB === undefined || netA === netB || !potA || !potB) {
    return false;
  }
  return (
    (potA.has('DC_POS') && potB.has('DC_NEG')) ||
    (potA.has('DC_NEG') && potB.has('DC_POS'))
  );
}

function injectPotentialOnPin(
  compId: string,
  pinId: string,
  pot: Potential,
  topology: CircuitTopology,
  dsu: DisjointSetUnion,
  netPotentials: Map<number, Set<Potential>>
): boolean {
  const vid = topology.pinToVertex.get(pinKey(compId, pinId));
  if (vid === undefined) {
    return false;
  }
  const netId = dsu.find(vid);
  let set = netPotentials.get(netId);
  if (!set) {
    set = new Set<Potential>();
    netPotentials.set(netId, set);
  }
  if (set.has(pot)) {
    return false;
  }
  set.add(pot);
  return true;
}

/**
 * Execute one deterministic simulation step over `sheet` from `prevState` with `input`.
 * Pure function: does not mutate `sheet` or `prevState`.
 */
export function stepSimulation(
  sheet: SheetDocument,
  prevState: EngineRuntimeState,
  input: SimulationInput = {}
): SimulationStepResult {
  const dtMs = input.dtMs ?? 0;
  const nextTimeMs = prevState.timeMs + dtMs;

  // Phase A: Topological extraction over integer grid
  const topology = extractTopology(sheet);
  const warnings = lintComponentTags(sheet.components);
  const sourceInjections = collectSourceInjections(sheet.components, topology);
  const interlockPairs = resolveMechanicalInterlocks(sheet.components);

  // Clone mutable working copy of device states
  const devices = new Map<string, DeviceRuntimeState>();
  const baseInit = createInitialRuntimeState(sheet, input.domainModules);
  for (const comp of sheet.components) {
    const existing = prevState.devices.get(comp.id) ?? baseInit.devices.get(comp.id);
    if (existing) {
      devices.set(comp.id, existing);
    }
  }

  // Apply discrete user actions
  if (input.actions && input.actions.length > 0) {
    applyActions(sheet, devices, input.actions);
  }

  // Build normalized pressed tags set (coupling multi-chamber pushbuttons & pushbutton_pad by tag)
  const pressedIds = toStringSet(input.pressedComponentIds);
  const pressedNormalizedTags = new Set<string>();
  if (input.pressedTags) {
    for (const raw of input.pressedTags) {
      const norm = normalizeTag(raw);
      if (norm) {
        pressedNormalizedTags.add(norm);
      }
    }
  }
  for (const comp of sheet.components) {
    if (pressedIds.has(comp.id)) {
      const norm = normalizeTag(comp.tag);
      if (norm) {
        pressedNormalizedTags.add(norm);
      }
    }
  }

  const signalBus = prevState.signalBus.clone();

  // Phase B: Advance timers, drives, linear actuators, and thermal accumulators by dtMs
  const tonActiveByTag = new Map<string, boolean>();
  const tofActiveByTag = new Map<string, boolean>();
  const tonTofActiveByTag = new Map<string, boolean>();
  const thermalTrippedByTag = new Map<string, boolean>();
  const drivesByTag = new Map<string, PowerDriveRuntimeState>(
    prevState.drivesByTag
  );

  for (const comp of sheet.components) {
    const spec = getComponentSpec(comp.type);
    const dev = devices.get(comp.id);
    if (!spec || !dev) {
      continue;
    }

    const normTag = normalizeTag(comp.tag);

    if (spec.role.kind === 'coil' && dev.timer) {
      const advanced = advanceTimerClock(dev.timer, dtMs);
      devices.set(comp.id, { ...dev, timer: advanced });
      if (normTag) {
        if (
          (advanced.kind === 'ton' ||
            advanced.kind === 'flasher' ||
            advanced.kind === 'pulse_gen' ||
            advanced.kind === 'time_switch') &&
          advanced.timedActive
        ) {
          tonActiveByTag.set(normTag, true);
        } else if (advanced.kind === 'tof' && advanced.timedActive) {
          tofActiveByTag.set(normTag, true);
        } else if (advanced.kind === 'ton_tof' && advanced.timedActive) {
          tonTofActiveByTag.set(normTag, true);
        }
      }
    } else if (spec.role.kind === 'power_drive' && dev.drive) {
      const active = dev.drive.direction !== 'STOP';
      const stepDelta = dev.drive.rampMs > 0 ? dtMs / dev.drive.rampMs : 1;
      const nextRatio = active
        ? Math.min(1, dev.drive.rampRatio + stepDelta)
        : Math.max(0, dev.drive.rampRatio - stepDelta);
      const nextDrive: PowerDriveRuntimeState = {
        ...dev.drive,
        rampRatio: nextRatio,
        outputFreqHz: Number((dev.drive.nominalFreqHz * nextRatio).toFixed(1)),
      };
      devices.set(comp.id, { ...dev, drive: nextDrive });
      if (normTag && spec.role.fwdPin) {
        drivesByTag.set(normTag, nextDrive);
      }
    } else if (spec.role.kind === 'thermal_relay' && dev.thermal) {
      const advanced = advanceThermalClock(
        dev.thermal,
        dev.thermalOverloaded ?? false,
        dtMs
      );
      devices.set(comp.id, { ...dev, thermal: advanced });
      if (normTag && advanced.tripped) {
        thermalTrippedByTag.set(normTag, true);
      }
    } else if (
      spec.role.kind === 'protection' &&
      spec.role.drivesThermalContacts &&
      dev.protection?.tripped &&
      normTag
    ) {
      thermalTrippedByTag.set(normTag, true);
    } else if (
      spec.role.kind === 'motor' &&
      spec.role.motorKind === 'linear_actuator'
    ) {
      const strokeMs = Math.max(200, getTimerPresetMs(comp.props, 'delaySec', 3));
      const curPos = dev.linearPosition ?? 0;
      const dir = dev.linearDirection ?? 'STOP';
      const delta = dir === 'FWD' ? dtMs / strokeMs : dir === 'REV' ? -dtMs / strokeMs : 0;
      const nextPos = Math.max(0, Math.min(1, curPos + delta));
      devices.set(comp.id, { ...dev, linearPosition: nextPos });
      const rawStartTag = comp.props['limitStartTag'];
      const rawEndTag = comp.props['limitEndTag'];
      if (typeof rawStartTag === 'string' && normalizeTag(rawStartTag)) {
        signalBus.setSignal(normalizeTag(rawStartTag), nextPos <= 0.05);
      }
      if (typeof rawEndTag === 'string' && normalizeTag(rawEndTag)) {
        signalBus.setSignal(normalizeTag(rawEndTag), nextPos >= 0.95);
      }
    }
  }

  // Pre-filter active master devices once before the fixed-point loop
  const coilSpecs: Array<{
    readonly comp: ComponentInstance;
    readonly role: Extract<NonNullable<ReturnType<typeof getComponentSpec>>['role'], { kind: 'coil' }>;
  }> = [];
  const phaseRelaySpecs: Array<{
    readonly comp: ComponentInstance;
    readonly role: Extract<NonNullable<ReturnType<typeof getComponentSpec>>['role'], { kind: 'phase_relay' }>;
  }> = [];
  const powerDriveSpecs: Array<{
    readonly comp: ComponentInstance;
    readonly role: Extract<NonNullable<ReturnType<typeof getComponentSpec>>['role'], { kind: 'power_drive' }>;
  }> = [];
  const electronicRelaySpecs: Array<{
    readonly comp: ComponentInstance;
    readonly role: Extract<NonNullable<ReturnType<typeof getComponentSpec>>['role'], { kind: 'electronic_relay' }>;
  }> = [];
  const converterSpecs: Array<{
    readonly comp: ComponentInstance;
    readonly role: Extract<NonNullable<ReturnType<typeof getComponentSpec>>['role'], { kind: 'power_converter' }>;
  }> = [];
  const diodeSpecs: Array<{
    readonly comp: ComponentInstance;
    readonly role: Extract<NonNullable<ReturnType<typeof getComponentSpec>>['role'], { kind: 'diode' }>;
  }> = [];
  const netLinkVerticesByTag = new Map<string, number[]>();
  const ownedCoilTags = new Set<string>();
  const ownedProtectionTags = new Set<string>();

  for (const comp of sheet.components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      continue;
    }
    const norm = normalizeTag(comp.tag);
    if (spec.role.kind === 'coil') {
      coilSpecs.push({ comp, role: spec.role });
      if (norm) ownedCoilTags.add(norm);
    } else if (spec.role.kind === 'phase_relay') {
      phaseRelaySpecs.push({ comp, role: spec.role });
      if (norm) ownedCoilTags.add(norm);
    } else if (spec.role.kind === 'power_drive') {
      powerDriveSpecs.push({ comp, role: spec.role });
    } else if (spec.role.kind === 'electronic_relay') {
      electronicRelaySpecs.push({ comp, role: spec.role });
      if (
        norm &&
        (spec.role.relayKind === 'integrated_spst' ||
          spec.role.relayKind === 'integrated_spdt')
      ) {
        ownedCoilTags.add(norm);
      }
    } else if (spec.role.kind === 'protection' && spec.role.manualSwitch) {
      if (norm) ownedProtectionTags.add(norm);
    } else if (spec.role.kind === 'power_converter') {
      converterSpecs.push({ comp, role: spec.role });
    } else if (spec.role.kind === 'diode') {
      diodeSpecs.push({ comp, role: spec.role });
    } else if (spec.role.kind === 'net_link' && norm) {
      const vid = topology.pinToVertex.get(pinKey(comp.id, spec.role.pin));
      if (vid !== undefined) {
        const list = netLinkVerticesByTag.get(norm) ?? [];
        list.push(vid);
        netLinkVerticesByTag.set(norm, list);
      }
    }
  }

  // Initialize coil energization map from previous step
  const energizedCoilsByTag = new Map<string, boolean>(
    prevState.energizedCoilsByTag
  );

  const diagnostics: DiagnosticEvent[] = [];

  let status: 'RUNNING' | 'FAULT_STOP' = 'RUNNING';
  let faultNetIds: number[] = [];
  let faultPairs: PotentialPair[] = [];
  let iterations = 0;
  let lastDsu = new DisjointSetUnion(topology.vertices.length);
  let lastNetPotentials = new Map<number, Set<Potential>>();
  let lastClosedProtectionByTag = new Map<string, boolean>();
  const lastContactClosedByComp = new Map<string, boolean[]>();
  const changedTagsPerIter: Set<string>[] = [];

  // Phase C: Fixed-point relaxation loop (max 32 iterations)
  for (let iter = 1; iter <= MAX_ITERATIONS; iter++) {
    iterations = iter;
    const dsu = new DisjointSetUnion(topology.vertices.length);
    const edges: ZeroImpedanceEdge[] = [];

    // 1. Add all wire sub-segments (Z = 0)
    for (const seg of topology.subSegments) {
      dsu.union(seg.u, seg.v);
      edges.push({ u: seg.u, v: seg.v });
    }

    // 1b. Union matching net_link connectors (Conexión de salida <-> Conexión de entrada)
    for (const vids of netLinkVerticesByTag.values()) {
      const first = vids[0];
      if (first !== undefined && vids.length > 1) {
        for (let i = 1; i < vids.length; i++) {
          const v = vids[i]!;
          dsu.union(first, v);
          edges.push({ u: first, v });
        }
      }
    }

    // 1c. Snapshot closed manual protection devices by tag so auxiliary contacts follow breakers
    const closedProtectionByTag = new Map<string, boolean>();
    for (const comp of sheet.components) {
      const spec = getComponentSpec(comp.type);
      if (spec?.role.kind === 'protection' && spec.role.manualSwitch) {
        const normTag = normalizeTag(comp.tag);
        const prot = devices.get(comp.id)?.protection;
        if (normTag && prot && prot.closed && !prot.tripped) {
          closedProtectionByTag.set(normTag, true);
        }
      }
    }
    lastClosedProtectionByTag = closedProtectionByTag;

    // 2. Add closed zero-impedance component branches (NEVER loads!)
    lastContactClosedByComp.clear();
    for (const comp of sheet.components) {
      const spec = getComponentSpec(comp.type);
      if (!spec) {
        continue;
      }
      const normTag = normalizeTag(comp.tag);
      const dev = devices.get(comp.id);

      switch (spec.role.kind) {
        case 'protection': {
          const prot = dev?.protection;
          const isClosed = prot ? prot.closed && !prot.tripped : false;
          const poleStates: boolean[] = [];

          for (let pIdx = 0; pIdx < spec.role.poles.length; pIdx++) {
            const pole = spec.role.poles[pIdx]!;
            const poleOpen = !isClosed || (prot?.blownPoles.has(pIdx) ?? false);
            poleStates.push(!poleOpen);
            if (!poleOpen) {
              const u = topology.pinToVertex.get(pinKey(comp.id, pole[0]));
              const v = topology.pinToVertex.get(pinKey(comp.id, pole[1]));
              if (u !== undefined && v !== undefined) {
                dsu.union(u, v);
                edges.push({
                  u,
                  v,
                  protection: {
                    componentId: comp.id,
                    tag: comp.tag,
                    poleIndex: pIdx,
                    protectionType: spec.role.protectionType,
                    independentPoles: spec.role.independentPoles ?? false,
                  },
                });
              }
            }
          }
          lastContactClosedByComp.set(comp.id, poleStates);
          break;
        }

        case 'thermal_relay': {
          const poleStates: boolean[] = [];
          for (const pole of spec.role.poles) {
            poleStates.push(true);
            const u = topology.pinToVertex.get(pinKey(comp.id, pole[0]));
            const v = topology.pinToVertex.get(pinKey(comp.id, pole[1]));
            if (u !== undefined && v !== undefined) {
              dsu.union(u, v);
              edges.push({ u, v });
            }
          }
          lastContactClosedByComp.set(comp.id, poleStates);
          break;
        }

        case 'passthrough': {
          for (const pair of spec.role.pairs) {
            const u = topology.pinToVertex.get(pinKey(comp.id, pair[0]));
            const v = topology.pinToVertex.get(pinKey(comp.id, pair[1]));
            if (u !== undefined && v !== undefined) {
              dsu.union(u, v);
              edges.push({ u, v });
            }
          }
          break;
        }

        case 'manual_switch': {
          const ms = dev?.manualSwitch;
          const isActuated = spec.role.momentary
            ? pressedIds.has(comp.id) ||
              (normTag !== '' && pressedNormalizedTags.has(normTag)) ||
              (normTag !== '' && signalBus.getBoolean(normTag))
            : (ms?.actuated ?? false) ||
              (normTag !== '' && signalBus.getBoolean(normTag));

          const contactStates: boolean[] = [];
          for (const c of spec.role.contacts) {
            let closed: boolean;
            if (spec.role.threePosition && c.activePosition !== undefined) {
              const fallbackPos =
                spec.role.threePositionMode === 'all_active' ? -1 : 0;
              closed = (ms?.position3 ?? fallbackPos) === c.activePosition;
            } else {
              closed = c.normallyClosed ? !isActuated : isActuated;
            }
            contactStates.push(closed);
            if (closed) {
              const u = topology.pinToVertex.get(pinKey(comp.id, c.pinA));
              const v = topology.pinToVertex.get(pinKey(comp.id, c.pinB));
              if (u !== undefined && v !== undefined) {
                dsu.union(u, v);
                edges.push({ u, v });
              }
            }
          }
          lastContactClosedByComp.set(comp.id, contactStates);
          break;
        }

        case 'slave_contact': {
          let driven = false;
          if (normTag) {
            switch (spec.role.driver) {
              case 'coil':
                driven = ownedCoilTags.has(normTag)
                  ? (energizedCoilsByTag.get(normTag) ?? false)
                  : ownedProtectionTags.has(normTag)
                    ? (closedProtectionByTag.get(normTag) ?? false)
                    : signalBus.getBoolean(normTag);
                break;
              case 'ton':
                driven = tonActiveByTag.get(normTag) ?? false;
                break;
              case 'tof':
                driven = tofActiveByTag.get(normTag) ?? false;
                break;
              case 'ton_tof':
                driven =
                  (tonTofActiveByTag.get(normTag) ?? false) ||
                  (tonActiveByTag.get(normTag) ?? false) ||
                  (tofActiveByTag.get(normTag) ?? false);
                break;
              case 'thermal':
                driven = thermalTrippedByTag.get(normTag) ?? false;
                break;
            }
          }

          const contactStates: boolean[] = [];
          for (const c of spec.role.contacts) {
            const closed = c.normallyClosed ? !driven : driven;
            contactStates.push(closed);
            if (closed) {
              const u = topology.pinToVertex.get(pinKey(comp.id, c.pinA));
              const v = topology.pinToVertex.get(pinKey(comp.id, c.pinB));
              if (u !== undefined && v !== undefined) {
                dsu.union(u, v);
                edges.push({ u, v });
              }
            }
          }
          lastContactClosedByComp.set(comp.id, contactStates);
          break;
        }

        case 'electronic_relay': {
          const mode = dev?.electronicRelayMode ?? 'OFF';
          const contactStates: boolean[] = [];
          if (spec.role.relayKind === 'ssr_rev_3p' && mode !== 'OFF') {
            const inPins = ['L1', 'L2', 'L3'] as const;
            const outPins = ['T1', 'T2', 'T3'] as const;
            const mapOrder: readonly [number, number, number] =
              mode === 'REV' ? [1, 0, 2] : [0, 1, 2];
            for (let i = 0; i < 3; i++) {
              contactStates.push(true);
              const u = topology.pinToVertex.get(
                pinKey(comp.id, inPins[mapOrder[i]!]!)
              );
              const v = topology.pinToVertex.get(pinKey(comp.id, outPins[i]!));
              if (u !== undefined && v !== undefined) {
                dsu.union(u, v);
                edges.push({ u, v });
              }
            }
          } else {
            const driven = mode !== 'OFF';
            for (const c of spec.role.contacts) {
              const closed = c.normallyClosed ? !driven : driven;
              contactStates.push(closed);
              if (closed) {
                const u = topology.pinToVertex.get(pinKey(comp.id, c.pinA));
                const v = topology.pinToVertex.get(pinKey(comp.id, c.pinB));
                if (u !== undefined && v !== undefined) {
                  dsu.union(u, v);
                  edges.push({ u, v });
                }
              }
            }
          }
          lastContactClosedByComp.set(comp.id, contactStates);
          break;
        }

        case 'power_drive': {
          const dk = spec.role.driveKind;
          if (
            dk === 'soft_starter' ||
            dk === 'vfd' ||
            dk === 'soft_starter_power' ||
            dk === 'vfd_power_3ph'
          ) {
            const effectiveDrive = spec.role.fwdPin
              ? dev?.drive
              : normTag
                ? drivesByTag.get(normTag)
                : undefined;
            if (
              effectiveDrive &&
              effectiveDrive.direction !== 'STOP' &&
              spec.role.inputPins &&
              spec.role.outputPins
            ) {
              const inPins = spec.role.inputPins;
              const outPins = spec.role.outputPins;
              const mapOrder: readonly [number, number, number] =
                effectiveDrive.direction === 'REV' ? [1, 0, 2] : [0, 1, 2];
              for (let i = 0; i < 3; i++) {
                const inPin = inPins[mapOrder[i]!];
                const outPin = outPins[i];
                if (!inPin || !outPin) {
                  continue;
                }
                const u = topology.pinToVertex.get(pinKey(comp.id, inPin));
                const v = topology.pinToVertex.get(pinKey(comp.id, outPin));
                if (u !== undefined && v !== undefined) {
                  dsu.union(u, v);
                  edges.push({ u, v });
                }
              }
            }
          }
          break;
        }

        case 'phase_relay': {
          const isOk = dev?.phaseStatus === 'OK';
          const contactStates: boolean[] = [];
          for (const c of spec.role.contacts) {
            const closed = c.normallyClosed ? !isOk : isOk;
            contactStates.push(closed);
            if (closed) {
              const u = topology.pinToVertex.get(pinKey(comp.id, c.pinA));
              const v = topology.pinToVertex.get(pinKey(comp.id, c.pinB));
              if (u !== undefined && v !== undefined) {
                dsu.union(u, v);
                edges.push({ u, v });
              }
            }
          }
          lastContactClosedByComp.set(comp.id, contactStates);
          break;
        }

        // Loads, converters, diodes, interlocks, and sources NEVER union terminals in DSU!
        case 'source':
        case 'power_converter':
        case 'diode':
        case 'surge_protector':
        case 'mechanical_interlock':
        case 'coil':
        case 'indicator':
        case 'motor':
        case 'net_link':
          break;
      }
    }

    // 3. Propagate primary source potentials + secondary converter/diode/synthesized-drive potentials
    const netPotentials = propagatePotentials(dsu, sourceInjections);

    for (let hop = 0; hop < 4; hop++) {
      let changed = false;

      // 3a. Power converters (transformers, rectifier bridges, AC/DC PSUs)
      for (const { comp, role } of converterSpecs) {
        let active = false;
        if (
          role.converterKind === 'transformer_1ph' ||
          role.converterKind === 'rectifier_bridge' ||
          role.converterKind === 'psu_1ph'
        ) {
          const p0 = role.inputPins[0];
          const p1 = role.inputPins[1];
          const v0 = p0 ? topology.pinToVertex.get(pinKey(comp.id, p0)) : undefined;
          const v1 = p1 ? topology.pinToVertex.get(pinKey(comp.id, p1)) : undefined;
          const n0 = v0 !== undefined ? dsu.find(v0) : undefined;
          const n1 = v1 !== undefined ? dsu.find(v1) : undefined;
          active = isTwoTerminalLoadEnergized(
            n0,
            n1,
            n0 !== undefined ? netPotentials.get(n0) : undefined,
            n1 !== undefined ? netPotentials.get(n1) : undefined
          );
          if (active) {
            for (const [outPin, pot] of Object.entries(role.outputPotentials)) {
              if (injectPotentialOnPin(comp.id, outPin, pot, topology, dsu, netPotentials)) {
                changed = true;
              }
            }
          }
        } else if (role.converterKind === 'transformer_3ph') {
          const inPins = role.inputPins;
          const outPins = ['4', '5', '6'] as const;
          const v0 = topology.pinToVertex.get(pinKey(comp.id, inPins[0]!));
          const v1 = topology.pinToVertex.get(pinKey(comp.id, inPins[1]!));
          const v2 = topology.pinToVertex.get(pinKey(comp.id, inPins[2]!));
          const pots = [
            v0 !== undefined ? netPotentials.get(dsu.find(v0)) : undefined,
            v1 !== undefined ? netPotentials.get(dsu.find(v1)) : undefined,
            v2 !== undefined ? netPotentials.get(dsu.find(v2)) : undefined,
          ];
          active = hasAllThreeAcPhases(pots[0], pots[1], pots[2]);
          if (active) {
            for (let i = 0; i < 3; i++) {
              const pSet = pots[i];
              if (!pSet) continue;
              for (const p of pSet) {
                if (isAcPhase(p)) {
                  if (
                    injectPotentialOnPin(
                      comp.id,
                      outPins[i]!,
                      p,
                      topology,
                      dsu,
                      netPotentials
                    )
                  ) {
                    changed = true;
                  }
                }
              }
            }
          }
        } else if (role.converterKind === 'psu_3ph') {
          const v0 = topology.pinToVertex.get(pinKey(comp.id, role.inputPins[0]!));
          const v1 = topology.pinToVertex.get(pinKey(comp.id, role.inputPins[1]!));
          const v2 = topology.pinToVertex.get(pinKey(comp.id, role.inputPins[2]!));
          active = hasAllThreeAcPhases(
            v0 !== undefined ? netPotentials.get(dsu.find(v0)) : undefined,
            v1 !== undefined ? netPotentials.get(dsu.find(v1)) : undefined,
            v2 !== undefined ? netPotentials.get(dsu.find(v2)) : undefined
          );
          if (active) {
            for (const [outPin, pot] of Object.entries(role.outputPotentials)) {
              if (injectPotentialOnPin(comp.id, outPin, pot, topology, dsu, netPotentials)) {
                changed = true;
              }
            }
          }
        }
        const prevDev = devices.get(comp.id) ?? {};
        if (prevDev.converterActive !== active) {
          devices.set(comp.id, { ...prevDev, converterActive: active });
        }
      }

      // 3b. Diodes (forward DC conduction: DC_POS A->K, DC_NEG K->A)
      for (const { comp, role } of diodeSpecs) {
        const vA = topology.pinToVertex.get(pinKey(comp.id, role.anodePin));
        const vK = topology.pinToVertex.get(pinKey(comp.id, role.cathodePin));
        if (vA === undefined || vK === undefined) continue;
        const pA = netPotentials.get(dsu.find(vA));
        const pK = netPotentials.get(dsu.find(vK));
        if (pA?.has('DC_POS') && !pA.has('DC_NEG')) {
          if (injectPotentialOnPin(comp.id, role.cathodePin, 'DC_POS', topology, dsu, netPotentials)) {
            changed = true;
          }
        }
        if (pK?.has('DC_NEG') && !pK.has('DC_POS')) {
          if (injectPotentialOnPin(comp.id, role.anodePin, 'DC_NEG', topology, dsu, netPotentials)) {
            changed = true;
          }
        }
      }

      // 3c. Synthesizing power drives (1ph->3ph VFD, AC->DC drives, stepper drivers)
      for (const { comp, role } of powerDriveSpecs) {
        const dk = role.driveKind;
        const normTag = normalizeTag(comp.tag);
        const ctrl = role.fwdPin ? devices.get(comp.id)?.drive : normTag ? drivesByTag.get(normTag) : undefined;

        if (dk === 'vfd_power_1ph' && role.inputPins && role.outputPins) {
          const vL = topology.pinToVertex.get(pinKey(comp.id, role.inputPins[0]!));
          const vN = topology.pinToVertex.get(pinKey(comp.id, role.inputPins[1]!));
          const nL = vL !== undefined ? dsu.find(vL) : undefined;
          const nN = vN !== undefined ? dsu.find(vN) : undefined;
          const powered = isTwoTerminalLoadEnergized(
            nL,
            nN,
            nL !== undefined ? netPotentials.get(nL) : undefined,
            nN !== undefined ? netPotentials.get(nN) : undefined
          );
          if (powered && ctrl && ctrl.direction !== 'STOP') {
            const phases: readonly [Potential, Potential, Potential] =
              ctrl.direction === 'REV' ? ['L2', 'L1', 'L3'] : ['L1', 'L2', 'L3'];
            for (let i = 0; i < 3; i++) {
              const outPin = role.outputPins[i];
              if (
                outPin &&
                injectPotentialOnPin(comp.id, outPin, phases[i]!, topology, dsu, netPotentials)
              ) {
                changed = true;
              }
            }
          }
        } else if (
          (dk === 'dc_drive_1ph_2w' ||
            dk === 'dc_drive_1ph_4w' ||
            dk === 'dc_drive_3ph_2w' ||
            dk === 'dc_drive_3ph_4w') &&
          role.inputPins &&
          role.outputPins
        ) {
          let powered = false;
          if (dk === 'dc_drive_1ph_2w' || dk === 'dc_drive_1ph_4w') {
            const vL = topology.pinToVertex.get(pinKey(comp.id, role.inputPins[0]!));
            const vN = topology.pinToVertex.get(pinKey(comp.id, role.inputPins[1]!));
            const nL = vL !== undefined ? dsu.find(vL) : undefined;
            const nN = vN !== undefined ? dsu.find(vN) : undefined;
            powered = isTwoTerminalLoadEnergized(
              nL,
              nN,
              nL !== undefined ? netPotentials.get(nL) : undefined,
              nN !== undefined ? netPotentials.get(nN) : undefined
            );
          } else {
            const v0 = topology.pinToVertex.get(pinKey(comp.id, role.inputPins[0]!));
            const v1 = topology.pinToVertex.get(pinKey(comp.id, role.inputPins[1]!));
            const v2 = topology.pinToVertex.get(pinKey(comp.id, role.inputPins[2]!));
            powered = hasAllThreeAcPhases(
              v0 !== undefined ? netPotentials.get(dsu.find(v0)) : undefined,
              v1 !== undefined ? netPotentials.get(dsu.find(v1)) : undefined,
              v2 !== undefined ? netPotentials.get(dsu.find(v2)) : undefined
            );
          }
          if (powered) {
            if (role.fieldPins) {
              if (injectPotentialOnPin(comp.id, role.fieldPins[0], 'DC_POS', topology, dsu, netPotentials)) {
                changed = true;
              }
              if (injectPotentialOnPin(comp.id, role.fieldPins[1], 'DC_NEG', topology, dsu, netPotentials)) {
                changed = true;
              }
            }
            if (ctrl && ctrl.direction !== 'STOP') {
              const m1Pot: Potential = ctrl.direction === 'REV' ? 'DC_NEG' : 'DC_POS';
              const m2Pot: Potential = ctrl.direction === 'REV' ? 'DC_POS' : 'DC_NEG';
              if (injectPotentialOnPin(comp.id, role.outputPins[0]!, m1Pot, topology, dsu, netPotentials)) {
                changed = true;
              }
              if (injectPotentialOnPin(comp.id, role.outputPins[1]!, m2Pot, topology, dsu, netPotentials)) {
                changed = true;
              }
            }
          }
        }
      }

      if (!changed) {
        break;
      }
    }

    lastDsu = dsu;
    lastNetPotentials = netPotentials;

    // 4. Detect short circuits and apply realistic workshop protection tripping
    const shortCircuits = detectShortCircuits(netPotentials);
    if (shortCircuits.length > 0) {
      const resolution = resolveShortCircuits(
        shortCircuits,
        edges,
        dsu,
        sourceInjections
      );

      if (resolution.trips.length > 0) {
        for (const trip of resolution.trips) {
          const dev = devices.get(trip.componentId);
          if (dev?.protection) {
            const nextBlown = new Set(dev.protection.blownPoles);
            if (trip.independentPoles) {
              nextBlown.add(trip.poleIndex);
            }
            const compObj = sheet.components.find(
              (c) => c.id === trip.componentId
            );
            const compSpec = compObj ? getComponentSpec(compObj.type) : undefined;
            const totalPoles =
              compSpec?.role.kind === 'protection'
                ? compSpec.role.poles.length
                : 1;
            const allPolesBlown =
              !trip.independentPoles || nextBlown.size >= totalPoles;

            devices.set(trip.componentId, {
              ...dev,
              protection: {
                ...dev.protection,
                closed: trip.independentPoles ? dev.protection.closed : false,
                tripped: allPolesBlown ? true : dev.protection.tripped,
                blownPoles: nextBlown,
              },
            });

            if (compObj) {
              const norm = normalizeTag(compObj.tag);
              if (norm && allPolesBlown) {
                for (const sib of sheet.components) {
                  if (sib.id === trip.componentId || normalizeTag(sib.tag) !== norm) {
                    continue;
                  }
                  const sibSpec = getComponentSpec(sib.type);
                  const sibDev = devices.get(sib.id);
                  if (
                    sibSpec?.role.kind === 'protection' &&
                    sibSpec.role.manualSwitch &&
                    sibDev?.protection
                  ) {
                    devices.set(sib.id, {
                      ...sibDev,
                      protection: {
                        ...sibDev.protection,
                        closed: false,
                        tripped: true,
                      },
                    });
                  }
                }
              }
              if (
                compSpec?.role.kind === 'protection' &&
                compSpec.role.drivesThermalContacts &&
                norm
              ) {
                thermalTrippedByTag.set(norm, true);
              }
            }

            diagnostics.push({
              kind: 'PROTECTION_TRIPPED',
              componentId: trip.componentId,
              tag: trip.tag,
              faultPair: trip.faultPair,
              message: `⚡ Disparo por cortocircuito (${trip.faultPair[0]} ↔ ${trip.faultPair[1]}) en ${trip.tag}`,
            });
          }
        }
        continue;
      }

      status = 'FAULT_STOP';
      faultNetIds = resolution.unresolvedFaults.map((f) => f.netId);
      const pairSeen = new Set<string>();
      faultPairs = [];
      for (const f of resolution.unresolvedFaults) {
        for (const pair of f.faultPairs) {
          const pk = `${pair[0]}:${pair[1]}`;
          if (!pairSeen.has(pk)) {
            pairSeen.add(pk);
            faultPairs.push(pair);
            diagnostics.push({
              kind: 'FAULT_STOP',
              faultPair: pair,
              message: `⚠️ Cortocircuito directo sin protección (${pair[0]} ↔ ${pair[1]})`,
            });
          }
        }
      }
      break;
    }

    // 5. Evaluate coils, electronic relays, phase relays & drive controls (Z > 0)
    const nextEnergizedByTag = new Map<string, boolean>();
    const nextTonActiveByTag = new Map<string, boolean>();
    const nextTofActiveByTag = new Map<string, boolean>();
    const nextTonTofActiveByTag = new Map<string, boolean>();
    let localDeviceChanged = false;

    for (const { comp, role } of phaseRelaySpecs) {
      const v1 = topology.pinToVertex.get(pinKey(comp.id, role.sensePins[0]));
      const v2 = topology.pinToVertex.get(pinKey(comp.id, role.sensePins[1]));
      const v3 = topology.pinToVertex.get(pinKey(comp.id, role.sensePins[2]));
      const p1 = v1 !== undefined ? netPotentials.get(dsu.find(v1)) : undefined;
      const p2 = v2 !== undefined ? netPotentials.get(dsu.find(v2)) : undefined;
      const p3 = v3 !== undefined ? netPotentials.get(dsu.find(v3)) : undefined;

      let neutralOk = true;
      if (role.neutralPin) {
        const vN = topology.pinToVertex.get(pinKey(comp.id, role.neutralPin));
        const pN = vN !== undefined ? netPotentials.get(dsu.find(vN)) : undefined;
        neutralOk = pN?.has('N') === true;
      }

      const evalRes = evaluateMotor3Ph3T(p1, p2, p3);
      let phaseStatus: PhaseRelayStatus;
      if (!neutralOk) {
        phaseStatus = 'PHASE_LOSS';
      } else if (role.checkMode === 'loss_only') {
        phaseStatus =
          evalRes.state === 'RUNNING_CW' || evalRes.state === 'RUNNING_CCW'
            ? 'OK'
            : 'PHASE_LOSS';
      } else {
        phaseStatus =
          evalRes.state === 'RUNNING_CW'
            ? 'OK'
            : evalRes.state === 'RUNNING_CCW'
              ? 'SEQUENCE_FAULT'
              : 'PHASE_LOSS';
      }

      const prevDev = devices.get(comp.id) ?? {};
      if (prevDev.phaseStatus !== phaseStatus) {
        localDeviceChanged = true;
      }
      devices.set(comp.id, { ...prevDev, phaseStatus });
      const normTag = normalizeTag(comp.tag);
      if (normTag && phaseStatus === 'OK') {
        nextEnergizedByTag.set(normTag, true);
      }
    }

    for (const { comp, role } of electronicRelaySpecs) {
      const vA = topology.pinToVertex.get(pinKey(comp.id, role.pinA));
      const vB = topology.pinToVertex.get(pinKey(comp.id, role.pinB));
      const netA = vA !== undefined ? dsu.find(vA) : undefined;
      const netB = vB !== undefined ? dsu.find(vB) : undefined;
      const potA = netA !== undefined ? netPotentials.get(netA) : undefined;
      const potB = netB !== undefined ? netPotentials.get(netB) : undefined;

      const prevDev = devices.get(comp.id) ?? {};
      let nextMode: 'OFF' | 'FWD' | 'REV' = 'OFF';

      if (role.relayKind === 'ssr_dc') {
        nextMode = hasDcLoadEnergized(netA, netB, potA, potB) ? 'FWD' : 'OFF';
      } else if (role.relayKind === 'photo_barrier_3w') {
        const powered = isTwoTerminalLoadEnergized(netA, netB, potA, potB);
        const actuated = prevDev.manualSwitch?.actuated ?? false;
        nextMode = powered && actuated ? 'FWD' : 'OFF';
      } else if (role.relayKind === 'ssr_rev_3p' && role.revPin) {
        const fwdOn = isTwoTerminalLoadEnergized(netA, netB, potA, potB);
        const vRev = topology.pinToVertex.get(pinKey(comp.id, role.revPin));
        const netRev = vRev !== undefined ? dsu.find(vRev) : undefined;
        const revOn = isTwoTerminalLoadEnergized(
          netRev,
          netB,
          netRev !== undefined ? netPotentials.get(netRev) : undefined,
          potB
        );
        nextMode = fwdOn && !revOn ? 'FWD' : revOn && !fwdOn ? 'REV' : 'OFF';
      } else {
        nextMode = isTwoTerminalLoadEnergized(netA, netB, potA, potB)
          ? 'FWD'
          : 'OFF';
      }

      if (prevDev.electronicRelayMode !== nextMode) {
        localDeviceChanged = true;
      }
      devices.set(comp.id, {
        ...prevDev,
        electronicRelayMode: nextMode,
        coilEnergized: nextMode !== 'OFF',
      });
      const normTag = normalizeTag(comp.tag);
      if (
        normTag &&
        nextMode !== 'OFF' &&
        (role.relayKind === 'integrated_spst' ||
          role.relayKind === 'integrated_spdt')
      ) {
        nextEnergizedByTag.set(normTag, true);
      }
    }

    for (const { comp, role } of powerDriveSpecs) {
      if (!role.fwdPin || !role.comPin) {
        continue;
      }
      const vFwd = topology.pinToVertex.get(pinKey(comp.id, role.fwdPin));
      const vCom = topology.pinToVertex.get(pinKey(comp.id, role.comPin));
      const netFwd = vFwd !== undefined ? dsu.find(vFwd) : undefined;
      const netCom = vCom !== undefined ? dsu.find(vCom) : undefined;
      const fwdOn = isTwoTerminalLoadEnergized(
        netFwd,
        netCom,
        netFwd !== undefined ? netPotentials.get(netFwd) : undefined,
        netCom !== undefined ? netPotentials.get(netCom) : undefined
      );
      let revOn = false;
      if (role.revPin) {
        const vRev = topology.pinToVertex.get(pinKey(comp.id, role.revPin));
        const netRev = vRev !== undefined ? dsu.find(vRev) : undefined;
        revOn = isTwoTerminalLoadEnergized(
          netRev,
          netCom,
          netRev !== undefined ? netPotentials.get(netRev) : undefined,
          netCom !== undefined ? netPotentials.get(netCom) : undefined
        );
      }
      let direction: 'STOP' | 'FWD' | 'REV';
      if (role.driveKind === 'stepper_ctrl_clk_dir') {
        direction = !fwdOn ? 'STOP' : revOn ? 'REV' : 'FWD';
      } else {
        direction = fwdOn && !revOn ? 'FWD' : revOn && !fwdOn ? 'REV' : 'STOP';
      }

      const prevDev = devices.get(comp.id) ?? {};
      if (prevDev.drive) {
        const prevDir = prevDev.drive.direction;
        const nextDrive: PowerDriveRuntimeState =
          direction === prevDir
            ? prevDev.drive
            : {
                ...prevDev.drive,
                direction,
                rampRatio: direction === 'STOP' ? 0 : prevDev.drive.rampRatio,
                outputFreqHz:
                  direction === 'STOP' ? 0 : prevDev.drive.outputFreqHz,
              };
        if (direction !== prevDir) {
          localDeviceChanged = true;
        }
        devices.set(comp.id, { ...prevDev, drive: nextDrive });
        const normTag = normalizeTag(comp.tag);
        if (normTag) {
          drivesByTag.set(normTag, nextDrive);
        }
      }
    }

    for (const { comp, role } of coilSpecs) {
      const vA = topology.pinToVertex.get(pinKey(comp.id, role.pinA));
      const vB = topology.pinToVertex.get(pinKey(comp.id, role.pinB));
      const netA = vA !== undefined ? dsu.find(vA) : undefined;
      const netB = vB !== undefined ? dsu.find(vB) : undefined;
      const energized = isTwoTerminalLoadEnergized(
        netA,
        netB,
        netA !== undefined ? netPotentials.get(netA) : undefined,
        netB !== undefined ? netPotentials.get(netB) : undefined
      );

      const normTag = normalizeTag(comp.tag);
      const prevDev = devices.get(comp.id) ?? {};

      if (role.coilKind === 'contactor') {
        devices.set(comp.id, { ...prevDev, coilEnergized: energized });
        if (normTag && energized) {
          nextEnergizedByTag.set(normTag, true);
        }
      } else if (role.coilKind === 'latching') {
        let resetEnergized = false;
        if (role.resetPin) {
          const vR = topology.pinToVertex.get(pinKey(comp.id, role.resetPin));
          const netR = vR !== undefined ? dsu.find(vR) : undefined;
          resetEnergized = isTwoTerminalLoadEnergized(
            netR,
            netB,
            netR !== undefined ? netPotentials.get(netR) : undefined,
            netB !== undefined ? netPotentials.get(netB) : undefined
          );
        }
        const baseLatched = prevState.devices.get(comp.id)?.impulseLatched ?? false;
        const nextLatched = resetEnergized
          ? false
          : energized
            ? true
            : baseLatched;
        devices.set(comp.id, {
          ...prevDev,
          coilEnergized: energized || resetEnergized,
          impulseLatched: nextLatched,
        });
        if (normTag && nextLatched) {
          nextEnergizedByTag.set(normTag, true);
        }
      } else if (role.coilKind === 'impulse') {
        const prevStateEnergized = prevState.devices.get(comp.id)?.coilEnergized ?? false;
        const baseLatched = prevState.devices.get(comp.id)?.impulseLatched ?? false;
        const risingEdge = !prevStateEnergized && energized;
        const nextLatched = risingEdge ? !baseLatched : baseLatched;
        devices.set(comp.id, {
          ...prevDev,
          coilEnergized: energized,
          impulseLatched: nextLatched,
          prevCoilEnergized: prevStateEnergized,
        });
        if (normTag && nextLatched) {
          nextEnergizedByTag.set(normTag, true);
        }
      } else if (role.coilKind === 'pulse_counter') {
        const prevDevState = prevState.devices.get(comp.id);
        const prevStateEnergized = prevDevState?.coilEnergized ?? false;
        const prevCountUp = prevDevState?.prevCountUpEnergized ?? false;
        const prevCountDown = prevDevState?.prevCountDownEnergized ?? false;
        const baseCount = prevDevState?.counterValue ?? 0;
        const preset = getCounterPreset(comp.props);

        // Evaluate optional CADe_SIMU C (count up), D (count down), and R (reset) pins relative to A2
        const potB = netB !== undefined ? netPotentials.get(netB) : undefined;
        let countUpActive = false;
        if (role.countUpPin) {
          const vUp = topology.pinToVertex.get(pinKey(comp.id, role.countUpPin));
          const netUp = vUp !== undefined ? dsu.find(vUp) : undefined;
          countUpActive = isTwoTerminalLoadEnergized(
            netUp,
            netB,
            netUp !== undefined ? netPotentials.get(netUp) : undefined,
            potB
          );
        }
        let countDownActive = false;
        if (role.countDownPin) {
          const vDn = topology.pinToVertex.get(pinKey(comp.id, role.countDownPin));
          const netDn = vDn !== undefined ? dsu.find(vDn) : undefined;
          countDownActive = isTwoTerminalLoadEnergized(
            netDn,
            netB,
            netDn !== undefined ? netPotentials.get(netDn) : undefined,
            potB
          );
        }
        let resetPinActive = false;
        if (role.resetPin) {
          const vRst = topology.pinToVertex.get(pinKey(comp.id, role.resetPin));
          const netRst = vRst !== undefined ? dsu.find(vRst) : undefined;
          resetPinActive = isTwoTerminalLoadEnergized(
            netRst,
            netB,
            netRst !== undefined ? netPotentials.get(netRst) : undefined,
            potB
          );
        }

        const risingA1 = !prevStateEnergized && energized;
        const risingUp = !prevCountUp && countUpActive;
        const risingDown = !prevCountDown && countDownActive;

        // Respect any RESET_COUNTER action applied before the loop or energized R pin
        const wasResetThisStep =
          resetPinActive ||
          (input.actions?.some(
            (a) => a.type === 'RESET_COUNTER' && matchesActionTarget(comp, a)
          ) ??
            false);
        let nextCount = wasResetThisStep ? 0 : baseCount;
        if (!wasResetThisStep) {
          if (risingUp || risingA1) {
            nextCount = Math.min(preset, nextCount + 1);
          }
          if (risingDown) {
            nextCount = Math.max(0, nextCount - 1);
          }
        }
        const active = nextCount >= preset;
        devices.set(comp.id, {
          ...prevDev,
          coilEnergized: energized || countUpActive,
          prevCoilEnergized: prevStateEnergized,
          prevCountUpEnergized: countUpActive,
          prevCountDownEnergized: countDownActive,
          counterValue: nextCount,
          counterPreset: preset,
        });
        if (normTag && active) {
          nextEnergizedByTag.set(normTag, true);
        }
      } else if (prevDev.timer) {
        const updatedTimer = applyTimerEnergization(prevDev.timer, energized);
        devices.set(comp.id, {
          ...prevDev,
          coilEnergized: energized,
          timer: updatedTimer,
        });
        if (normTag) {
          const isCyclicOrPulse =
            updatedTimer.kind === 'flasher' ||
            updatedTimer.kind === 'pulse_gen' ||
            updatedTimer.kind === 'time_switch';
          if (!isCyclicOrPulse && updatedTimer.kind !== 'ton_tof' && energized) {
            nextEnergizedByTag.set(normTag, true);
          } else if ((isCyclicOrPulse || updatedTimer.kind === 'ton_tof') && updatedTimer.timedActive) {
            nextEnergizedByTag.set(normTag, true);
          }

          if (
            (updatedTimer.kind === 'ton' || isCyclicOrPulse) &&
            updatedTimer.timedActive
          ) {
            nextTonActiveByTag.set(normTag, true);
          } else if (updatedTimer.kind === 'tof' && updatedTimer.timedActive) {
            nextTofActiveByTag.set(normTag, true);
          } else if (updatedTimer.kind === 'ton_tof' && updatedTimer.timedActive) {
            nextTonTofActiveByTag.set(normTag, true);
          }
        }
      }
    }

    // 5b. Enforce mechanical interlocks (--▽--) between paired contactor tags
    for (const [tagA, tagB] of interlockPairs) {
      const aOn = nextEnergizedByTag.get(tagA) === true;
      const bOn = nextEnergizedByTag.get(tagB) === true;
      if (aOn && bOn) {
        const prevB = prevState.energizedCoilsByTag.get(tagB) === true;
        const prevA = prevState.energizedCoilsByTag.get(tagA) === true;
        if (prevB && !prevA) {
          nextEnergizedByTag.delete(tagA);
        } else {
          nextEnergizedByTag.delete(tagB);
        }
      }
    }

    // 6. Check fixed-point convergence across coils, timers & local relays
    const iterChangedTags = new Set<string>();
    const allTags = new Set<string>([
      ...energizedCoilsByTag.keys(),
      ...nextEnergizedByTag.keys(),
      ...tonActiveByTag.keys(),
      ...nextTonActiveByTag.keys(),
      ...tofActiveByTag.keys(),
      ...nextTofActiveByTag.keys(),
      ...tonTofActiveByTag.keys(),
      ...nextTonTofActiveByTag.keys(),
    ]);

    for (const tag of allTags) {
      const coilChanged =
        (energizedCoilsByTag.get(tag) ?? false) !==
        (nextEnergizedByTag.get(tag) ?? false);
      const tonChanged =
        (tonActiveByTag.get(tag) ?? false) !==
        (nextTonActiveByTag.get(tag) ?? false);
      const tofChanged =
        (tofActiveByTag.get(tag) ?? false) !==
        (nextTofActiveByTag.get(tag) ?? false);
      const tonTofChanged =
        (tonTofActiveByTag.get(tag) ?? false) !==
        (nextTonTofActiveByTag.get(tag) ?? false);
      if (coilChanged || tonChanged || tofChanged || tonTofChanged) {
        iterChangedTags.add(tag);
      }
    }

    energizedCoilsByTag.clear();
    for (const [k, v] of nextEnergizedByTag.entries()) {
      energizedCoilsByTag.set(k, v);
    }
    tonActiveByTag.clear();
    for (const [k, v] of nextTonActiveByTag.entries()) {
      tonActiveByTag.set(k, v);
    }
    tofActiveByTag.clear();
    for (const [k, v] of nextTofActiveByTag.entries()) {
      tofActiveByTag.set(k, v);
    }
    tonTofActiveByTag.clear();
    for (const [k, v] of nextTonTofActiveByTag.entries()) {
      tonTofActiveByTag.set(k, v);
    }

    if (iterChangedTags.size === 0 && !localDeviceChanged) {
      break;
    }

    if (iterChangedTags.size > 0) {
      changedTagsPerIter.push(iterChangedTags);
    }
  }

  // Detect chattering if we hit MAX_ITERATIONS without converging
  const chatteringTagsSet = new Set<string>();
  if (
    status === 'RUNNING' &&
    iterations === MAX_ITERATIONS &&
    changedTagsPerIter.length > 0
  ) {
    const lastChanges = changedTagsPerIter[changedTagsPerIter.length - 1];
    if (lastChanges) {
      for (const tag of lastChanges) {
        chatteringTagsSet.add(tag);
      }
    }
    const chatteringList = [...chatteringTagsSet].sort();
    if (chatteringList.length > 0) {
      diagnostics.push({
        kind: 'CHATTERING',
        message: `Oscilación detectada (chattering) en: ${chatteringList.join(', ')}`,
      });
    }
  }
  const chatteringTags = [...chatteringTagsSet].sort();

  // Publish converged coil states to SignalBus & step registered DomainModules
  for (const tag of ownedCoilTags) {
    signalBus.setSignal(tag, energizedCoilsByTag.get(tag) ?? false);
  }
  const nextDomainStates = new Map<string, unknown>(prevState.domainStates);
  if (input.domainModules) {
    for (const mod of input.domainModules) {
      const currDomainState =
        nextDomainStates.get(mod.id) ?? mod.createInitialState();
      nextDomainStates.set(mod.id, mod.step(currDomainState, signalBus, dtMs));
    }
  }

  // Build final component snapshots
  const componentSnapshots = new Map<string, ComponentSnapshot>();

  const getPinNetAndPot = (
    compId: string,
    pinId: string
  ): { net: number | undefined; pots: ReadonlySet<Potential> | undefined } => {
    const vid = topology.pinToVertex.get(pinKey(compId, pinId));
    if (vid === undefined) {
      return { net: undefined, pots: undefined };
    }
    const net = lastDsu.find(vid);
    return { net, pots: lastNetPotentials.get(net) };
  };

  for (const comp of sheet.components) {
    const spec = getComponentSpec(comp.type);
    const normTag = normalizeTag(comp.tag);
    const dev = devices.get(comp.id);

    if (!spec) {
      componentSnapshots.set(comp.id, {
        id: comp.id,
        type: comp.type,
        tag: comp.tag,
        normalizedTag: normTag,
        energized: false,
      });
      continue;
    }

    switch (spec.role.kind) {
      case 'indicator': {
        let energized = false;
        if (status === 'RUNNING') {
          if (spec.role.indicatorKind === 'capacitor_bank' && spec.role.pinC) {
            const p1 = getPinNetAndPot(comp.id, spec.role.pinA).pots;
            const p2 = getPinNetAndPot(comp.id, spec.role.pinB).pots;
            const p3 = getPinNetAndPot(comp.id, spec.role.pinC).pots;
            energized = hasAllThreeAcPhases(p1, p2, p3);
          } else {
            const a = getPinNetAndPot(comp.id, spec.role.pinA);
            const b = getPinNetAndPot(comp.id, spec.role.pinB);
            energized = isTwoTerminalLoadEnergized(a.net, b.net, a.pots, b.pots);
          }
        }
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized,
        });
        break;
      }

      case 'power_converter': {
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized: status === 'RUNNING' && (dev?.converterActive ?? false),
        });
        break;
      }

      case 'diode': {
        const a = getPinNetAndPot(comp.id, spec.role.anodePin);
        const k = getPinNetAndPot(comp.id, spec.role.cathodePin);
        const forward =
          status === 'RUNNING' &&
          ((a.pots?.has('DC_POS') === true && k.pots?.has('DC_POS') === true) ||
            (k.pots?.has('DC_NEG') === true && a.pots?.has('DC_NEG') === true));
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized: forward,
        });
        break;
      }

      case 'surge_protector': {
        const pe = getPinNetAndPot(comp.id, spec.role.pePin);
        const hasPe = pe.pots?.has('PE') === true;
        const hasLine = spec.role.linePins.some((lp) => {
          const p = getPinNetAndPot(comp.id, lp).pots;
          return p !== undefined && (p.has('L1') || p.has('L2') || p.has('L3'));
        });
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized: status === 'RUNNING' && hasPe && hasLine,
        });
        break;
      }

      case 'mechanical_interlock': {
        const active = interlockPairs.some(
          ([a, b]) =>
            (energizedCoilsByTag.get(a) ?? false) ||
            (energizedCoilsByTag.get(b) ?? false)
        );
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized: active,
        });
        break;
      }

      case 'net_link': {
        const p = getPinNetAndPot(comp.id, spec.role.pin);
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized: status === 'RUNNING' && (p.pots?.size ?? 0) > 0,
        });
        break;
      }

      case 'coil': {
        const energized = dev?.coilEnergized ?? false;
        const isLatchOrImpulse =
          spec.role.coilKind === 'impulse' || spec.role.coilKind === 'latching';
        const isCounter = spec.role.coilKind === 'pulse_counter';
        const counterDone =
          isCounter &&
          (dev?.counterValue ?? 0) >= (dev?.counterPreset ?? 3);
        const snap: ComponentSnapshot = {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized,
          ...(isLatchOrImpulse ? { closed: dev?.impulseLatched ?? false } : {}),
          ...(isCounter
            ? {
                closed: counterDone,
                counterValue: dev?.counterValue ?? 0,
                counterPreset: dev?.counterPreset ?? 3,
              }
            : {}),
          ...(dev?.timer ? { timer: dev.timer } : {}),
        };
        componentSnapshots.set(comp.id, snap);
        break;
      }

      case 'electronic_relay': {
        const contactClosed = lastContactClosedByComp.get(comp.id);
        const mode = dev?.electronicRelayMode ?? 'OFF';
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized: mode !== 'OFF',
          ...(dev?.manualSwitch ? { actuated: dev.manualSwitch.actuated } : {}),
          ...(contactClosed ? { contactClosed } : {}),
        });
        break;
      }

      case 'power_drive': {
        const drive = spec.role.fwdPin
          ? dev?.drive
          : normTag
            ? (drivesByTag.get(normTag) ?? dev?.drive)
            : dev?.drive;
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized: drive ? drive.direction !== 'STOP' : false,
          ...(drive ? { drive } : {}),
        });
        break;
      }

      case 'phase_relay': {
        const contactClosed = lastContactClosedByComp.get(comp.id);
        const phaseStatus = dev?.phaseStatus ?? 'PHASE_LOSS';
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized: phaseStatus === 'OK',
          phaseStatus,
          ...(contactClosed ? { contactClosed } : {}),
        });
        break;
      }

      case 'motor': {
        let motorEval: MotorEvaluation = { state: 'STOPPED', mode: 'NONE' };
        if (status === 'RUNNING') {
          switch (spec.role.motorKind) {
            case '3ph_3t': {
              const u1 = getPinNetAndPot(comp.id, 'U1');
              const v1 = getPinNetAndPot(comp.id, 'V1');
              const w1 = getPinNetAndPot(comp.id, 'W1');
              motorEval = evaluateMotor3Ph3T(u1.pots, v1.pots, w1.pots);
              break;
            }
            case '3ph_6t': {
              const u1 = getPinNetAndPot(comp.id, 'U1');
              const v1 = getPinNetAndPot(comp.id, 'V1');
              const w1 = getPinNetAndPot(comp.id, 'W1');
              const u2 = getPinNetAndPot(comp.id, 'U2');
              const v2 = getPinNetAndPot(comp.id, 'V2');
              const w2 = getPinNetAndPot(comp.id, 'W2');
              motorEval = evaluateMotor3Ph6T({
                netU1: u1.net,
                netV1: v1.net,
                netW1: w1.net,
                netU2: u2.net,
                netV2: v2.net,
                netW2: w2.net,
                potU1: u1.pots,
                potV1: v1.pots,
                potW1: w1.pots,
                potU2: u2.pots,
                potV2: v2.pots,
                potW2: w2.pots,
              });
              break;
            }
            case '1ph': {
              const u1 = getPinNetAndPot(comp.id, 'U1');
              const u2 = getPinNetAndPot(comp.id, 'U2');
              motorEval = evaluateMotor1Ph(u1.net, u2.net, u1.pots, u2.pots);
              break;
            }
            case '1ph_cap': {
              const u1 = getPinNetAndPot(comp.id, 'U1');
              const u2 = getPinNetAndPot(comp.id, 'U2');
              const z1 = getPinNetAndPot(comp.id, 'Z1');
              const z2 = getPinNetAndPot(comp.id, 'Z2');
              motorEval = evaluateMotor1PhCap(
                u1.net,
                u2.net,
                z1.net,
                z2.net,
                u1.pots,
                u2.pots,
                z1.pots,
                z2.pots
              );
              break;
            }
            case '3ph_steinmetz': {
              const u1 = getPinNetAndPot(comp.id, 'U1');
              const v1 = getPinNetAndPot(comp.id, 'V1');
              const w1 = getPinNetAndPot(comp.id, 'W1');
              motorEval = evaluateMotorSteinmetz(
                u1.net,
                v1.net,
                w1.net,
                u1.pots,
                v1.pots,
                w1.pots
              );
              break;
            }
            case '3ph_dahlander': {
              const u1 = getPinNetAndPot(comp.id, '1U');
              const v1 = getPinNetAndPot(comp.id, '1V');
              const w1 = getPinNetAndPot(comp.id, '1W');
              const u2 = getPinNetAndPot(comp.id, '2U');
              const v2 = getPinNetAndPot(comp.id, '2V');
              const w2 = getPinNetAndPot(comp.id, '2W');
              motorEval = evaluateMotorDahlander({
                netU1: u1.net,
                netV1: v1.net,
                netW1: w1.net,
                netU2: u2.net,
                netV2: v2.net,
                netW2: w2.net,
                potU1: u1.pots,
                potV1: v1.pots,
                potW1: w1.pots,
                potU2: u2.pots,
                potV2: v2.pots,
                potW2: w2.pots,
              });
              break;
            }
            case '3ph_2speed': {
              const u1 = getPinNetAndPot(comp.id, '1U');
              const v1 = getPinNetAndPot(comp.id, '1V');
              const w1 = getPinNetAndPot(comp.id, '1W');
              const u2 = getPinNetAndPot(comp.id, '2U');
              const v2 = getPinNetAndPot(comp.id, '2V');
              const w2 = getPinNetAndPot(comp.id, '2W');
              motorEval = evaluateMotor2Speed({
                netU1: u1.net,
                netV1: v1.net,
                netW1: w1.net,
                netU2: u2.net,
                netV2: v2.net,
                netW2: w2.net,
                potU1: u1.pots,
                potV1: v1.pots,
                potW1: w1.pots,
                potU2: u2.pots,
                potV2: v2.pots,
                potW2: w2.pots,
              });
              break;
            }
            case '3ph_wound_rotor': {
              const u1 = getPinNetAndPot(comp.id, 'U1');
              const v1 = getPinNetAndPot(comp.id, 'V1');
              const w1 = getPinNetAndPot(comp.id, 'W1');
              const k = getPinNetAndPot(comp.id, 'K');
              const l = getPinNetAndPot(comp.id, 'L');
              const m = getPinNetAndPot(comp.id, 'M');
              motorEval = evaluateMotorWoundRotor({
                netU1: u1.net,
                netV1: v1.net,
                netW1: w1.net,
                netU2: k.net,
                netV2: l.net,
                netW2: m.net,
                potU1: u1.pots,
                potV1: v1.pots,
                potW1: w1.pots,
                potU2: k.pots,
                potV2: l.pots,
                potW2: m.pots,
              });
              break;
            }
            case 'dc_pm': {
              const a1 = getPinNetAndPot(comp.id, 'A1');
              const a2 = getPinNetAndPot(comp.id, 'A2');
              motorEval = evaluateMotorDcPm(a1.net, a2.net, a1.pots, a2.pots);
              break;
            }
            case 'dc_shunt': {
              const a1 = getPinNetAndPot(comp.id, 'A1');
              const a2 = getPinNetAndPot(comp.id, 'A2');
              const f1 = getPinNetAndPot(comp.id, 'F1');
              const f2 = getPinNetAndPot(comp.id, 'F2');
              motorEval = evaluateMotorDcShunt(
                a1.net,
                a2.net,
                f1.net,
                f2.net,
                a1.pots,
                a2.pots,
                f1.pots,
                f2.pots
              );
              break;
            }
            case 'stepper_unipolar':
            case 'stepper_bipolar': {
              const ctrl = normTag ? drivesByTag.get(normTag) : undefined;
              if (ctrl && ctrl.direction !== 'STOP') {
                motorEval = {
                  state: ctrl.direction === 'REV' ? 'RUNNING_CCW' : 'RUNNING_CW',
                  mode: 'DIRECT',
                };
              } else if (spec.role.motorKind === 'stepper_bipolar') {
                const ap = getPinNetAndPot(comp.id, 'A+');
                const am = getPinNetAndPot(comp.id, 'A-');
                const bp = getPinNetAndPot(comp.id, 'B+');
                const bm = getPinNetAndPot(comp.id, 'B-');
                const aOn = isTwoTerminalLoadEnergized(ap.net, am.net, ap.pots, am.pots);
                const bOn = isTwoTerminalLoadEnergized(bp.net, bm.net, bp.pots, bm.pots);
                if (aOn || bOn) {
                  motorEval = { state: 'RUNNING_CW', mode: 'DIRECT' };
                }
              } else {
                const com = getPinNetAndPot(comp.id, 'COM');
                const anyCoil = ['A', 'B', 'C', 'D'].some((pid) => {
                  const p = getPinNetAndPot(comp.id, pid);
                  return isTwoTerminalLoadEnergized(com.net, p.net, com.pots, p.pots);
                });
                if (anyCoil) {
                  motorEval = { state: 'RUNNING_CW', mode: 'DIRECT' };
                }
              }
              break;
            }
            case 'brake': {
              const u1 = getPinNetAndPot(comp.id, 'U1');
              const v1 = getPinNetAndPot(comp.id, 'V1');
              const released = isTwoTerminalLoadEnergized(
                u1.net,
                v1.net,
                u1.pots,
                v1.pots
              );
              motorEval = released
                ? { state: 'RUNNING_CW', mode: 'DIRECT' }
                : { state: 'STOPPED', mode: 'NONE' };
              break;
            }
            case 'linear_actuator': {
              const p1 = getPinNetAndPot(comp.id, '1');
              const p2 = getPinNetAndPot(comp.id, '2');
              motorEval = evaluateLinearActuator(p1.net, p2.net, p1.pots, p2.pots);
              const linDir: 'STOP' | 'FWD' | 'REV' =
                motorEval.state === 'RUNNING_CW'
                  ? 'FWD'
                  : motorEval.state === 'RUNNING_CCW'
                    ? 'REV'
                    : 'STOP';
              if (dev) {
                devices.set(comp.id, { ...dev, linearDirection: linDir });
              }
              break;
            }
          }
        }
        const linPos = devices.get(comp.id)?.linearPosition;
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized:
            motorEval.state === 'RUNNING_CW' ||
            motorEval.state === 'RUNNING_CCW',
          motor: motorEval,
          ...(linPos !== undefined ? { linearPosition: linPos } : {}),
        });
        break;
      }

      case 'protection': {
        const prot = dev?.protection;
        const contactClosed = lastContactClosedByComp.get(comp.id);
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized: false,
          closed: prot?.closed ?? false,
          tripped: prot?.tripped ?? false,
          blownPoles: prot ? [...prot.blownPoles].sort((a, b) => a - b) : [],
          ...(contactClosed ? { contactClosed } : {}),
        });
        break;
      }

      case 'thermal_relay': {
        const polePots = spec.role.poles.map(
          (pole) => getPinNetAndPot(comp.id, pole[0]).pots
        );
        const phaseLoss = hasThermalPhaseLoss(polePots);
        if (dev) {
          devices.set(comp.id, { ...dev, thermalOverloaded: phaseLoss });
        }
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized: false,
          tripped: dev?.thermal?.tripped ?? false,
          ...(dev?.thermal ? { thermal: dev.thermal } : {}),
        });
        break;
      }

      case 'manual_switch': {
        const ms = dev?.manualSwitch;
        const contactClosed = lastContactClosedByComp.get(comp.id);
        const actuated = spec.role.momentary
          ? pressedIds.has(comp.id) ||
            (normTag !== '' && pressedNormalizedTags.has(normTag)) ||
            (normTag !== '' && signalBus.getBoolean(normTag))
          : (ms?.actuated ?? false) ||
            (normTag !== '' && signalBus.getBoolean(normTag));
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized: false,
          actuated,
          ...(ms ? { position3: ms.position3 } : {}),
          ...(contactClosed ? { contactClosed } : {}),
        });
        break;
      }

      case 'slave_contact': {
        const contactClosed = lastContactClosedByComp.get(comp.id);
        const energized =
          spec.role.driver === 'coil'
            ? ownedCoilTags.has(normTag)
              ? (energizedCoilsByTag.get(normTag) ?? false)
              : ownedProtectionTags.has(normTag)
                ? (lastClosedProtectionByTag.get(normTag) ?? false)
                : signalBus.getBoolean(normTag)
            : spec.role.driver === 'ton'
              ? (tonActiveByTag.get(normTag) ?? false)
              : spec.role.driver === 'tof'
                ? (tofActiveByTag.get(normTag) ?? false)
                : spec.role.driver === 'ton_tof'
                  ? ((tonTofActiveByTag.get(normTag) ?? false) ||
                      (tonActiveByTag.get(normTag) ?? false) ||
                      (tofActiveByTag.get(normTag) ?? false))
                  : (thermalTrippedByTag.get(normTag) ?? false);
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized,
          ...(contactClosed ? { contactClosed } : {}),
        });
        break;
      }

      default: {
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized: false,
        });
        break;
      }
    }
  }

  // Compute per-wire potential sets and fault highlighting for UI
  const faultNetSet = new Set(faultNetIds);
  const wirePotentials = new Map<string, readonly Potential[]>();
  const wireFaulted = new Set<string>();

  for (const seg of topology.subSegments) {
    const netId = lastDsu.find(seg.u);
    if (faultNetSet.has(netId)) {
      wireFaulted.add(seg.wireId);
    }
    const pots = lastNetPotentials.get(netId);
    if (pots && pots.size > 0) {
      const existing = wirePotentials.get(seg.wireId);
      if (!existing) {
        wirePotentials.set(seg.wireId, [...pots]);
      } else {
        const merged = new Set([...existing, ...pots]);
        wirePotentials.set(seg.wireId, [...merged]);
      }
    } else if (!wirePotentials.has(seg.wireId)) {
      wirePotentials.set(seg.wireId, []);
    }
  }

  const netPotentialsReadonly = new Map<number, readonly Potential[]>();
  for (const [netId, pots] of lastNetPotentials.entries()) {
    netPotentialsReadonly.set(netId, [...pots]);
  }

  const nextState: EngineRuntimeState = {
    timeMs: nextTimeMs,
    devices,
    energizedCoilsByTag,
    tonActiveByTag,
    tofActiveByTag,
    tonTofActiveByTag,
    thermalTrippedByTag,
    drivesByTag,
    signalBus,
    domainStates: nextDomainStates,
  };

  return {
    status,
    timeMs: nextTimeMs,
    iterations,
    chatteringTags,
    faultNetIds,
    faultPairs,
    diagnostics,
    warnings,
    topology,
    wirePotentials,
    wireFaulted,
    netPotentials: netPotentialsReadonly,
    components: componentSnapshots,
    state: nextState,
  };
}
