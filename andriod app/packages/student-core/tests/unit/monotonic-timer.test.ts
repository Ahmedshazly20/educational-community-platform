import { MonotonicExamTimer, ServerClock } from '../../src/lib/server-clock';

describe('MonotonicExamTimer (G13)', () => {
  let monotonicNow = 100000;
  let deviceClockNow = 1700000000000;

  beforeEach(() => {
    monotonicNow = 100000;
    deviceClockNow = 1700000000000;
  });

  it('accurately counts down elapsed seconds based on performance.now()', () => {
    const timer = new MonotonicExamTimer(3600, () => monotonicNow);
    expect(timer.getRemainingSeconds()).toBe(3600);

    // 10 seconds pass monotonically
    monotonicNow += 10000;
    expect(timer.getRemainingSeconds()).toBe(3590);

    // 50 seconds pass
    monotonicNow += 50000;
    expect(timer.getRemainingSeconds()).toBe(3540);
  });

  it('G13: changing device clock forward +1 hour has ZERO effect on remaining time', () => {
    const timer = new MonotonicExamTimer(1800, () => monotonicNow);
    expect(timer.getRemainingSeconds()).toBe(1800);

    // 30 seconds of actual time pass
    monotonicNow += 30000;

    // Student tampers with device clock: jumps forward by 1 hour (+3,600,000 ms)
    deviceClockNow += 3600000;

    // Timer must still show 1800 - 30 = 1770 seconds remaining!
    expect(timer.getRemainingSeconds()).toBe(1770);
  });

  it('G13: changing device clock backward -1 hour has ZERO effect on remaining time', () => {
    const timer = new MonotonicExamTimer(1800, () => monotonicNow);

    // 20 seconds pass
    monotonicNow += 20000;

    // Student jumps device clock backward by 1 hour (-3,600,000 ms)
    deviceClockNow -= 3600000;

    // Timer must still show 1800 - 20 = 1780 seconds remaining!
    expect(timer.getRemainingSeconds()).toBe(1780);
  });

  it('correctly reports expiration and clamps to 0', () => {
    const timer = new MonotonicExamTimer(10, () => monotonicNow);
    expect(timer.isExpired()).toBe(false);

    monotonicNow += 10500;
    expect(timer.isExpired()).toBe(true);
    expect(timer.getRemainingSeconds()).toBe(0);
    expect(timer.getRemainingMs()).toBe(0);
  });

  it('handles resync from server heartbeat accurately', () => {
    const timer = new MonotonicExamTimer(600, () => monotonicNow);

    monotonicNow += 30000;
    expect(timer.getRemainingSeconds()).toBe(570);

    // Server heartbeat says remaining is 565 seconds
    timer.resync(565);
    expect(timer.getRemainingSeconds()).toBe(565);

    monotonicNow += 15000;
    expect(timer.getRemainingSeconds()).toBe(550);
  });
});

describe('ServerClock', () => {
  it('computes offset and synchronizes with server timestamp', () => {
    const clock = new ServerClock();
    const serverIso = '2026-11-17T12:00:00.000Z';
    const serverMs = new Date(serverIso).getTime();
    const localMs = serverMs - 5000; // Local device is 5 seconds behind

    clock.sync(serverIso, localMs);
    expect(clock.getOffsetMs()).toBe(5000);
    expect(clock.nowMs(localMs)).toBe(serverMs);
  });
});
