import type { SchedulingResult } from "../types/scheduling";

export const schedulingResultFixture: SchedulingResult = {
  algorithm: "fcfs",
  executionSegments: [
    { processId: "P1", startTime: 0, endTime: 4, isIdle: false },
  ],
  processMetrics: [
    {
      processId: "P1",
      arrivalTime: 0,
      burstTime: 4,
      priority: 1,
      startTime: 0,
      completionTime: 4,
      turnaroundTime: 4,
      waitingTime: 0,
      responseTime: 0,
    },
  ],
  averageWaitingTime: 0,
  averageTurnaroundTime: 4,
  averageResponseTime: 0,
  cpuUtilization: 100,
  throughput: 0.25,
  totalExecutionTime: 4,
};
