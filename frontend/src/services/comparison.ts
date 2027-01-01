import {
  algorithms,
  type AlgorithmId,
  type ProcessInput,
  type SchedulingResult,
} from "../types/scheduling";
import { chartPalette } from "./processColors";

export type ComparisonMetric =
  | "averageWaitingTime"
  | "averageTurnaroundTime"
  | "averageResponseTime"
  | "cpuUtilization"
  | "throughput"
  | "totalExecutionTime";

export type SortDirection = "ascending" | "descending";

export interface MetricDefinition {
  id: ComparisonMetric;
  label: string;
  unit: string;
  goal: "minimize" | "maximize";
}

export const comparisonMetrics: readonly MetricDefinition[] = [
  {
    id: "averageWaitingTime",
    label: "Average waiting time",
    unit: "time units",
    goal: "minimize",
  },
  {
    id: "averageTurnaroundTime",
    label: "Average turnaround time",
    unit: "time units",
    goal: "minimize",
  },
  {
    id: "averageResponseTime",
    label: "Average response time",
    unit: "time units",
    goal: "minimize",
  },
  {
    id: "cpuUtilization",
    label: "CPU utilization",
    unit: "%",
    goal: "maximize",
  },
  {
    id: "throughput",
    label: "Throughput",
    unit: "processes / time unit",
    goal: "maximize",
  },
  {
    id: "totalExecutionTime",
    label: "Total execution time",
    unit: "time units",
    goal: "minimize",
  },
];

export const chartMetrics: readonly ComparisonMetric[] = [
  "averageWaitingTime",
  "averageTurnaroundTime",
  "averageResponseTime",
  "cpuUtilization",
  "throughput",
];

export const algorithmColors: Record<AlgorithmId, string> = {
  fcfs: chartPalette[0],
  sjf: chartPalette[1],
  srtf: chartPalette[2],
  priority: chartPalette[3],
  "priority-preemptive": chartPalette[4],
  "round-robin": chartPalette[5],
};

export interface MetricInsight {
  metric: ComparisonMetric;
  value: number | null;
  algorithms: AlgorithmId[];
}

export function formatMetric(value: number, metric: ComparisonMetric): string {
  if (!Number.isFinite(value)) {
    return "—";
  }

  const formatted = value.toFixed(2);
  switch (metric) {
    case "cpuUtilization":
      return `${formatted}%`;
    case "throughput":
      return `${formatted} processes / time unit`;
    default:
      return `${formatted} time units`;
  }
}

export function sortComparisonResults(
  results: readonly SchedulingResult[],
  metric: ComparisonMetric,
  direction: SortDirection,
): SchedulingResult[] {
  const sign = direction === "ascending" ? 1 : -1;
  return results
    .map((result, index) => ({ result, index }))
    .sort((left, right) => {
      const leftValue = left.result[metric];
      const rightValue = right.result[metric];
      const leftFinite = Number.isFinite(leftValue);
      const rightFinite = Number.isFinite(rightValue);

      if (leftFinite !== rightFinite) {
        return leftFinite ? -1 : 1;
      }
      if (!leftFinite || !rightFinite || leftValue === rightValue) {
        return left.index - right.index;
      }
      return (leftValue - rightValue) * sign;
    })
    .map(({ result }) => result);
}

export function getMetricInsights(
  results: readonly SchedulingResult[],
): MetricInsight[] {
  return comparisonMetrics.map(({ id: metric, goal }) => {
    const available = results.filter((result) =>
      Number.isFinite(result[metric]),
    );
    if (available.length === 0) {
      return { metric, value: null, algorithms: [] };
    }

    const value = available.reduce(
      (best, result) =>
        goal === "minimize"
          ? Math.min(best, result[metric])
          : Math.max(best, result[metric]),
      available[0][metric],
    );
    return {
      metric,
      value,
      algorithms: available
        .filter((result) => result[metric] === value)
        .map((result) => result.algorithm),
    };
  });
}

export function getMetricMean(
  results: readonly SchedulingResult[],
  metric: ComparisonMetric,
): number | null {
  const values = results
    .map((result) => result[metric])
    .filter((value) => Number.isFinite(value));
  if (values.length === 0) {
    return null;
  }
  return values.reduce((total, value) => total + value, 0) / values.length;
}

export function getAlgorithmName(algorithmId: AlgorithmId): string {
  return (
    algorithms.find((algorithm) => algorithm.id === algorithmId)?.name ??
    algorithmId
  );
}

export function exportComparisonCsv(
  results: readonly SchedulingResult[],
  processes: readonly ProcessInput[],
  quantum: number,
): string {
  const headers = [
    "Algorithm",
    "Process count",
    "Process IDs",
    "Round Robin quantum (time units)",
    ...comparisonMetrics.map(({ label, unit }) => `${label} (${unit})`),
  ];
  const processIds = processes.map((process) => process.id).join(", ");
  const rows = results.map((result) => [
    getAlgorithmName(result.algorithm),
    processes.length,
    processIds,
    quantum,
    ...comparisonMetrics.map((metric) =>
      Number.isFinite(result[metric.id])
        ? result[metric.id].toFixed(2)
        : "",
    ),
  ]);
  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");
}

export function exportSimulationJson(
  results: readonly SchedulingResult[],
  processes: readonly ProcessInput[],
  quantum: number,
): string {
  return JSON.stringify(
    {
      format: "cpu-scheduler-simulator",
      version: 1,
      roundRobinQuantum: quantum,
      processes,
      results,
    },
    null,
    2,
  );
}

function escapeCsvCell(value: string | number): string {
  let text = String(value);
  if (typeof value === "string" && /^[\t\r\n ]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replaceAll('"', '""')}"`;
}
