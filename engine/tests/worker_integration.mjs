import assert from "node:assert/strict";
import { readdir, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { Worker } from "node:worker_threads";
import { pathToFileURL } from "node:url";

const wasmModulePath = process.argv[2];
const distributionPath = process.argv[3];
assert.ok(wasmModulePath, "Pass the generated Emscripten scheduler.js path.");
assert.ok(distributionPath, "Pass the built frontend dist directory.");

const builtWasmPath = resolve(distributionPath, "wasm/scheduler.js");
await stat(resolve(wasmModulePath));
await stat(builtWasmPath);
const assetsPath = resolve(distributionPath, "assets");
const workerFilename = (await readdir(assetsPath)).find(
  (filename) => filename.startsWith("scheduler.worker-") && filename.endsWith(".js"),
);
assert.ok(
  workerFilename,
  "Build the frontend with VITE_BASE_PATH=./ before running worker integration tests.",
);

const bundleUrl = pathToFileURL(resolve(assetsPath, workerFilename)).href;
const worker = new Worker(
  new URL("./worker_bootstrap.mjs", import.meta.url),
  { workerData: { bundleUrl } },
);

function request(requestId, processes, algorithmIds, quantum = 2) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Worker request ${requestId} timed out.`));
    }, 30_000);
    const onMessage = (response) => {
      if (response.requestId !== requestId) {
        return;
      }
      cleanup();
      resolve(response);
    };
    const onError = (error) => {
      cleanup();
      reject(error);
    };
    function cleanup() {
      clearTimeout(timer);
      worker.off("message", onMessage);
      worker.off("error", onError);
    }
    worker.on("message", onMessage);
    worker.on("error", onError);
    worker.postMessage({ requestId, processes, algorithmIds, quantum });
  });
}

try {
  const invalid = await request(
    1,
    [
      { id: "same", arrivalTime: 0, burstTime: 1, priority: 0 },
      { id: "same", arrivalTime: 1, burstTime: 1, priority: 0 },
    ],
    ["fcfs"],
  );
  assert.equal(invalid.error.code, "INVALID_INPUT");

  const processes = [
    { id: "P1", arrivalTime: 0, burstTime: 5, priority: 2 },
    { id: "P2", arrivalTime: 1, burstTime: 3, priority: 1 },
    { id: "P3", arrivalTime: 2, burstTime: 1, priority: 3 },
  ];
  const algorithms = [
    "fcfs",
    "sjf",
    "srtf",
    "priority",
    "priority-preemptive",
    "round-robin",
  ];
  const [allAlgorithms, emptyWorkload] = await Promise.all([
    request(2, processes, algorithms),
    request(3, [], ["fcfs"]),
  ]);
  assert.equal(
    allAlgorithms.error,
    undefined,
    allAlgorithms.error?.message ?? "The worker failed to run all algorithms.",
  );
  assert.equal(allAlgorithms.results.length, algorithms.length);
  assert.deepEqual(
    allAlgorithms.results.map((result) => result.algorithm),
    algorithms,
  );
  assert.equal(allAlgorithms.results[0].executionSegments[0].processId, "P1");
  assert.equal(allAlgorithms.results[0].averageWaitingTime, 10 / 3);
  assert.equal(allAlgorithms.results[0].cpuUtilization, 100);
  assert.equal(
    emptyWorkload.error,
    undefined,
    emptyWorkload.error?.message ?? "The worker failed to run the empty workload.",
  );
  assert.equal(emptyWorkload.results[0].totalExecutionTime, 0);

  const invalidQuantum = await request(4, processes, ["round-robin"], 0);
  assert.equal(invalidQuantum.error.code, "INVALID_INPUT");

  console.log("Worker communication checks passed.");
} finally {
  await worker.terminate();
}
