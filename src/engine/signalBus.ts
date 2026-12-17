import { normalizeTag } from './tagNormalizer';

export type SignalValue = boolean | number;

/**
 * Coupling bus shared by normalized tag between the electrical core
 * and future domain sub-engines (Logic, Ladder, Grafcet, PLC, Pneumatics, 2D/3D).
 */
export interface SignalBus {
  getBoolean(tag: string): boolean;
  getNumber(tag: string): number | undefined;
  setSignal(tag: string, value: SignalValue): void;
  has(tag: string): boolean;
  entries(): ReadonlyMap<string, SignalValue>;
  clone(): SignalBus;
}

export class DefaultSignalBus implements SignalBus {
  private readonly signals: Map<string, SignalValue>;

  constructor(initial?: ReadonlyMap<string, SignalValue>) {
    this.signals = new Map(initial);
  }

  getBoolean(tag: string): boolean {
    const val = this.signals.get(normalizeTag(tag));
    if (typeof val === 'boolean') {
      return val;
    }
    if (typeof val === 'number') {
      return val !== 0;
    }
    return false;
  }

  getNumber(tag: string): number | undefined {
    const val = this.signals.get(normalizeTag(tag));
    return typeof val === 'number' ? val : undefined;
  }

  setSignal(tag: string, value: SignalValue): void {
    const normalized = normalizeTag(tag);
    if (!normalized) {
      return;
    }
    this.signals.set(normalized, value);
  }

  has(tag: string): boolean {
    return this.signals.has(normalizeTag(tag));
  }

  entries(): ReadonlyMap<string, SignalValue> {
    return this.signals;
  }

  clone(): SignalBus {
    return new DefaultSignalBus(this.signals);
  }
}

/**
 * Contract for pure TypeScript domain sub-engines (Phases 7–10).
 * Coupled to the electrical simulator exclusively through SignalBus.
 */
export interface DomainModule<TState = unknown> {
  readonly id: string;
  createInitialState(): TState;
  step(state: TState, bus: SignalBus, dtMs: number): TState;
}
