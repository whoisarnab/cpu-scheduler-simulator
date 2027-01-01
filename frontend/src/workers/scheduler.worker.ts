/// <reference lib="webworker" />
/// <reference types="vite/client" />

import type {
  AlgorithmId,
  ExecutionSegment,
  ProcessInput,
  ProcessMetrics,
  SchedulingResult,
  SchedulingWorkerRequest,
  SchedulingWorkerResponse,
} from "../types/scheduling";
import { SchedulingError } from "../services/schedulingError";
import { validateSchedulingRequest } from "../services/schedulingValidation";

interface EmbindVector<T> {
  size(): number;
  get(index: number): T;
  delete(): void;
}

interface WasmSchedulingResult {
  executionSegments: EmbindVector<ExecutionSegment>;
  processMetrics: EmbindVector<ProcessMetrics>;
  averageWaitingTime: number;
  averageTurnaroundTime: number;
  averageResponseTime: number;
  cpuUtilization: number;
  throughput: number;
  totalExecutionTime: number;
}

type EmbindEnumValue = object;

interface SchedulerModule {
  Algorithm: Record<string, EmbindEnumValue | null | undefined>;
  ProcessVector: new () => EmbindVector<ProcessInput> & {
    push_back(process: ProcessInput): void;
  };
  runScheduling(
    algorithm: EmbindEnumValue,
    processes: EmbindVector<ProcessInput>,
    quantum: number,
  ): WasmSchedulingResult;
}

const algorithmConstants: Record<AlgorithmId, string> = {
  fcfs: "FCFS",
  sjf: "SJF_NON_PREEMPTIVE",
  srtf: "SRTF",
  priority: "PRIORITY_NON_PREEMPTIVE",
  "priority-preemptive": "PRIORITY_PREEMPTIVE",
  "round-robin": "ROUND_ROBIN",
};

let modulePromise: Promise<SchedulerModule> | undefined;

function getLoaderUrl(): string {
  const configuredBase = import.meta.env.BASE_URL;
  const applicationBase = configuredBase.startsWith(".")
    ? import.meta.env.DEV
      ? new URL(configuredBase, self.location.origin)
      : new URL("../", self.location.href)
    : new URL(configuredBase, self.location.href);
  return new URL("wasm/scheduler.js", applicationBase).href;
}

async function loadModule(): Promise<SchedulerModule> {
  if (!modulePromise) {
    modulePromise = (async () => {
      try {
        const loaderUrl = getLoaderUrl();
        const loader = (await import(/* @vite-ignore */ loaderUrl)) as {
          default: () => Promise<SchedulerModule>;
        };
        if (typeof loader.default !== "function") {
          throw new Error("The generated Emscripten loader has no module factory.");
        }
        return await loader.default();
      } catch (cause) {
        modulePromise = undefined;
        const detail =
          cause instanceof Error ? ` Details: ${cause.message}` : "";
        throw new SchedulingError(
          "WASM_INITIALIZATION",
          `Unable to load the C++ WebAssembly engine. Build the Emscripten target and serve its scheduler.js and scheduler.wasm assets.${detail}`,
        );
      }
    })();
  }
  return modulePromise;
}

function copyVector<T>(vector: EmbindVector<T>): T[] {
  return Array.from({ length: vector.size() }, (_, index) => vector.get(index));
}

async function calculate(
  request: SchedulingWorkerRequest,
): Promise<SchedulingResult[]> {
  validateSchedulingRequest(request);
  const module = await loadModule();
  const processes = new module.ProcessVector();

  try {
    request.processes.forEach((process) => {
      processes.push_back({ ...process });
    });

    return request.algorithmIds.map((algorithm) => {
      const algorithmValue = module.Algorithm[algorithmConstants[algorithm]];
      if (algorithmValue === undefined || algorithmValue === null) {
        throw new Error(`The WebAssembly engine does not expose ${algorithm}.`);
      }
      const result = module.runScheduling(
        algorithmValue,
        processes,
        request.quantum,
      );
      try {
        return {
          algorithm,
          executionSegments: copyVector(result.executionSegments),
          processMetrics: copyVector(result.processMetrics),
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
    });
  } finally {
    processes.delete();
  }
}

self.onmessage = async (
  event: MessageEvent<SchedulingWorkerRequest>,
) => {
  const { requestId, ...request } = event.data;
  let response: SchedulingWorkerResponse;
  try {
    const results = await calculate({ ...request, requestId });
    response = { requestId, results };
  } catch (error) {
    const schedulingError =
      error instanceof SchedulingError
        ? error
        : new SchedulingError(
            "ENGINE",
            error instanceof Error
              ? error.message
              : "The C++ scheduling engine could not complete this simulation.",
          );
    response = {
      requestId,
      error: {
        code: schedulingError.code === "WORKER" ? "ENGINE" : schedulingError.code,
        message: schedulingError.message,
      },
    };
  }
  self.postMessage(response);
};
