export const FLUSH_INTERVAL_SECONDS = 30;

export interface SecondInputs {
  keystrokes: number;
  mouseClicks: number;
  mouseMoves: number;
}

export interface PendingDeltas {
  activeSeconds: number;
  idleSeconds: number;
  keystrokes: number;
  mouseClicks: number;
  mouseMoves: number;
}

export interface TrackerBuffers {
  secondInputs: SecondInputs;
  pending: PendingDeltas;
}

export interface LocalTickPayload {
  date: string;
  hour: number;
  activeDelta: number;
  idleDelta: number;
  keystrokesDelta: number;
  mouseClicksDelta: number;
  mouseMovesDelta: number;
}

/**
 * Allocates fresh per-second input and pending-flush buffers for the tracker.
 */
export function createTrackerBuffers(): TrackerBuffers {
  return {
    secondInputs: {
      keystrokes: 0,
      mouseClicks: 0,
      mouseMoves: 0,
    },
    pending: {
      activeSeconds: 0,
      idleSeconds: 0,
      keystrokes: 0,
      mouseClicks: 0,
      mouseMoves: 0,
    },
  };
}

/**
 * Resolves effective idle seconds, preferring OS-level idle time in Electron
 * over DOM interaction timestamps (which lag during screen lock/sleep or other apps).
 */
export function computeEffectiveIdleSeconds(
  domIdleSeconds: number,
  osIdleSeconds: number | null
): number {
  return osIdleSeconds !== null ? osIdleSeconds : domIdleSeconds;
}

/**
 * Advances the tracker by one second: drains secondInputs once into pending,
 * increments activeSeconds or idleSeconds, and returns the local 1s tick payload.
 */
export function stepTrackerSecond(
  buffers: TrackerBuffers,
  params: { isIdle: boolean; date: string; hour: number }
): LocalTickPayload {
  const { isIdle, date, hour } = params;
  const keystrokesDelta = buffers.secondInputs.keystrokes;
  const mouseClicksDelta = buffers.secondInputs.mouseClicks;
  const mouseMovesDelta = buffers.secondInputs.mouseMoves;

  buffers.secondInputs.keystrokes = 0;
  buffers.secondInputs.mouseClicks = 0;
  buffers.secondInputs.mouseMoves = 0;

  buffers.pending.keystrokes += keystrokesDelta;
  buffers.pending.mouseClicks += mouseClicksDelta;
  buffers.pending.mouseMoves += mouseMovesDelta;

  const activeDelta = isIdle ? 0 : 1;
  const idleDelta = isIdle ? 1 : 0;

  buffers.pending.activeSeconds += activeDelta;
  buffers.pending.idleSeconds += idleDelta;

  return {
    date,
    hour,
    activeDelta,
    idleDelta,
    keystrokesDelta,
    mouseClicksDelta,
    mouseMovesDelta,
  };
}

/**
 * Drains any remaining un-ticked secondInputs into pending, returns a snapshot
 * of accumulated deltas (or null if all counters are zero), and zeroes both buffers.
 */
export function drainPendingForFlush(buffers: TrackerBuffers): PendingDeltas | null {
  const sec = buffers.secondInputs;
  if (sec.keystrokes > 0 || sec.mouseClicks > 0 || sec.mouseMoves > 0) {
    buffers.pending.keystrokes += sec.keystrokes;
    buffers.pending.mouseClicks += sec.mouseClicks;
    buffers.pending.mouseMoves += sec.mouseMoves;
    sec.keystrokes = 0;
    sec.mouseClicks = 0;
    sec.mouseMoves = 0;
  }

  const p = buffers.pending;
  if (
    p.activeSeconds === 0 &&
    p.idleSeconds === 0 &&
    p.keystrokes === 0 &&
    p.mouseClicks === 0 &&
    p.mouseMoves === 0
  ) {
    return null;
  }

  const snapshot: PendingDeltas = {
    activeSeconds: p.activeSeconds,
    idleSeconds: p.idleSeconds,
    keystrokes: p.keystrokes,
    mouseClicks: p.mouseClicks,
    mouseMoves: p.mouseMoves,
  };

  p.activeSeconds = 0;
  p.idleSeconds = 0;
  p.keystrokes = 0;
  p.mouseClicks = 0;
  p.mouseMoves = 0;

  return snapshot;
}
