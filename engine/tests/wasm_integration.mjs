import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const modulePath = process.argv[2];
assert.ok(modulePath, "Pass the generated Emscripten scheduler.js path.");

const loader = await import(pathToFileURL(resolve(modulePath)).href);
assert.equal(typeof loader.default, "function");
const module = await loader.default();

const algorithms = {
  fcfs: "FCFS",
  sjf: "SJF_NON_PREEMPTIVE",
  srtf: "SRTF",
  priority: "PRIORITY_NON_PREEMPTIVE",
  priorityPreemptive: "PRIORITY_PREEMPTIVE",
  roundRobin: "ROUND_ROBIN",
};

function run(algorithmName, inputProcesses, quantum = 2) {
  const processes = new module.ProcessVector();
  try {
    for (const process of inputProcesses) {
      processes.push_back({ ...process });
    }
    const algorithm = module.Algorithm[algorithmName];
    assert.ok(
      algorithm !== undefined && algorithm !== null,
      `${algorithmName} is not bound.`,
    );
    const result = module.runScheduling(algorithm, processes, quantum);
    try {
      const executionSegments = Array.from(
        { length: result.executionSegments.size() },
        (_, index) => result.executionSegments.get(index),
      );
      const processMetrics = Array.from(
        { length: result.processMetrics.size() },
        (_, index) => result.processMetrics.get(index),
      );
      return {
        algorithm: result.algorithm,
        executionSegments,
        processMetrics,
        averageWaitingTime: result.averageWaitingTime,
        averageTurnaroundTime: result.averageTurnaroundTime,
        averageResponseTime: result.averageResponseTime,
        cpuUtilization: result.cpuUtilization,
        throughput: result.throughput,
        totalExecutionTime: result.totalExecutionTime,
      };
    } finally {
      result.executionSegments.delete();
      result.processMetrics.delete();
    }
  } finally {
    processes.delete();
  }
}

function expectTimeline(result, expected) {
  assert.deepEqual(
    result.executionSegments.map((segment) => [
      segment.processId,
      segment.startTime,
      segment.endTime,
      segment.isIdle,
    ]),
    expected,
  );
}

function expectEngineError(action, label) {
  let didThrow = false;

  try {
    action();
  } catch {
    didThrow = true;
  }

  assert.equal(didThrow, true, label);
}

const fixture = [
  { id: "P1", arrivalTime: 0, burstTime: 5, priority: 2 },
  { id: "P2", arrivalTime: 1, burstTime: 3, priority: 1 },
  { id: "P3", arrivalTime: 2, burstTime: 1, priority: 3 },
];
const expected = {
  fcfs: [
    ["P1", 0, 5, false],
    ["P2", 5, 8, false],
    ["P3", 8, 9, false],
  ],
  sjf: [
    ["P1", 0, 5, false],
    ["P3", 5, 6, false],
    ["P2", 6, 9, false],
  ],
  srtf: [
    ["P1", 0, 1, false],
    ["P2", 1, 2, false],
    ["P3", 2, 3, false],
    ["P2", 3, 5, false],
    ["P1", 5, 9, false],
  ],
  priority: [
    ["P1", 0, 5, false],
    ["P2", 5, 8, false],
    ["P3", 8, 9, false],
  ],
  priorityPreemptive: [
    ["P1", 0, 1, false],
    ["P2", 1, 4, false],
    ["P1", 4, 8, false],
    ["P3", 8, 9, false],
  ],
  roundRobin: [
    ["P1", 0, 2, false],
    ["P2", 2, 4, false],
    ["P3", 4, 5, false],
    ["P1", 5, 7, false],
    ["P2", 7, 8, false],
    ["P1", 8, 9, false],
  ],
};
const expectedMetrics = {
  fcfs: { waiting: 10 / 3, turnaround: 19 / 3, response: 10 / 3 },
  sjf: { waiting: 8 / 3, turnaround: 17 / 3, response: 8 / 3 },
  srtf: { waiting: 5 / 3, turnaround: 14 / 3, response: 0 },
  priority: { waiting: 10 / 3, turnaround: 19 / 3, response: 10 / 3 },
  priorityPreemptive: { waiting: 3, turnaround: 6, response: 2 },
  roundRobin: { waiting: 10 / 3, turnaround: 19 / 3, response: 1 },
};

for (const [name, algorithmName] of Object.entries(algorithms)) {
  const result = run(algorithmName, fixture, 2);
  expectTimeline(result, expected[name]);
  assert.equal(result.algorithm, module.Algorithm[algorithmName]);
  assert.equal(result.processMetrics.length, fixture.length);
  assert.equal(
    result.averageWaitingTime,
    expectedMetrics[name].waiting,
  );
  assert.equal(
    result.averageTurnaroundTime,
    expectedMetrics[name].turnaround,
  );
  assert.equal(
    result.averageResponseTime,
    expectedMetrics[name].response,
  );
  assert.equal(result.totalExecutionTime, 9);
  assert.equal(result.cpuUtilization, 100);
  assert.equal(result.throughput, 1 / 3);
}

const idle = run("FCFS", [
  { id: "A", arrivalTime: 3, burstTime: 2, priority: 0 },
  { id: "B", arrivalTime: 7, burstTime: 2, priority: 1 },
]);
expectTimeline(idle, [
  ["IDLE", 0, 3, true],
  ["A", 3, 5, false],
  ["IDLE", 5, 7, true],
  ["B", 7, 9, false],
]);
assert.equal(idle.cpuUtilization, (400 / 9));
assert.equal(idle.throughput, 2 / 9);

const empty = run("FCFS", []);
assert.deepEqual(empty.executionSegments, []);
assert.deepEqual(empty.processMetrics, []);
assert.equal(empty.totalExecutionTime, 0);
assert.equal(empty.cpuUtilization, 0);
assert.equal(empty.throughput, 0);

expectEngineError(
  () =>
    run("FCFS", [
      { id: "duplicate", arrivalTime: 0, burstTime: 1, priority: 0 },
      { id: "duplicate", arrivalTime: 1, burstTime: 1, priority: 0 },
    ]),
  "Duplicate process IDs must be rejected.",
);
expectEngineError(
  () =>
    run("FCFS", [
      { id: "bad-arrival", arrivalTime: -1, burstTime: 1, priority: 0 },
    ]),
  "Negative arrival times must be rejected.",
);
expectEngineError(
  () =>
    run("FCFS", [
      { id: "bad-burst", arrivalTime: 0, burstTime: 0, priority: 0 },
    ]),
  "Non-positive burst times must be rejected.",
);
expectEngineError(
  () => run("FCFS", [{ id: "", arrivalTime: 0, burstTime: 1, priority: 0 }]),
  "Empty process IDs must be rejected.",
);
expectEngineError(
  () => run("ROUND_ROBIN", fixture, 0),
  "A zero Round Robin quantum must be rejected.",
);
expectEngineError(
  () => run("ROUND_ROBIN", fixture, -1),
  "A negative Round Robin quantum must be rejected.",
);

const largeWorkload = Array.from({ length: 10_000 }, (_, index) => ({
  id: `L${index}`,
  arrivalTime: 0,
  burstTime: 1,
  priority: 0,
}));
const largeResult = run("FCFS", largeWorkload);
assert.equal(largeResult.executionSegments.length, largeWorkload.length);
assert.equal(largeResult.processMetrics.at(-1).completionTime, 10_000);
assert.equal(largeResult.totalExecutionTime, 10_000);

console.log("WASM integration checks passed.");
