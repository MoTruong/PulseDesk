import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppSettings, TrackerState } from '../types/activity';
import { getTodayDateKey } from '../utils/activityStats';
import { persistActivityTick } from '../services/localStore';

interface PendingDeltas {
  activeSeconds: number;
  idleSeconds: number;
  keystrokes: number;
  mouseClicks: number;
  mouseMoves: number;
}

interface UseActivityTrackerParams {
  settings: AppSettings;
  enabled: boolean;
  onLocalTick: (tick: {
    date: string;
    hour: number;
    activeDelta: number;
    idleDelta: number;
    keystrokesDelta: number;
    mouseClicksDelta: number;
    mouseMovesDelta: number;
  }) => void;
}

export function useActivityTracker({
  settings,
  enabled,
  onLocalTick,
}: UseActivityTrackerParams) {
  const [isPaused, setIsPaused] = useState(false);
  const [trackerState, setTrackerState] = useState<TrackerState>('active');
  const [secondsSinceInput, setSecondsSinceInput] = useState(0);
  const [sessionActiveSeconds, setSessionActiveSeconds] = useState(0);
  const [sessionIdleSeconds, setSessionIdleSeconds] = useState(0);
  const [lastInputType, setLastInputType] = useState<'keyboard' | 'mouse' | 'idle'>('mouse');

  const lastInteractionAtRef = useRef<number>(Date.now());
  const lastMouseMoveAtRef = useRef<number>(0);
  const pendingRef = useRef<PendingDeltas>({
    activeSeconds: 0,
    idleSeconds: 0,
    keystrokes: 0,
    mouseClicks: 0,
    mouseMoves: 0,
  });
  const onLocalTickRef = useRef(onLocalTick);
  onLocalTickRef.current = onLocalTick;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;

  const flushPending = useCallback(async () => {
    const p = pendingRef.current;
    if (
      p.activeSeconds === 0 &&
      p.idleSeconds === 0 &&
      p.keystrokes === 0 &&
      p.mouseClicks === 0 &&
      p.mouseMoves === 0
    ) {
      return;
    }

    const snapshot = { ...p };
    pendingRef.current = {
      activeSeconds: 0,
      idleSeconds: 0,
      keystrokes: 0,
      mouseClicks: 0,
      mouseMoves: 0,
    };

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
      pendingRef.current.keystrokes += 1;
      setLastInputType('keyboard');
      setSecondsSinceInput(0);
      setTrackerState('active');
    };

    const recordClick = () => {
      if (isPausedRef.current) return;
      lastInteractionAtRef.current = Date.now();
      pendingRef.current.mouseClicks += 1;
      setLastInputType('mouse');
      setSecondsSinceInput(0);
      setTrackerState('active');
    };

    const recordMove = () => {
      if (isPausedRef.current) return;
      const now = Date.now();
      if (now - lastMouseMoveAtRef.current < 350) return;
      lastMouseMoveAtRef.current = now;
      lastInteractionAtRef.current = now;
      pendingRef.current.mouseMoves += 1;
      setLastInputType('mouse');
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
      let idleSec = Math.floor((now - lastInteractionAtRef.current) / 1000);

      // Inside Electron desktop app, query OS-level keyboard/mouse idle seconds
      if (window.pulseDeskDesktop?.getSystemIdleSeconds) {
        try {
          const osIdle = await window.pulseDeskDesktop.getSystemIdleSeconds();
          idleSec = Math.min(idleSec, osIdle);
        } catch {
          // Fall back to DOM interaction timestamp
        }
      }

      const isHiddenAway =
        settingsRef.current.trackWindowFocus &&
        !window.pulseDeskDesktop &&
        document.visibilityState === 'hidden';

      const isIdle = isHiddenAway || idleSec >= settingsRef.current.idleThresholdSeconds;
      setSecondsSinceInput(idleSec);

      const dateObj = new Date();
      const dateKey = getTodayDateKey(dateObj);
      const hour = dateObj.getHours();

      const keyDelta = pendingRef.current.keystrokes;
      const clickDelta = pendingRef.current.mouseClicks;
      const moveDelta = pendingRef.current.mouseMoves;

      if (isIdle) {
        setTrackerState('idle');
        setLastInputType('idle');
        setSessionIdleSeconds((prev) => prev + 1);
        pendingRef.current.idleSeconds += 1;

        onLocalTickRef.current({
          date: dateKey,
          hour,
          activeDelta: 0,
          idleDelta: 1,
          keystrokesDelta: 0,
          mouseClicksDelta: 0,
          mouseMovesDelta: 0,
        });
      } else {
        setTrackerState('active');
        setSessionActiveSeconds((prev) => prev + 1);
        pendingRef.current.activeSeconds += 1;

        onLocalTickRef.current({
          date: dateKey,
          hour,
          activeDelta: 1,
          idleDelta: 0,
          keystrokesDelta: keyDelta,
          mouseClicksDelta: clickDelta,
          mouseMovesDelta: moveDelta,
        });
      }

      flushTickCount += 1;
      if (flushTickCount >= 5) {
        flushTickCount = 0;
        void flushPending();
      }
    }, 1000);

    const handleBeforeUnload = () => {
      void flushPending();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('keydown', recordKey);
      window.removeEventListener('mousedown', recordClick);
      window.removeEventListener('mousemove', recordMove);
      window.removeEventListener('wheel', recordMove);
      window.removeEventListener('touchstart', recordClick);
      window.removeEventListener('beforeunload', handleBeforeUnload);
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

  const markAwayNow = useCallback(() => {
    if (isPausedRef.current) return;
    const thresholdMs = (settingsRef.current.idleThresholdSeconds + 1) * 1000;
    lastInteractionAtRef.current = Date.now() - thresholdMs;
    setSecondsSinceInput(settingsRef.current.idleThresholdSeconds + 1);
    setTrackerState('idle');
    setLastInputType('idle');
  }, []);

  return {
    trackerState,
    isPaused,
    secondsSinceInput,
    sessionActiveSeconds,
    sessionIdleSeconds,
    lastInputType,
    togglePause,
    markAwayNow,
  };
}
