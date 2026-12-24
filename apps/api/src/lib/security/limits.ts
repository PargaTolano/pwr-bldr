// Limits on attempts, kept in the API's memory (008 research R16). There is one API process, and a
// restart clears them.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export interface Clock {
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/** The times of recent events per key, dropped once older than an hour. */
class Events {
  private readonly map = new Map<string, number[]>();

  recent(key: string, window: number, now: number): number[] {
    return (this.map.get(key) ?? []).filter((t) => now - t < window);
  }

  add(key: string, now: number) {
    this.map.set(key, [...this.recent(key, HOUR, now), now]);
    if (this.map.size > 10_000) {
      for (const [k, times] of this.map) if (now - times[times.length - 1]! >= HOUR) this.map.delete(k);
    }
  }

  clear(key?: string) {
    if (key === undefined) this.map.clear();
    else this.map.delete(key);
  }
}

export class Limits {
  private readonly codes = new Events();
  private readonly messages = new Events();
  private readonly passwords = new Map<string, { wrong: number; at: number }>();
  private readonly queue = new Map<string, Promise<unknown>>();

  constructor(private readonly clock: Clock = realClock) {}

  /** Seconds to wait before another code may be tried; 0 when one may (5 wrong in 15 minutes). */
  codeWait(key: string): number {
    const now = this.clock.now();
    const wrong = this.codes.recent(key, 15 * MINUTE, now);
    return wrong.length < 5 ? 0 : Math.ceil((wrong[wrong.length - 5]! + 15 * MINUTE - now) / 1000);
  }

  wrongCode(key: string) {
    this.codes.add(key, this.clock.now());
  }

  /** Seconds to wait before another message may be sent: one per 60 seconds and 5 per hour. */
  messageWait(key: string): number {
    const now = this.clock.now();
    const sent = this.messages.recent(key, HOUR, now);
    const last = sent[sent.length - 1];
    const gap = last === undefined ? 0 : last + MINUTE - now;
    const hour = sent.length < 5 ? 0 : sent[sent.length - 5]! + HOUR - now;
    return Math.max(0, Math.ceil(Math.max(gap, hour) / 1000));
  }

  messageSent(key: string) {
    this.messages.add(key, this.clock.now());
  }

  /**
   * Runs a password check for one typed email and caller address. From the third wrong password in a
   * row the next one waits 1 second, doubling to 30. It never refuses, and a right one clears the
   * count. Attempts of the same pair run one at a time (FR-086).
   */
  async password<T>(email: string, address: string, check: () => Promise<{ right: boolean; value: T }>): Promise<T> {
    const key = `${email}\n${address}`;
    const run = async () => {
      const now = this.clock.now();
      const entry = this.passwords.get(key);
      const wrong = entry && now - entry.at < HOUR ? entry.wrong : 0;
      if (wrong >= 3) await this.clock.sleep(Math.min(2 ** (wrong - 3), 30) * 1000);
      const { right, value } = await check();
      if (right) this.passwords.delete(key);
      else this.passwords.set(key, { wrong: wrong + 1, at: this.clock.now() });
      if (this.passwords.size > 10_000) {
        for (const [k, e] of this.passwords) if (this.clock.now() - e.at >= HOUR) this.passwords.delete(k);
      }
      return value;
    };
    const next = (this.queue.get(key) ?? Promise.resolve()).then(run, run);
    this.queue.set(key, next);
    try {
      return await next;
    } finally {
      if (this.queue.get(key) === next) this.queue.delete(key);
    }
  }

  reset() {
    this.codes.clear();
    this.messages.clear();
    this.passwords.clear();
  }
}

export const limits = new Limits();
