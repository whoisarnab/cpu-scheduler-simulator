import { describe, expect, it } from "vitest";
import { schedulingResultFixture } from "../test/schedulingFixture";
import type {
  AlgorithmId,
  ProcessInput,
  SchedulingResult,
} from "../types/scheduling";
import { algorithms } from "../types/scheduling";
import {
  exportComparisonCsv,
  exportSimulationJson,
  formatMetric,
  getMetricInsights,
  getMetricMean,
  sortComparisonResults,
} from "./comparison";

function result(
  algorithm: AlgorithmId,
  values: Partial<SchedulingResult> = {},
): SchedulingResult {
  return { ...schedulingResultFixture, algorithm, ...values };
}

describe("comparison analytics", () => {
  it("uses all six algorithms with consistent metric units and rounding", () => {
    expect(algorithms.map(({ id }) => id)).toEqual([
      "fcfs",
      "sjf",
      "srtf",
      "priority",
      "priority-preemptive",
      "round-robin",
    ]);
    expect(formatMetric(1.236, "averageWaitingTime")).toBe("1.24 time units");
    expect(formatMetric(99.9, "cpuUtilization")).toBe("99.90%");
    expect(formatMetric(0.125, "throughput")).toBe(
      "0.13 processes / time unit",
    );
    expect(formatMetric(4, "totalExecutionTime")).toBe("4.00 time units");
  });

  it("sorts ascending and descending while keeping equal rows stable", () => {
    const rows = [
      result("fcfs", { averageWaitingTime: 3 }),
      result("sjf", { averageWaitingTime: 1 }),
      result("srtf", { averageWaitingTime: 1 }),
      result("priority", { averageWaitingTime: Number.NaN }),
    ];

    expect(
      sortComparisonResults(rows, "averageWaitingTime", "ascending").map(
        ({ algorithm }) => algorithm,
      ),
    ).toEqual(["sjf", "srtf", "fcfs", "priority"]);
    expect(
      sortComparisonResults(rows, "averageWaitingTime", "descending").map(
        ({ algorithm }) => algorithm,
      ),
    ).toEqual(["fcfs", "sjf", "srtf", "priority"]);
  });

  it("reports exact ties for lower-is-better and higher-is-better metrics", () => {
    const insights = getMetricInsights([
      result("fcfs", {
        averageWaitingTime: 4,
        cpuUtilization: 80,
      }),
      result("sjf", {
        averageWaitingTime: 2,
        cpuUtilization: 95,
      }),
      result("srtf", {
        averageWaitingTime: 2,
        cpuUtilization: 95,
      }),
    ]);
    const waiting = insights.find(
      ({ metric }) => metric === "averageWaitingTime",
    );
    const utilization = insights.find(
      ({ metric }) => metric === "cpuUtilization",
    );

    expect(waiting).toEqual({
      metric: "averageWaitingTime",
      value: 2,
      algorithms: ["sjf", "srtf"],
    });
    expect(utilization).toEqual({
      metric: "cpuUtilization",
      value: 95,
      algorithms: ["sjf", "srtf"],
    });
  });

  it("omits unavailable metric values instead of fabricating leaders", () => {
    const unavailable = result("fcfs", {
      averageWaitingTime: Number.NaN,
      averageTurnaroundTime: Number.POSITIVE_INFINITY,
    });
    const insights = getMetricInsights([unavailable]);

    expect(
      insights.find(({ metric }) => metric === "averageWaitingTime"),
    ).toEqual({
      metric: "averageWaitingTime",
      value: null,
      algorithms: [],
    });
    expect(formatMetric(Number.NaN, "averageTurnaroundTime")).toBe("—");
    expect(
      sortComparisonResults([unavailable], "averageWaitingTime", "ascending"),
    ).toEqual([unavailable]);
  });

  it("computes summary means only from finite algorithm results", () => {
    const rows = [
      result("fcfs", { averageWaitingTime: 2 }),
      result("sjf", { averageWaitingTime: 4 }),
      result("srtf", { averageWaitingTime: Number.NaN }),
    ];

    expect(getMetricMean(rows, "averageWaitingTime")).toBe(3);
    expect(
      getMetricMean(
        [result("fcfs", { averageWaitingTime: Number.NaN })],
        "averageWaitingTime",
      ),
    ).toBeNull();
  });
});

describe("comparison exports", () => {
  const processes: ProcessInput[] = [
    { id: 'P,"1"\nP2', arrivalTime: 0, burstTime: 4, priority: 1 },
    { id: '=SUM(1,1)', arrivalTime: 3, burstTime: 2, priority: 2 },
  ];

  it("quotes CSV fields and escapes quotes and newlines", () => {
    const csv = exportComparisonCsv([schedulingResultFixture], processes, 2);
    const rows = csv.split("\r\n");

    expect(rows).toHaveLength(2);
    expect(rows[1]).toContain('"P,""1""\nP2, =SUM(1,1)"');
    expect(rows[1]).toContain('"4.00"');
    expect(rows[0]).toContain('"Average waiting time (time units)"');
  });

  it("neutralizes formula-like process IDs in CSV", () => {
    const formulaProcess = {
      id: "=SUM(1,1)",
      arrivalTime: 0,
      burstTime: 1,
      priority: 1,
    };
    const csv = exportComparisonCsv(
      [schedulingResultFixture],
      [formulaProcess],
      1,
    );

    expect(csv).toContain('"\u0027=SUM(1,1)"');
  });

  it("exports a valid JSON document containing inputs and complete engine results", () => {
    const json = exportSimulationJson(
      [schedulingResultFixture],
      processes,
      3,
    );
    const parsed = JSON.parse(json) as {
      roundRobinQuantum: number;
      processes: ProcessInput[];
      results: SchedulingResult[];
    };

    expect(parsed.roundRobinQuantum).toBe(3);
    expect(parsed.processes).toEqual(processes);
    expect(parsed.results[0]).toEqual(schedulingResultFixture);
    expect(parsed.results[0].executionSegments).toHaveLength(1);
    expect(parsed.results[0].processMetrics).toHaveLength(1);
  });

  it("supports valid empty CSV and JSON exports", () => {
    const csv = exportComparisonCsv([], [], 1);
    const json = JSON.parse(exportSimulationJson([], [], 1)) as {
      processes: ProcessInput[];
      results: SchedulingResult[];
    };

    expect(csv).toContain('"Algorithm"');
    expect(csv.split("\r\n")).toHaveLength(1);
    expect(json.processes).toEqual([]);
    expect(json.results).toEqual([]);
  });
});
