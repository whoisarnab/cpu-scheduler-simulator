import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  runScheduling,
  terminateSchedulerWorker,
} from "./scheduler";
import { SchedulingError } from "./schedulingError";
import type {
  ProcessInput,
  SchedulingWorkerRequest,
  SchedulingWorkerResponse,
} from "../types/scheduling";
import { schedulingResultFixture } from "../test/schedulingFixture";
import { algorithms } from "../types/scheduling";

class FakeWorker {
  onmessage: ((event: MessageEvent<SchedulingWorkerResponse>) => void) | null =
    null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;
  readonly messages: SchedulingWorkerRequest[] = [];
  readonly terminate = vi.fn();

  postMessage(request: SchedulingWorkerRequest) {
    this.messages.push(request);
  }
}

const workers: FakeWorker[] = [];

class TestWorker extends FakeWorker {
  constructor() {
    super();
    workers.push(this);
  }
}

const processList: ProcessInput[] = [
  { id: "P1", arrivalTime: 0, burstTime: 4, priority: 1 },
];

beforeEach(() => {
  workers.length = 0;
  vi.stubGlobal("Worker", TestWorker);
});

afterEach(() => {
  terminateSchedulerWorker();
  vi.unstubAllGlobals();
});

function currentWorker(): FakeWorker {
  const worker = workers.at(-1);
  if (!worker) {
    throw new Error("The scheduling worker was not created.");
  }
  return worker;
}

describe("scheduler worker service", () => {
  it("serializes requests and resolves structured worker responses", async () => {
    const pending = runScheduling(processList, ["fcfs"], 2);
    const worker = currentWorker();
    expect(worker.messages[0]).toMatchObject({
      requestId: expect.any(Number),
      processes: processList,
      algorithmIds: ["fcfs"],
      quantum: 2,
    });

    const response: SchedulingWorkerResponse = {
      requestId: worker.messages[0].requestId,
      results: [schedulingResultFixture],
    };
    worker.onmessage?.({ data: response } as MessageEvent<SchedulingWorkerResponse>);
    await expect(pending).resolves.toEqual([schedulingResultFixture]);
  });

  it("sends all algorithms, the same workload, and the Round Robin quantum in one request", async () => {
    const algorithmIds = algorithms.map(({ id }) => id);
    const pending = runScheduling(processList, algorithmIds, 5);
    const worker = currentWorker();

    expect(worker.messages[0]).toMatchObject({
      processes: processList,
      algorithmIds,
      quantum: 5,
    });

    const results = algorithms.map(({ id }) => ({
      ...schedulingResultFixture,
      algorithm: id,
    }));
    worker.onmessage?.({
      data: { requestId: worker.messages[0].requestId, results },
    } as MessageEvent<SchedulingWorkerResponse>);
    await expect(pending).resolves.toEqual(results);
  });

  it("rejects invalid process input before creating a worker", async () => {
    await expect(
      runScheduling(
        [
          ...processList,
          { id: "P1", arrivalTime: 1, burstTime: 1, priority: 2 },
        ],
        ["fcfs"],
        2,
      ),
    ).rejects.toMatchObject({
      code: "INVALID_INPUT",
      message: expect.stringContaining("unique"),
    });
    expect(workers).toHaveLength(0);
  });

  it("rejects an invalid Round Robin quantum before creating a worker", async () => {
    await expect(
      runScheduling(processList, ["round-robin"], 0),
    ).rejects.toMatchObject({
      code: "INVALID_INPUT",
      message: expect.stringContaining("quantum"),
    });
    expect(workers).toHaveLength(0);
  });

  it("serializes an empty dataset without inventing worker results", async () => {
    const pending = runScheduling([], ["fcfs"], 2);
    const worker = currentWorker();
    expect(worker.messages[0].processes).toEqual([]);

    const response: SchedulingWorkerResponse = {
      requestId: worker.messages[0].requestId,
      results: [],
    };
    worker.onmessage?.({ data: response } as MessageEvent<SchedulingWorkerResponse>);
    await expect(pending).resolves.toEqual([]);
  });

  it("rejects worker errors with a useful scheduling error", async () => {
    const pending = runScheduling(processList, ["fcfs"], 2);
    const worker = currentWorker();
    const error = new ErrorEvent("error", {
      message: "Worker failed.",
      cancelable: true,
    });

    worker.onerror?.(error);
    await expect(pending).rejects.toEqual(
      new SchedulingError("WORKER", "Worker failed."),
    );
    expect(error.defaultPrevented).toBe(true);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
});
