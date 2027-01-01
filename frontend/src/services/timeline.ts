import type {
  ExecutionSegment,
  ProcessInput,
} from "../types/scheduling";

export type ProcessStatus =
  | "Not Arrived"
  | "Ready"
  | "Running"
  | "Completed";

export function findSegmentIndexAtTime(
  segments: ExecutionSegment[],
  time: number,
): number {
  let low = 0;
  let high = segments.length - 1;
  let candidate = -1;

  while (low <= high) {
    const middle = low + Math.floor((high - low) / 2);
    if (segments[middle].startTime <= time) {
      candidate = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  return candidate >= 0 && time < segments[candidate].endTime
    ? candidate
    : -1;
}

export function firstSegmentEndingAfter(
  segments: ExecutionSegment[],
  time: number,
): number {
  let low = 0;
  let high = segments.length;

  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (segments[middle].endTime <= time) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}

export function buildCompletionTimes(
  segments: ExecutionSegment[],
): Map<string, number> {
  const completionTimes = new Map<string, number>();
  for (const segment of segments) {
    if (!segment.isIdle) {
      completionTimes.set(
        segment.processId,
        Math.max(
          completionTimes.get(segment.processId) ?? Number.NEGATIVE_INFINITY,
          segment.endTime,
        ),
      );
    }
  }
  return completionTimes;
}

export function getProcessStatus(
  process: ProcessInput,
  time: number,
  completionTimes: ReadonlyMap<string, number>,
  runningProcessId?: string,
): ProcessStatus {
  if (time < process.arrivalTime) {
    return "Not Arrived";
  }
  const completionTime = completionTimes.get(process.id);
  if (completionTime !== undefined && time >= completionTime) {
    return "Completed";
  }
  if (process.id === runningProcessId) {
    return "Running";
  }
  return "Ready";
}

export function buildTimelineEventTimes(
  segments: ExecutionSegment[],
  processes: ProcessInput[],
  startTime: number,
  endTime: number,
): number[] {
  const times = new Set<number>([startTime, endTime]);
  for (const segment of segments) {
    times.add(segment.startTime);
    times.add(segment.endTime);
  }
  for (const process of processes) {
    times.add(process.arrivalTime);
  }
  return [...times]
    .filter((time) => Number.isFinite(time) && time >= startTime && time <= endTime)
    .sort((left, right) => left - right);
}

export function firstEventAfter(times: number[], time: number): number {
  let low = 0;
  let high = times.length;

  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (times[middle] <= time) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}
