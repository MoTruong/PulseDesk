import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FLUSH_INTERVAL_SECONDS,
  computeEffectiveIdleSeconds,
  createTrackerBuffers,
  drainPendingForFlush,
  stepTrackerSecond,
} from './trackerCore';

test('stepTrackerSecond emits second 1 inputs once and matches drainPendingForFlush total', () => {
  const buffers = createTrackerBuffers();

  // Simulate user inputs during second 1
  buffers.secondInputs.keystrokes = 5;
  buffers.secondInputs.mouseClicks = 2;
  buffers.secondInputs.mouseMoves = 3;

  const tick1 = stepTrackerSecond(buffers, {
    isIdle: false,
    date: '2026-12-15',
    hour: 10,
  });

  assert.deepEqual(tick1, {
    date: '2026-12-15',
    hour: 10,
    activeDelta: 1,
    idleDelta: 0,
    keystrokesDelta: 5,
    mouseClicksDelta: 2,
    mouseMovesDelta: 3,
  });

  // Subsequent ticks with no new input must NOT re-emit second 1 inputs
  const tick2 = stepTrackerSecond(buffers, {
    isIdle: false,
    date: '2026-12-15',
    hour: 10,
  });

  assert.deepEqual(tick2, {
    date: '2026-12-15',
    hour: 10,
    activeDelta: 1,
    idleDelta: 0,
    keystrokesDelta: 0,
    mouseClicksDelta: 0,
    mouseMovesDelta: 0,
  });

  const tick3 = stepTrackerSecond(buffers, {
    isIdle: true,
    date: '2026-12-15',
    hour: 10,
  });

  assert.deepEqual(tick3, {
    date: '2026-12-15',
    hour: 10,
    activeDelta: 0,
    idleDelta: 1,
    keystrokesDelta: 0,
    mouseClicksDelta: 0,
    mouseMovesDelta: 0,
  });

  const flushed = drainPendingForFlush(buffers);
  assert.deepEqual(flushed, {
    activeSeconds: 2,
    idleSeconds: 1,
    keystrokes: 5,
    mouseClicks: 2,
    mouseMoves: 3,
  });

  // Buffers are zeroed after drain
  assert.equal(drainPendingForFlush(buffers), null);
});

test('computeEffectiveIdleSeconds uses osIdleSeconds directly when non-null even if domIdleSeconds is smaller', () => {
  assert.equal(computeEffectiveIdleSeconds(4, 300), 300);
  assert.equal(computeEffectiveIdleSeconds(25, 0), 0);
  assert.equal(computeEffectiveIdleSeconds(12, null), 12);
});

test('drainPendingForFlush drains pending plus un-ticked secondInputs and returns null when empty', () => {
  const buffers = createTrackerBuffers();
  assert.equal(drainPendingForFlush(buffers), null);

  stepTrackerSecond(buffers, {
    isIdle: false,
    date: '2026-12-15',
    hour: 14,
  });

  // Inputs recorded after the last 1s tick (before flush on pause/unload/hidden)
  buffers.secondInputs.keystrokes = 3;
  buffers.secondInputs.mouseClicks = 1;
  buffers.secondInputs.mouseMoves = 4;

  const snapshot = drainPendingForFlush(buffers);
  assert.deepEqual(snapshot, {
    activeSeconds: 1,
    idleSeconds: 0,
    keystrokes: 3,
    mouseClicks: 1,
    mouseMoves: 4,
  });

  assert.deepEqual(buffers.secondInputs, {
    keystrokes: 0,
    mouseClicks: 0,
    mouseMoves: 0,
  });
  assert.equal(drainPendingForFlush(buffers), null);
});

test('FLUSH_INTERVAL_SECONDS is between 30 and 60 seconds', () => {
  assert.ok(FLUSH_INTERVAL_SECONDS >= 30 && FLUSH_INTERVAL_SECONDS <= 60);
});
