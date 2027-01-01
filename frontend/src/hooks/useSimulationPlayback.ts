import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import { firstEventAfter } from "../services/timeline";

export interface SimulationPlayback {
  currentTime: number;
  currentTimeRef: MutableRefObject<number>;
  statusTime: number;
  isPlaying: boolean;
  speed: number;
  play: () => void;
  pause: () => void;
  stepForward: () => void;
  stepBackward: () => void;
  reset: () => void;
  seekTo: (time: number) => void;
  setSpeed: (speed: number) => void;
}

interface UseSimulationPlaybackOptions {
  startTime: number;
  endTime: number;
  eventTimes: number[];
  timelineKey: ExecutionSegmentKey;
  onFrame: (time: number) => void;
}

type ExecutionSegmentKey = object;

export function useSimulationPlayback({
  startTime,
  endTime,
  eventTimes,
  timelineKey,
  onFrame,
}: UseSimulationPlaybackOptions): SimulationPlayback {
  const [currentTime, setCurrentTime] = useState(startTime);
  const [statusTime, setStatusTime] = useState(startTime);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeedState] = useState(1);
  const currentTimeRef = useRef(startTime);
  const speedRef = useRef(speed);
  const reducedMotionRef = useRef(false);
  const nextEventIndexRef = useRef(firstEventAfter(eventTimes, startTime));
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;
  speedRef.current = speed;

  useEffect(() => {
    if (typeof window.matchMedia !== "function") {
      return;
    }
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => {
      reducedMotionRef.current = preference.matches;
    };
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  const seekTo = useCallback(
    (time: number) => {
      const nextTime = Number.isFinite(time)
        ? Math.min(endTime, Math.max(startTime, time))
        : startTime;
      currentTimeRef.current = nextTime;
      nextEventIndexRef.current = firstEventAfter(eventTimes, nextTime);
      setCurrentTime(nextTime);
      setStatusTime(nextTime);
      onFrameRef.current(nextTime);
    },
    [endTime, eventTimes, startTime],
  );

  useLayoutEffect(() => {
    setIsPlaying(false);
    currentTimeRef.current = startTime;
    nextEventIndexRef.current = firstEventAfter(eventTimes, startTime);
    setCurrentTime(startTime);
    setStatusTime(startTime);
    onFrameRef.current(startTime);
  }, [eventTimes, startTime, timelineKey]);

  useEffect(() => {
    if (!isPlaying || endTime <= startTime) {
      return;
    }

    let frameId = 0;
    let previousFrameTime: number | undefined;
    let lastPublishedTime = 0;

    function animate(frameTime: number) {
      if (previousFrameTime === undefined) {
        previousFrameTime = frameTime;
      }
      const elapsedSeconds = (frameTime - previousFrameTime) / 1000;
      previousFrameTime = frameTime;
      const previousTime = currentTimeRef.current;
      const nextTime = Math.min(
        endTime,
        previousTime + elapsedSeconds * speedRef.current,
      );
      currentTimeRef.current = nextTime;

      let crossedEvent = false;
      while (
        nextEventIndexRef.current < eventTimes.length &&
        eventTimes[nextEventIndexRef.current] <= nextTime
      ) {
        nextEventIndexRef.current += 1;
        crossedEvent = true;
      }
      const shouldPublishTime = frameTime - lastPublishedTime >= 100;
      if (crossedEvent) {
        setStatusTime(nextTime);
        setCurrentTime(nextTime);
        lastPublishedTime = frameTime;
      } else if (shouldPublishTime) {
        setCurrentTime(nextTime);
        lastPublishedTime = frameTime;
      }
      if (
        !reducedMotionRef.current ||
        crossedEvent ||
        shouldPublishTime ||
        nextTime >= endTime
      ) {
        onFrameRef.current(nextTime);
      }

      if (nextTime >= endTime) {
        setStatusTime(endTime);
        setCurrentTime(endTime);
        setIsPlaying(false);
        return;
      }
      frameId = requestAnimationFrame(animate);
    }

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [endTime, eventTimes, isPlaying, startTime]);

  const play = useCallback(() => {
    if (endTime <= startTime) {
      return;
    }
    if (currentTimeRef.current >= endTime) {
      seekTo(startTime);
    }
    setIsPlaying(true);
  }, [endTime, seekTo, startTime]);

  const pause = useCallback(() => setIsPlaying(false), []);

  const stepForward = useCallback(() => {
    if (!isPlaying) {
      seekTo(Math.min(endTime, currentTimeRef.current + 1));
    }
  }, [endTime, isPlaying, seekTo]);

  const stepBackward = useCallback(() => {
    if (!isPlaying) {
      seekTo(Math.max(startTime, currentTimeRef.current - 1));
    }
  }, [isPlaying, seekTo, startTime]);

  const reset = useCallback(() => {
    setIsPlaying(false);
    seekTo(startTime);
  }, [seekTo, startTime]);

  const updateSpeed = useCallback((nextSpeed: number) => {
    if ([0.5, 1, 2, 4, 8].includes(nextSpeed)) {
      speedRef.current = nextSpeed;
      setSpeedState(nextSpeed);
    }
  }, []);

  return {
    currentTime,
    currentTimeRef,
    statusTime,
    isPlaying,
    speed,
    play,
    pause,
    stepForward,
    stepBackward,
    reset,
    seekTo,
    setSpeed: updateSpeed,
  };
}
