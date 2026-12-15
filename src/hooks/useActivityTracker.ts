import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppSettings, TrackerState } from '../types/activity';
import { getTodayDateKey } from '../utils/activityStats';
import { persistActivityTick } from '../services/localStore';
import {
  FLUSH_INTERVAL_SECONDS,
  computeEffectiveIdleSeconds,
  createTrackerBuffers,
  drainPendingForFlush,
  stepTrackerSecond,
  type LocalTickPayload,
  type TrackerBuffers,
} from './trackerCore';

interface UseActivityTrackerParams {
  settings: AppSettings;
  enabled: boolean;
  onLocalTick: (tick: LocalTickPayload) => void;
}

export function useActivityTracker({
  settings,
  enabled,
  onLocalTick,
}: UseActivityTrackerParams) {
  const [isPaused, setIsPaused] = useState(false);
  const [trackerState, setTrackerState] = useState<TrackerState>('active');
  const [secondsSinceInput, setSecondsSinceInput] = useState(0);

  const lastInteractionAtRef = useRef<number>(Date.now());
  const lastMouseMoveAtRef = useRef<number>(0);
  const buffersRef = useRef<TrackerBuffers>(createTrackerBuffers());

  const onLocalTickRef = useRef(onLocalTick);
  onLocalTickRef.current = onLocalTick;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;

  const flushPending = useCallback(async () => {
    const snapshot = drainPendingForFlush(buffersRef.current);
    if (!snapshot) {
      return;
    }

    const now = new Date();
    await persistActivityTick({
      date: getTodayDateKey(now),
      hour: now.getHours(),
      activeSecondsDelta: snapshot.activeSeconds,
      idleSecondsDelta: snapshot.idleSeconds,
      keystrokesDelta: snapshot.keystrokes,
      mouseClicksDelta: snapshot.mouseClicks,
      mouseMovesDelta: snapshot.mouseMoves,
    });
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const recordKey = () => {
      if (isPausedRef.current) return;
      lastInteractionAtRef.current = Date.now();
      buffersRef.current.secondInputs.keystrokes += 1;
      setSecondsSinceInput(0);
      setTrackerState('active');
    };

    const recordClick = () => {
      if (isPausedRef.current) return;
      lastInteractionAtRef.current = Date.now();
      buffersRef.current.secondInputs.mouseClicks += 1;
      setSecondsSinceInput(0);
      setTrackerState('active');
    };

    const recordMove = () => {
      if (isPausedRef.current) return;
      const now = Date.now();
      if (now - lastMouseMoveAtRef.current < 350) return;
      lastMouseMoveAtRef.current = now;
      lastInteractionAtRef.current = now;
      buffersRef.current.secondInputs.mouseMoves += 1;
      setSecondsSinceInput(0);
      setTrackerState('active');
    };

    window.addEventListener('keydown', recordKey, { passive: true });
    window.addEventListener('mousedown', recordClick, { passive: true });
    window.addEventListener('mousemove', recordMove, { passive: true });
    window.addEventListener('wheel', recordMove, { passive: true });
    window.addEventListener('touchstart', recordClick, { passive: true });

    let flushTickCount = 0;

    const intervalId = window.setInterval(async () => {
      if (isPausedRef.current) {
        setTrackerState('paused');
        return;
      }

      const now = Date.now();
      const domIdle = Math.floor((now - lastInteractionAtRef.current) / 1000);
      let osIdle: number | null = null;

      // Inside Electron desktop app, query OS-level keyboard/mouse idle seconds
      if (window.pulseDeskDesktop?.getSystemIdleSeconds) {
        try {
          osIdle = await window.pulseDeskDesktop.getSystemIdleSeconds();
        } catch {
          // Fall back to DOM interaction timestamp
        }
      }

      const idleSec = computeEffectiveIdleSeconds(domIdle, osIdle);

      const isHiddenAway =
        settingsRef.current.trackWindowFocus &&
        !window.pulseDeskDesktop &&
        document.visibilityState === 'hidden';

      const isIdle = isHiddenAway || idleSec >= settingsRef.current.idleThresholdSeconds;
      setSecondsSinceInput(idleSec);
      setTrackerState(isIdle ? 'idle' : 'active');

      const dateObj = new Date();
      const tick = stepTrackerSecond(buffersRef.current, {
        isIdle,
        date: getTodayDateKey(dateObj),
        hour: dateObj.getHours(),
      });
      onLocalTickRef.current(tick);

      flushTickCount += 1;
      if (flushTickCount >= FLUSH_INTERVAL_SECONDS) {
        flushTickCount = 0;
        void flushPending();
      }
    }, 1000);

    const handleBeforeUnload = () => {
      void flushPending();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushPending();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('keydown', recordKey);
      window.removeEventListener('mousedown', recordClick);
      window.removeEventListener('mousemove', recordMove);
      window.removeEventListener('wheel', recordMove);
      window.removeEventListener('touchstart', recordClick);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void flushPending();
    };
  }, [enabled, flushPending]);

  const togglePause = useCallback(() => {
    setIsPaused((prev) => {
      const next = !prev;
      if (!next) {
        lastInteractionAtRef.current = Date.now();
        setSecondsSinceInput(0);
        setTrackerState('active');
      } else {
        setTrackerState('paused');
        void flushPending();
      }
      return next;
    });
  }, [flushPending]);

  return {
    trackerState,
    isPaused,
    secondsSinceInput,
    togglePause,
  };
}
