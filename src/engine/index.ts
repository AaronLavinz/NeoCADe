export { DisjointSetUnion } from './dsu';
export {
  extractTopology,
  mergeCollinearWires,
  pinKey,
  type CircuitTopology,
  type TopologyVertex,
  type WireSubSegment,
} from './topology';
export {
  collectSourceInjections,
  detectShortCircuits,
  isAcPhase,
  isConflictingPair,
  propagatePotentials,
  type NetShortCircuit,
  type PotentialPair,
  type SourceInjection,
} from './potentials';
export {
  resolveShortCircuits,
  type ProtectionTripDecision,
  type ShortCircuitResolution,
  type ZeroImpedanceEdge,
} from './faultProtection';
export {
  lintComponentTags,
  normalizeTag,
  type LintingWarning,
} from './tagNormalizer';
export {
  DefaultSignalBus,
  type DomainModule,
  type SignalBus,
  type SignalValue,
} from './signalBus';
export { isTwoTerminalLoadEnergized } from './evaluators/coilsAndLamps';
export {
  advanceTimerClock,
  applyTimerEnergization,
  createInitialTimerState,
  DEFAULT_TIMER_DELAY_SEC,
  getTimerPresetMs,
  type TimerRuntimeState,
} from './evaluators/timers';
export {
  advanceThermalClock,
  createInitialThermalState,
  DEFAULT_THERMAL_TRIP_MS,
  getThermalTripMs,
  hasThermalPhaseLoss,
  type ThermalRuntimeState,
} from './evaluators/thermals';
export {
  evaluateMotor1Ph,
  evaluateMotor3Ph3T,
  evaluateMotor3Ph6T,
  type Motor6Terminals,
  type MotorConnectionMode,
  type MotorEvaluation,
  type MotorRunState,
} from './evaluators/motors';
export {
  createInitialRuntimeState,
  MAX_ITERATIONS,
  stepSimulation,
  type ComponentSnapshot,
  type DeviceRuntimeState,
  type DiagnosticEvent,
  type EngineRuntimeState,
  type ManualSwitchState,
  type ProtectionState,
  type SimulationAction,
  type SimulationInput,
  type SimulationStepResult,
} from './simulator';
