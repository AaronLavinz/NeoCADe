import {
  getComponentSpec,
  type ComponentInstance,
  type Potential,
  type SheetDocument,
} from '../model';
import { DisjointSetUnion } from './dsu';
import { isTwoTerminalLoadEnergized } from './evaluators/coilsAndLamps';
import {
  evaluateMotor1Ph,
  evaluateMotor3Ph3T,
  evaluateMotor3Ph6T,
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
  type TimerRuntimeState,
} from './evaluators/timers';
import {
  resolveShortCircuits,
  type ZeroImpedanceEdge,
} from './faultProtection';
import {
  collectSourceInjections,
  detectShortCircuits,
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
  readonly driveKind: 'soft_starter' | 'vfd';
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
  readonly drive?: PowerDriveRuntimeState;
  readonly phaseStatus?: PhaseRelayStatus;
}

export interface EngineRuntimeState {
  readonly timeMs: number;
  readonly devices: ReadonlyMap<string, DeviceRuntimeState>;
  readonly energizedCoilsByTag: ReadonlyMap<string, boolean>;
  readonly tonActiveByTag: ReadonlyMap<string, boolean>;
  readonly tofActiveByTag: ReadonlyMap<string, boolean>;
  readonly thermalTrippedByTag: ReadonlyMap<string, boolean>;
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
        const position3: -1 | 0 | 1 =
          rawPos === -1 || rawPos === 1 ? rawPos : 0;
        devices.set(comp.id, {
          manualSwitch: {
            actuated: defaultActuated,
            position3,
          },
        });
        break;
      }
      case 'coil': {
        if (
          spec.role.coilKind === 'ton' ||
          spec.role.coilKind === 'tof' ||
          spec.role.coilKind === 'flasher'
        ) {
          const defaultDelayMs =
            spec.role.coilKind === 'flasher' && comp.props['delaySec'] === undefined
              ? 1000
              : getTimerPresetMs(comp.props);
          devices.set(comp.id, {
            coilEnergized: false,
            timer: createInitialTimerState(spec.role.coilKind, defaultDelayMs),
          });
        } else if (spec.role.coilKind === 'impulse') {
          devices.set(comp.id, {
            coilEnergized: false,
            impulseLatched: false,
            prevCoilEnergized: false,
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
    thermalTrippedByTag: new Map(),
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

function applyActions(
  sheet: SheetDocument,
  devices: Map<string, DeviceRuntimeState>,
  actions: readonly SimulationAction[]
): void {
  for (const action of actions) {
    for (const comp of sheet.components) {
      if (!matchesActionTarget(comp, action)) {
        continue;
      }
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
        case 'TOGGLE_BREAKER': {
          if (existing.protection) {
            if (existing.protection.tripped) {
              // Toggling a tripped breaker resets it (stays open until closed again, or closes on next click)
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
              devices.set(comp.id, {
                ...existing,
                protection: {
                  ...existing.protection,
                  closed: !existing.protection.closed,
                },
              });
            }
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
        case 'TOGGLE_SWITCH': {
          if (existing.manualSwitch) {
            devices.set(comp.id, {
              ...existing,
              manualSwitch: {
                ...existing.manualSwitch,
                actuated: !existing.manualSwitch.actuated,
              },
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

  // Build normalized pressed tags set (coupling multi-chamber pushbuttons by tag)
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

  // Phase B: Advance timers and thermal accumulators by dtMs
  const tonActiveByTag = new Map<string, boolean>();
  const tofActiveByTag = new Map<string, boolean>();
  const thermalTrippedByTag = new Map<string, boolean>();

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
        if (advanced.kind === 'ton' && advanced.timedActive) {
          tonActiveByTag.set(normTag, true);
        } else if (advanced.kind === 'tof' && advanced.timedActive) {
          tofActiveByTag.set(normTag, true);
        } else if (advanced.kind === 'flasher' && advanced.timedActive) {
          tonActiveByTag.set(normTag, true);
        }
      }
    } else if (spec.role.kind === 'power_drive' && dev.drive) {
      const active = dev.drive.direction !== 'STOP';
      const stepDelta = dev.drive.rampMs > 0 ? dtMs / dev.drive.rampMs : 1;
      const nextRatio = active
        ? Math.min(1, dev.drive.rampRatio + stepDelta)
        : Math.max(0, dev.drive.rampRatio - stepDelta);
      devices.set(comp.id, {
        ...dev,
        drive: {
          ...dev.drive,
          rampRatio: nextRatio,
          outputFreqHz: Number((dev.drive.nominalFreqHz * nextRatio).toFixed(1)),
        },
      });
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
  const ownedCoilTags = new Set<string>();
  for (const comp of sheet.components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      continue;
    }
    if (spec.role.kind === 'coil') {
      coilSpecs.push({ comp, role: spec.role });
      const norm = normalizeTag(comp.tag);
      if (norm) {
        ownedCoilTags.add(norm);
      }
    } else if (spec.role.kind === 'phase_relay') {
      phaseRelaySpecs.push({ comp, role: spec.role });
      const norm = normalizeTag(comp.tag);
      if (norm) {
        ownedCoilTags.add(norm);
      }
    } else if (spec.role.kind === 'power_drive') {
      powerDriveSpecs.push({ comp, role: spec.role });
    }
  }

  // Initialize coil energization map from previous step
  const energizedCoilsByTag = new Map<string, boolean>(
    prevState.energizedCoilsByTag
  );

  const signalBus = prevState.signalBus.clone();
  const diagnostics: DiagnosticEvent[] = [];

  let status: 'RUNNING' | 'FAULT_STOP' = 'RUNNING';
  let faultNetIds: number[] = [];
  let faultPairs: PotentialPair[] = [];
  let iterations = 0;
  let lastDsu = new DisjointSetUnion(topology.vertices.length);
  let lastNetPotentials = new Map<number, Set<Potential>>();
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
          // Power poles of thermal relay always conduct (Z ≈ 0) while monitoring phase loss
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
            : (ms?.actuated ?? false);

          const contactStates: boolean[] = [];
          for (const c of spec.role.contacts) {
            let closed: boolean;
            if (spec.role.threePosition && c.activePosition !== undefined) {
              closed = (ms?.position3 ?? 0) === c.activePosition;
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
                  : signalBus.getBoolean(normTag);
                break;
              case 'ton':
                driven = tonActiveByTag.get(normTag) ?? false;
                break;
              case 'tof':
                driven = tofActiveByTag.get(normTag) ?? false;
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

        case 'power_drive': {
          const drive = dev?.drive;
          if (drive && drive.direction !== 'STOP') {
            const inPins = spec.role.inputPins;
            const outPins = spec.role.outputPins;
            const mapOrder: readonly [number, number, number] =
              drive.direction === 'REV' ? [1, 0, 2] : [0, 1, 2];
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

        // Loads (coils, indicators, motors) and sources NEVER union terminals in DSU!
        case 'source':
        case 'coil':
        case 'indicator':
        case 'motor':
          break;
      }
    }

    // 3. Propagate source potentials to each net
    const netPotentials = propagatePotentials(dsu, sourceInjections);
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
        // Trip the upstream protections and re-iterate immediately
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

            if (
              compObj &&
              compSpec?.role.kind === 'protection' &&
              compSpec.role.drivesThermalContacts
            ) {
              const norm = normalizeTag(compObj.tag);
              if (norm) {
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
        // Re-run fixed point iteration with tripped protections open
        continue;
      }

      // Unprotected short circuit -> FAULT_STOP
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

    // 5. Evaluate coils & timers (Z > 0) and compute next tag states
    const nextEnergizedByTag = new Map<string, boolean>();
    const nextTonActiveByTag = new Map<string, boolean>();
    const nextTofActiveByTag = new Map<string, boolean>();

    for (const { comp, role } of phaseRelaySpecs) {
      const v1 = topology.pinToVertex.get(pinKey(comp.id, role.sensePins[0]));
      const v2 = topology.pinToVertex.get(pinKey(comp.id, role.sensePins[1]));
      const v3 = topology.pinToVertex.get(pinKey(comp.id, role.sensePins[2]));
      const p1 = v1 !== undefined ? netPotentials.get(dsu.find(v1)) : undefined;
      const p2 = v2 !== undefined ? netPotentials.get(dsu.find(v2)) : undefined;
      const p3 = v3 !== undefined ? netPotentials.get(dsu.find(v3)) : undefined;
      const evalRes = evaluateMotor3Ph3T(p1, p2, p3);
      const phaseStatus: PhaseRelayStatus =
        evalRes.state === 'RUNNING_CW'
          ? 'OK'
          : evalRes.state === 'RUNNING_CCW'
            ? 'SEQUENCE_FAULT'
            : 'PHASE_LOSS';
      const prevDev = devices.get(comp.id) ?? {};
      devices.set(comp.id, { ...prevDev, phaseStatus });
      const normTag = normalizeTag(comp.tag);
      if (normTag && phaseStatus === 'OK') {
        nextEnergizedByTag.set(normTag, true);
      }
    }

    for (const { comp, role } of powerDriveSpecs) {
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
      const direction: 'STOP' | 'FWD' | 'REV' =
        fwdOn && !revOn ? 'FWD' : revOn && !fwdOn ? 'REV' : 'STOP';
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
        devices.set(comp.id, { ...prevDev, drive: nextDrive });
        if (direction !== prevDir) {
          const normTag = normalizeTag(comp.tag);
          if (normTag) {
            nextEnergizedByTag.set(normTag, direction !== 'STOP');
          }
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
      } else if (prevDev.timer) {
        const updatedTimer = applyTimerEnergization(prevDev.timer, energized);
        devices.set(comp.id, {
          ...prevDev,
          coilEnergized: energized,
          timer: updatedTimer,
        });
        if (normTag) {
          if (energized && updatedTimer.kind !== 'flasher') {
            nextEnergizedByTag.set(normTag, true);
          } else if (updatedTimer.kind === 'flasher' && updatedTimer.timedActive) {
            nextEnergizedByTag.set(normTag, true);
          }
          if (
            (updatedTimer.kind === 'ton' || updatedTimer.kind === 'flasher') &&
            updatedTimer.timedActive
          ) {
            nextTonActiveByTag.set(normTag, true);
          } else if (updatedTimer.kind === 'tof' && updatedTimer.timedActive) {
            nextTofActiveByTag.set(normTag, true);
          }
        }
      }
    }

    // 6. Check fixed-point convergence across coils & timers
    const iterChangedTags = new Set<string>();
    const allTags = new Set<string>([
      ...energizedCoilsByTag.keys(),
      ...nextEnergizedByTag.keys(),
      ...tonActiveByTag.keys(),
      ...nextTonActiveByTag.keys(),
      ...tofActiveByTag.keys(),
      ...nextTofActiveByTag.keys(),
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
      if (coilChanged || tonChanged || tofChanged) {
        iterChangedTags.add(tag);
      }
    }

    // Commit next maps for next iteration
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

    if (iterChangedTags.size === 0) {
      // Converged!
      break;
    }

    changedTagsPerIter.push(iterChangedTags);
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

  // Publish converged coil states (both active and inactive) to SignalBus & step registered DomainModules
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

  // Build final component snapshots (including indicators, motors, and thermal overload flags)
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
        const a = getPinNetAndPot(comp.id, spec.role.pinA);
        const b = getPinNetAndPot(comp.id, spec.role.pinB);
        const energized =
          status === 'RUNNING' &&
          isTwoTerminalLoadEnergized(a.net, b.net, a.pots, b.pots);
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized,
        });
        break;
      }

      case 'coil': {
        const energized = dev?.coilEnergized ?? false;
        const snap: ComponentSnapshot = {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized,
          ...(spec.role.coilKind === 'impulse'
            ? { closed: dev?.impulseLatched ?? false }
            : {}),
          ...(dev?.timer ? { timer: dev.timer } : {}),
        };
        componentSnapshots.set(comp.id, snap);
        break;
      }

      case 'power_drive': {
        const drive = dev?.drive;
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
          if (spec.role.motorKind === '3ph_3t') {
            const u1 = getPinNetAndPot(comp.id, 'U1');
            const v1 = getPinNetAndPot(comp.id, 'V1');
            const w1 = getPinNetAndPot(comp.id, 'W1');
            motorEval = evaluateMotor3Ph3T(u1.pots, v1.pots, w1.pots);
          } else if (spec.role.motorKind === '3ph_6t') {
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
          } else {
            const u1 = getPinNetAndPot(comp.id, 'U1');
            const u2 = getPinNetAndPot(comp.id, 'U2');
            motorEval = evaluateMotor1Ph(u1.net, u2.net, u1.pots, u2.pots);
          }
        }
        componentSnapshots.set(comp.id, {
          id: comp.id,
          type: comp.type,
          tag: comp.tag,
          normalizedTag: normTag,
          energized:
            motorEval.state === 'RUNNING_CW' ||
            motorEval.state === 'RUNNING_CCW',
          motor: motorEval,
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
            (normTag !== '' && pressedNormalizedTags.has(normTag))
          : (ms?.actuated ?? false);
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
            ? (energizedCoilsByTag.get(normTag) ?? false)
            : spec.role.driver === 'ton'
              ? (tonActiveByTag.get(normTag) ?? false)
              : spec.role.driver === 'tof'
                ? (tofActiveByTag.get(normTag) ?? false)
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
    thermalTrippedByTag,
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
