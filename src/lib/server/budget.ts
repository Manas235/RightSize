import type { KeyValue } from "./kv";

/** Money is tracked as integer micro-dollars so the counter never accumulates float error. */
export const MICRO = 1_000_000;

export class BudgetExceededError extends Error {
  constructor() {
    super("Daily AI budget reached");
    this.name = "BudgetExceededError";
  }
}

export interface Reservation {
  key: string;
  reservedMicro: number;
}

/**
 * Global daily spend cap for the LLM key.
 *
 * Before a call we reserve its worst-case cost with one atomic INCRBY. If the new
 * total would pass the cap we immediately give it back and refuse, so concurrent
 * requests can never jointly overshoot. After the call we replace the reservation
 * with the real cost from the usage block. If the call fails we keep the whole
 * reservation, because we can't prove nothing was billed.
 */
export class DailyBudget {
  constructor(
    private kv: KeyValue,
    private capUsd: number,
    private now: () => Date = () => new Date(),
  ) {}

  private key() {
    return `llm-spend:${this.now().toISOString().slice(0, 10)}`;
  }

  async reserve(worstCaseUsd: number): Promise<Reservation> {
    const reservedMicro = Math.ceil(worstCaseUsd * MICRO);
    if (reservedMicro <= 0) throw new Error("Reservation must be positive");
    const key = this.key();
    const total = await this.kv.incrBy(key, reservedMicro, 2 * 86_400);
    if (total > this.capUsd * MICRO) {
      await this.kv.incrBy(key, -reservedMicro, 2 * 86_400);
      throw new BudgetExceededError();
    }
    return { key, reservedMicro };
  }

  async settle(reservation: Reservation, actualUsd: number): Promise<void> {
    const actualMicro = Math.ceil(Math.max(0, actualUsd) * MICRO);
    const delta = actualMicro - reservation.reservedMicro;
    if (delta !== 0) await this.kv.incrBy(reservation.key, delta, 2 * 86_400);
  }

  async spentUsd(): Promise<number> {
    return (await this.kv.incrBy(this.key(), 0, 2 * 86_400)) / MICRO;
  }
}
