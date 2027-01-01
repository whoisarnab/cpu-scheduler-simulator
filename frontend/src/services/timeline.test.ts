import { describe, expect, it } from "vitest";
import type { ExecutionSegment, ProcessInput } from "../types/scheduling";
import {
  buildCompletionTimes,
  buildTimelineEventTimes,
  findSegmentIndexAtTime,
  firstEventAfter,
  firstSegmentEndingAfter,
  getProcessStatus,
} from "./timeline";

const processes: ProcessInput[] = [
  { id: "P1", arrivalTime: 0, burstTime: 5, priority: 2 },
  { id: "P2", arrivalTime: 2, burstTime: 1, priority: 1 },
  { id: "P3", arrivalTime: 5, burstTime: 1, priority: 3 },
];

const timeline: ExecutionSegment[] = [
  { processId: "P1", startTime: 0, endTime: 2, isIdle: false },
  { processId: "P2", startTime: 2, endTime: 3, isIdle: false },
  { processId: "IDLE", startTime: 3, endTime: 5, isIdle: true },
  { processId: "P1", startTime: 5, endTime: 8, isIdle: false },
  { processId: "P3", startTime: 8, endTime: 9, isIdle: false },
];

describe("execution timeline helpers", () => {
  it("finds the active interval at boundaries and returns none after the finish", () => {
    expect(findSegmentIndexAtTime(timeline, 0)).toBe(0);
    expect(findSegmentIndexAtTime(timeline, 2)).toBe(1);
    expect(findSegmentIndexAtTime(timeline, 4)).toBe(2);
    expect(findSegmentIndexAtTime(timeline, 9)).toBe(-1);
    expect(findSegmentIndexAtTime([], 0)).toBe(-1);
  });

  it("finds the first segment after a viewport time in logarithmic order", () => {
    expect(firstSegmentEndingAfter(timeline, 0)).toBe(0);
    expect(firstSegmentEndingAfter(timeline, 3)).toBe(2);
    expect(firstSegmentEndingAfter(timeline, 9)).toBe(timeline.length);
  });

  it("derives ready, running, completed, and not-arrived states from the timeline", () => {
    const completionTimes = buildCompletionTimes(timeline);

    expect(getProcessStatus(processes[0], 1, completionTimes, "P1")).toBe("Running");
    expect(getProcessStatus(processes[1], 1, completionTimes, "P1")).toBe("Not Arrived");
    expect(getProcessStatus(processes[1], 2, completionTimes, "P2")).toBe("Running");
    expect(getProcessStatus(processes[0], 2, completionTimes, "P2")).toBe("Ready");
    expect(getProcessStatus(processes[2], 4, completionTimes)).toBe("Not Arrived");
    expect(getProcessStatus(processes[2], 5, completionTimes)).toBe("Ready");
    expect(getProcessStatus(processes[0], 8, completionTimes)).toBe("Completed");
  });

  it("creates deduplicated status-change times for arrivals and execution boundaries", () => {
    const eventTimes = buildTimelineEventTimes(timeline, processes, 0, 9);
    expect(eventTimes).toEqual([0, 2, 3, 5, 8, 9]);
    expect(firstEventAfter(eventTimes, 3)).toBe(3);
  });
});
