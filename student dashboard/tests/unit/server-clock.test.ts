import test from 'node:test';
import assert from 'node:assert/strict';
import { ServerClock } from '../../src/lib/server-clock';

test('ServerClock compensates for skewed device clock (+/- 10 min)', () => {
  const clock = new ServerClock();
  const realServerNow = new Date('2026-11-16T12:00:00Z').getTime();
  const skewedDeviceNow = realServerNow - 10 * 60_000; // Device 10 min slow
  const deadlineIso = new Date(realServerNow + 30 * 60_000).toISOString();

  clock.sync(new Date(realServerNow).toISOString(), skewedDeviceNow);
  assert.equal(clock.getOffsetMs(), 10 * 60_000);
  assert.equal(clock.getRemainingMs(deadlineIso, skewedDeviceNow), 30 * 60_000);

  // Device 10 min fast
  const fastDeviceNow = realServerNow + 10 * 60_000;
  clock.sync(new Date(realServerNow).toISOString(), fastDeviceNow);
  assert.equal(clock.getOffsetMs(), -10 * 60_000);
  assert.equal(clock.getRemainingMs(deadlineIso, fastDeviceNow), 30 * 60_000);
});
