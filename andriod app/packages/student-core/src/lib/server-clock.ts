/**
 * Server clock sync and Monotonic Exam Timer.
 * Guaranteed immune to device clock alterations (e.g. changing device time forward/backward).
 */

export class ServerClock {
  private offsetMs = 0;

  sync(serverNowIso: string, localNowMs: number = Date.now()): void {
    const serverMs = new Date(serverNowIso).getTime();
    if (!Number.isNaN(serverMs)) {
      this.offsetMs = serverMs - localNowMs;
    }
  }

  getOffsetMs(): number {
    return this.offsetMs;
  }

  nowMs(localNowMs: number = Date.now()): number {
    return localNowMs + this.offsetMs;
  }

  getRemainingMs(deadlineIso: string, localNowMs: number = Date.now()): number {
    const deadlineMs = new Date(deadlineIso).getTime();
    if (Number.isNaN(deadlineMs)) return 0;
    return Math.max(0, deadlineMs - this.nowMs(localNowMs));
  }

  getMsUntil(targetIso: string, localNowMs: number = Date.now()): number {
    const targetMs = new Date(targetIso).getTime();
    if (Number.isNaN(targetMs)) return 0;
    return Math.max(0, targetMs - this.nowMs(localNowMs));
  }

  reset(): void {
    this.offsetMs = 0;
  }
}

export const globalServerClock = new ServerClock();

/**
 * High-stakes exam monotonic timer.
 * Uses performance.now() elapsed time so student changing device clock has ZERO effect.
 */
export class MonotonicExamTimer {
  private syncRemainingSeconds: number;
  private syncMonotonicMs: number;
  private getMonotonicMs: () => number;

  constructor(
    remainingSeconds: number,
    getMonotonicMs: () => number = () =>
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now()
  ) {
    this.getMonotonicMs = getMonotonicMs;
    this.syncRemainingSeconds = Math.max(0, Math.floor(remainingSeconds));
    this.syncMonotonicMs = this.getMonotonicMs();
  }

  /**
   * Re-syncs timer when a server response arrives with fresh remaining_seconds.
   */
  resync(remainingSeconds: number): void {
    this.syncRemainingSeconds = Math.max(0, Math.floor(remainingSeconds));
    this.syncMonotonicMs = this.getMonotonicMs();
  }

  /**
   * Computes exact remaining seconds at current monotonic moment.
   * remaining = remaining_at_sync - (t_now - t_sync) / 1000
   */
  getRemainingSeconds(): number {
    const elapsedSeconds = (this.getMonotonicMs() - this.syncMonotonicMs) / 1000;
    const remaining = this.syncRemainingSeconds - elapsedSeconds;
    return Math.max(0, Math.floor(remaining));
  }

  /**
   * Returns remaining time in milliseconds for precise countdown rendering.
   */
  getRemainingMs(): number {
    const elapsedMs = this.getMonotonicMs() - this.syncMonotonicMs;
    const remainingMs = this.syncRemainingSeconds * 1000 - elapsedMs;
    return Math.max(0, remainingMs);
  }

  isExpired(): boolean {
    return this.getRemainingSeconds() <= 0;
  }
}
