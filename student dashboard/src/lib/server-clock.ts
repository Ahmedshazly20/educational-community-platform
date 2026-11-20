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
