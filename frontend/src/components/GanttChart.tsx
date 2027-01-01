import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { useSimulationPlayback } from "../hooks/useSimulationPlayback";
import type {
  ExecutionSegment,
  ProcessInput,
} from "../types/scheduling";
import {
  buildTimelineEventTimes,
  findSegmentIndexAtTime,
  firstSegmentEndingAfter,
} from "../services/timeline";
import {
  processColorForId,
  processColorForIndex,
} from "../services/processColors";
import { ProcessStatusPanel } from "./ProcessStatusPanel";

interface GanttChartProps {
  segments: ExecutionSegment[];
  processes: ProcessInput[];
}

const playbackSpeeds = [0.5, 1, 2, 4, 8];
const minimumTrackWidth = 800;
const pixelsPerTimeUnit = 24;
const maximumTrackWidth = 1_000_000;

export function GanttChart({ segments, processes }: GanttChartProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const scrollFrameRef = useRef<number | null>(null);
  const playingRef = useRef(false);
  const scrollMetricsRef = useRef({ left: 0, width: minimumTrackWidth });
  const [viewportWidth, setViewportWidth] = useState(minimumTrackWidth);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const startTime = 0;
  const endTime = useMemo(
    () =>
      segments.reduce(
        (latest, segment) => Math.max(latest, segment.endTime),
        0,
      ),
    [segments],
  );
  const duration = Math.max(1, endTime - startTime);
  const trackWidth = Math.max(
    viewportWidth,
    Math.min(duration * pixelsPerTimeUnit, maximumTrackWidth),
  );
  const pixelsPerUnit = trackWidth / duration;
  const eventTimes = useMemo(
    () => buildTimelineEventTimes(segments, processes, startTime, endTime),
    [endTime, processes, segments],
  );
  const processColors = useMemo(
    () => makeProcessColors(processes, segments),
    [processes, segments],
  );
  const legend = useMemo(() => makeLegend(segments), [segments]);

  const updatePlayhead = useCallback(
    (time: number) => {
      playheadRef.current?.style.setProperty(
        "--playhead-offset",
        `${(time - startTime) * pixelsPerUnit}px`,
      );

      const scrollElement = scrollRef.current;
      if (playingRef.current && scrollElement) {
        const position = (time - startTime) * pixelsPerUnit;
        const metrics = scrollMetricsRef.current;
        if (position > metrics.left + metrics.width * 0.82) {
          const nextLeft = Math.min(
            Math.max(0, trackWidth - metrics.width),
            Math.max(0, position - metrics.width * 0.72),
          );
          scrollElement.scrollLeft = nextLeft;
          metrics.left = nextLeft;
        }
      }
    },
    [pixelsPerUnit, startTime, trackWidth],
  );

  const playback = useSimulationPlayback({
    startTime,
    endTime,
    eventTimes,
    timelineKey: segments,
    onFrame: updatePlayhead,
  });
  playingRef.current = playback.isPlaying;

  const activeIndex = findSegmentIndexAtTime(
    segments,
    playback.currentTime,
  );
  const activeSegment = activeIndex >= 0 ? segments[activeIndex] : undefined;
  const runningProcessId =
    activeSegment && !activeSegment.isIdle
      ? activeSegment.processId
      : undefined;
  const selectedSegment =
    selectedIndex === null ? undefined : segments[selectedIndex];
  const overscan = Math.max(120, viewportWidth * 0.5);
  const firstVisibleIndex = firstSegmentEndingAfter(
    segments,
    startTime + Math.max(0, scrollLeft - overscan) / pixelsPerUnit,
  );
  const visibleSegments: Array<{ segment: ExecutionSegment; index: number }> =
    [];
  const visibleEndTime =
    startTime + (scrollLeft + viewportWidth + overscan) / pixelsPerUnit;
  for (let index = firstVisibleIndex; index < segments.length; index += 1) {
    const segment = segments[index];
    if (segment.startTime > visibleEndTime) {
      break;
    }
    visibleSegments.push({ segment, index });
  }
  const tickCount = Math.max(1, Math.min(10, Math.floor(trackWidth / 120)));
  const ticks = useMemo(
    () =>
      Array.from({ length: tickCount + 1 }, (_, index) => {
        const time = startTime + (index / tickCount) * duration;
        return { time, left: (time - startTime) * pixelsPerUnit };
      }),
    [duration, pixelsPerUnit, startTime, tickCount],
  );
  const previousIndex = findAdjacentSegment(
    segments,
    selectedIndex ?? activeIndex,
    playback.currentTime,
    -1,
  );
  const nextIndex = findAdjacentSegment(
    segments,
    selectedIndex ?? activeIndex,
    playback.currentTime,
    1,
  );
  const playLabel = playback.isPlaying
    ? "Pause simulation"
    : playback.currentTime >= endTime && segments.length > 0
      ? "Replay simulation"
      : playback.currentTime > startTime
        ? "Resume simulation"
        : "Play simulation";

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) {
      return;
    }
    const measure = () => {
      const width = element.clientWidth || minimumTrackWidth;
      scrollMetricsRef.current = { left: element.scrollLeft, width };
      setViewportWidth(width);
      setScrollLeft(element.scrollLeft);
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useLayoutEffect(
    () => updatePlayhead(playback.currentTime),
    [playback.currentTime, updatePlayhead],
  );

  useEffect(() => {
    setSelectedIndex(null);
  }, [segments]);

  useEffect(
    () => () => {
      if (scrollFrameRef.current !== null) {
        cancelAnimationFrame(scrollFrameRef.current);
      }
    },
    [],
  );

  function handleScroll() {
    if (scrollFrameRef.current !== null) {
      return;
    }
    scrollFrameRef.current = requestAnimationFrame(() => {
      scrollFrameRef.current = null;
      const element = scrollRef.current;
      if (!element) {
        return;
      }
      scrollMetricsRef.current.left = element.scrollLeft;
      setScrollLeft(element.scrollLeft);
    });
  }

  function scrollToTime(time: number) {
    const element = scrollRef.current;
    if (!element) {
      return;
    }
    const position = (time - startTime) * pixelsPerUnit;
    const metrics = scrollMetricsRef.current;
    if (position < metrics.left || position > metrics.left + metrics.width) {
      const nextLeft = Math.max(
        0,
        Math.min(trackWidth - metrics.width, position - metrics.width / 2),
      );
      element.scrollLeft = nextLeft;
      metrics.left = nextLeft;
      setScrollLeft(nextLeft);
    }
  }

  function selectSegment(index: number) {
    const segment = segments[index];
    setSelectedIndex(index);
    scrollToTime(segment.startTime);
    playback.seekTo(segment.startTime);
  }

  function navigateSegment(index: number) {
    if (index >= 0 && index < segments.length) {
      selectSegment(index);
    }
  }

  function resetPlayback() {
    playback.reset();
    setSelectedIndex(null);
  }

  const timeSliderId = "simulation-time-slider";
  const selectedDuration = selectedSegment
    ? selectedSegment.endTime - selectedSegment.startTime
    : 0;

  return (
    <section
      className="execution-visualization"
      aria-label="Interactive CPU execution visualization"
    >
      <div className="visualization-heading">
        <div>
          <h3>Execution timeline</h3>
          <p>
            {segments.length > 0
              ? `${segments.length.toLocaleString()} execution segments · click a block for details`
              : "The engine returned an empty execution timeline."}
          </p>
        </div>
        {segments.length > 0 && (
          <span className="playhead-clock" aria-live="off">
            {formatTime(playback.currentTime)} / {formatTime(endTime)}
          </span>
        )}
      </div>

      {segments.length === 0 ? (
        <div className="gantt-empty-state" role="status">
          No execution segments to play.
        </div>
      ) : (
        <>
          <div className="playback-controls" aria-label="Simulation playback controls">
            <button
              className="button button-primary playback-main-button"
              type="button"
              aria-label={playLabel}
              title={playLabel}
              onClick={playback.isPlaying ? playback.pause : playback.play}
            >
              {playback.isPlaying ? (
                <Pause size={15} fill="currentColor" />
              ) : (
                <Play size={15} fill="currentColor" />
              )}
              {playback.isPlaying ? "Pause" : playLabel.replace(" simulation", "")}
            </button>
            <button
              className="icon-button playback-icon-button"
              type="button"
              aria-label="Step backward one time unit"
              title="Step backward one time unit"
              onClick={playback.stepBackward}
              disabled={playback.isPlaying || playback.currentTime <= startTime}
            >
              <SkipBack size={17} />
            </button>
            <button
              className="icon-button playback-icon-button"
              type="button"
              aria-label="Step forward one time unit"
              title="Step forward one time unit"
              onClick={playback.stepForward}
              disabled={playback.isPlaying || playback.currentTime >= endTime}
            >
              <SkipForward size={17} />
            </button>
            <button
              className="icon-button playback-icon-button"
              type="button"
              aria-label="Reset simulation"
              title="Reset simulation"
              onClick={resetPlayback}
            >
              <RotateCcw size={16} />
            </button>
            <label className="playback-speed-label">
              Speed
              <select
                aria-label="Playback speed"
                value={playback.speed}
                onChange={(event) => playback.setSpeed(Number(event.target.value))}
              >
                {playbackSpeeds.map((value) => (
                  <option key={value} value={value}>
                    {value}x
                  </option>
                ))}
              </select>
            </label>
            <span className="playback-current-time" aria-label="Current simulation time">
              {formatTime(playback.currentTime)} / {formatTime(endTime)}
            </span>
          </div>

          <div className="playback-seek">
            <label htmlFor={timeSliderId}>Seek simulation time</label>
            <input
              id={timeSliderId}
              aria-label="Seek simulation time"
              type="range"
              min={startTime}
              max={endTime}
              step="any"
              value={playback.currentTime}
              onChange={(event) => playback.seekTo(Number(event.target.value))}
            />
          </div>

          <div className="segment-navigation">
            <button
              className="button button-quiet button-small"
              type="button"
              onClick={() => navigateSegment(previousIndex)}
              disabled={previousIndex < 0}
            >
              <ChevronLeft size={14} /> Previous segment
            </button>
            <button
              className="button button-quiet button-small"
              type="button"
              onClick={() => navigateSegment(nextIndex)}
              disabled={nextIndex < 0}
            >
              Next segment <ChevronRight size={14} />
            </button>
          </div>

          <div
            className="gantt-scroll"
            ref={scrollRef}
            onScroll={handleScroll}
            tabIndex={0}
            role="region"
            aria-label="Scrollable execution timeline"
          >
            <div
              className="gantt-content"
              style={{ width: `${trackWidth}px` }}
            >
              <div className="gantt-axis" aria-hidden="true">
                <div
                  className="gantt-axis-track"
                  style={{ width: `${trackWidth}px` }}
                >
                  {ticks.map(({ time, left }) => (
                    <span
                      className="gantt-axis-tick"
                      key={time}
                      style={{ left: `${left}px` }}
                    >
                      {formatTime(time)}
                    </span>
                  ))}
                </div>
              </div>
              <div
                className="gantt-track"
                role="group"
                aria-label={`CPU execution timeline from ${formatTime(startTime)} to ${formatTime(endTime)}`}
                style={{ width: `${trackWidth}px` }}
              >
                {visibleSegments.map(({ segment, index }) => {
                  const durationOfSegment =
                    segment.endTime - segment.startTime;
                  const isActive = index === activeIndex;
                  const isCompleted =
                    playback.currentTime >= segment.endTime;
                  const processColor = segment.isIdle
                    ? "var(--idle-segment)"
                    : processColors.get(segment.processId) ??
                      processColorForId(segment.processId);
                  const label = segment.isIdle
                    ? "CPU idle"
                    : `Process ${segment.processId}`;
                  const description =
                    `${label}, from ${formatTime(segment.startTime)} to ${formatTime(segment.endTime)}, ` +
                    `duration ${formatTime(durationOfSegment)}, execution segment ${index + 1}`;

                  return (
                    <button
                      key={`${segment.processId}-${segment.startTime}-${index}`}
                      className={[
                        "gantt-segment",
                        segment.isIdle ? "gantt-segment-idle" : "",
                        isActive ? "gantt-segment-active" : "",
                        isCompleted ? "gantt-segment-completed" : "",
                        selectedIndex === index ? "gantt-segment-selected" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      type="button"
                      aria-label={description}
                      aria-pressed={selectedIndex === index}
                      title={description}
                      style={
                        {
                          "--segment-color": processColor,
                          left: `${(segment.startTime - startTime) * pixelsPerUnit}px`,
                          width: `${Math.max(2, durationOfSegment * pixelsPerUnit)}px`,
                        } as CSSProperties
                      }
                      onClick={() => selectSegment(index)}
                    >
                      {durationOfSegment * pixelsPerUnit >= 42 &&
                        (segment.isIdle ? "IDLE" : segment.processId)}
                    </button>
                  );
                })}
                <div
                  className="gantt-playhead"
                  ref={playheadRef}
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          <div className="gantt-legend" aria-label="Process color legend">
            {legend.visible.map(({ processId, isIdle }) => (
              <span key={`${isIdle}-${processId}`}>
                <i
                  style={{
                    backgroundColor: isIdle
                      ? "var(--idle-segment)"
                      : processColors.get(processId) ??
                        processColorForId(processId),
                  }}
                />
                {isIdle ? "CPU idle" : processId}
              </span>
            ))}
            {legend.hiddenCount > 0 && (
              <span className="gantt-legend-more">
                +{legend.hiddenCount} more processes
              </span>
            )}
          </div>

          {selectedSegment && (
            <div
              className="gantt-detail-popover"
              role="dialog"
              aria-modal="false"
              aria-label={`Execution details for segment ${selectedIndex! + 1}`}
            >
              <div className="gantt-detail-heading">
                <strong>
                  {selectedSegment.isIdle
                    ? "CPU idle period"
                    : `Process ${selectedSegment.processId}`}
                </strong>
                <button
                  className="icon-button"
                  type="button"
                  aria-label="Close segment details"
                  onClick={() => setSelectedIndex(null)}
                >
                  ×
                </button>
              </div>
              <dl>
                <div>
                  <dt>Start time</dt>
                  <dd>{formatTime(selectedSegment.startTime)}</dd>
                </div>
                <div>
                  <dt>End time</dt>
                  <dd>{formatTime(selectedSegment.endTime)}</dd>
                </div>
                <div>
                  <dt>Duration</dt>
                  <dd>{formatTime(selectedDuration)} time units</dd>
                </div>
                <div>
                  <dt>Execution order</dt>
                  <dd>{selectedIndex! + 1}</dd>
                </div>
              </dl>
              {selectedSegment.isIdle && (
                <p className="gantt-idle-detail">
                  The CPU has no ready process during this interval.
                </p>
              )}
            </div>
          )}

          <ProcessStatusPanel
            processes={processes}
            segments={segments}
            time={playback.statusTime}
            endTime={endTime}
            runningProcessId={runningProcessId}
          />
        </>
      )}
    </section>
  );
}

function formatTime(time: number): string {
  return Number.isInteger(time) ? String(time) : time.toFixed(2);
}

function makeProcessColors(
  processes: ProcessInput[],
  segments: ExecutionSegment[],
): Map<string, string> {
  const colors = new Map<string, string>();
  processes.forEach((process, index) => {
    colors.set(process.id, processColorForIndex(index));
  });
  for (const segment of segments) {
    if (!segment.isIdle && !colors.has(segment.processId)) {
      colors.set(segment.processId, processColorForId(segment.processId));
    }
  }
  return colors;
}

function makeLegend(
  segments: ExecutionSegment[],
): {
  visible: Array<{ processId: string; isIdle: boolean }>;
  hiddenCount: number;
} {
  const unique = new Map<string, { processId: string; isIdle: boolean }>();
  for (const segment of segments) {
    const key = `${segment.isIdle}:${segment.processId}`;
    if (!unique.has(key)) {
      unique.set(key, {
        processId: segment.processId,
        isIdle: segment.isIdle,
      });
    }
  }
  const items = [...unique.values()];
  const visible = items.slice(0, 16);
  return { visible, hiddenCount: Math.max(0, items.length - visible.length) };
}

function findAdjacentSegment(
  segments: ExecutionSegment[],
  baseIndex: number,
  time: number,
  direction: -1 | 1,
): number {
  if (direction > 0) {
    if (baseIndex >= 0) {
      return baseIndex + 1 < segments.length ? baseIndex + 1 : -1;
    }
    const next = firstSegmentEndingAfter(segments, time);
    return next < segments.length ? next : -1;
  }

  if (baseIndex >= 0) {
    return baseIndex > 0 ? baseIndex - 1 : -1;
  }
  const previous = firstSegmentEndingAfter(segments, time) - 1;
  return previous >= 0 ? previous : -1;
}
