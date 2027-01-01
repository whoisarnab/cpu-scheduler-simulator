import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ExecutionSegment,
  ProcessInput,
} from "../types/scheduling";
import {
  buildCompletionTimes,
  getProcessStatus,
  type ProcessStatus,
} from "../services/timeline";

interface ProcessStatusPanelProps {
  processes: ProcessInput[];
  segments: ExecutionSegment[];
  time: number;
  endTime: number;
  runningProcessId?: string;
}

const rowHeight = 38;
const defaultViewportHeight = 266;

export const ProcessStatusPanel = memo(function ProcessStatusPanel({
  processes,
  segments,
  time,
  endTime,
  runningProcessId,
}: ProcessStatusPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollFrameRef = useRef<number | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(defaultViewportHeight);
  const completionTimes = useMemo(
    () => buildCompletionTimes(segments),
    [segments],
  );
  const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - 4);
  const visibleCount = Math.ceil(viewportHeight / rowHeight) + 8;
  const endIndex = Math.min(processes.length, startIndex + visibleCount);

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) {
      return;
    }
    const measure = () => {
      setViewportHeight(element.clientHeight || defaultViewportHeight);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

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
      setScrollTop(scrollRef.current?.scrollTop ?? 0);
    });
  }

  return (
    <section className="process-status-panel" aria-labelledby="process-status-title">
      <div className="process-status-heading">
        <div>
          <h3 id="process-status-title">Process status</h3>
          <p>{processes.length} processes · updates as the playhead moves</p>
        </div>
        {runningProcessId ? (
          <span className="running-process-label">Running: {runningProcessId}</span>
        ) : (
          <span className="running-process-label">
            {segments.length > 0 && time >= endTime
              ? "Simulation complete"
              : "CPU idle"}
          </span>
        )}
      </div>
      {processes.length === 0 ? (
        <p className="status-empty">No processes in this schedule.</p>
      ) : (
        <div
          className="process-status-scroll"
          ref={scrollRef}
          onScroll={handleScroll}
        >
          <div
            className="process-status-spacer"
            role="list"
            aria-label="Live process status"
            style={{ height: processes.length * rowHeight }}
          >
            {processes.slice(startIndex, endIndex).map((process, index) => {
              const status = getProcessStatus(
                process,
                time,
                completionTimes,
                runningProcessId,
              );
              return (
                <StatusRow
                  key={process.id}
                  process={process}
                  status={status}
                  index={startIndex + index}
                />
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
});

const StatusRow = memo(function StatusRow({
  process,
  status,
  index,
}: {
  process: ProcessInput;
  status: ProcessStatus;
  index: number;
}) {
  return (
    <div
      className="process-status-row"
      role="listitem"
      aria-label={`${process.id}: ${status}`}
      style={{ top: index * rowHeight, height: rowHeight }}
    >
      <span className="process-status-id">{process.id}</span>
      <span className={`status-pill status-${status.toLowerCase().replace(" ", "-")}`}>
        {status}
      </span>
    </div>
  );
});


