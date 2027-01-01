import type {
  ProcessInput,
  SchedulingRequest,
  SchedulingResult,
  SchedulingWorkerRequest,
  SchedulingWorkerResponse,
  AlgorithmId,
} from "../types/scheduling";
import { SchedulingError } from "./schedulingError";
import { validateSchedulingRequest } from "./schedulingValidation";

interface PendingRequest {
  resolve: (results: SchedulingResult[]) => void;
  reject: (error: SchedulingError) => void;
}

let worker: Worker | undefined;
let nextRequestId = 0;
const pendingRequests = new Map<number, PendingRequest>();

function rejectPendingRequests(error: SchedulingError): void {
  pendingRequests.forEach((request) => request.reject(error));
  pendingRequests.clear();
}

function getWorker(): Worker {
  if (worker) {
    return worker;
  }

  const createdWorker = new Worker(
    new URL("../workers/scheduler.worker.ts", import.meta.url),
    { type: "module" },
  );
  worker = createdWorker;
  createdWorker.onmessage = (
    event: MessageEvent<SchedulingWorkerResponse>,
  ) => {
    const request = pendingRequests.get(event.data.requestId);
    if (!request) {
      return;
    }
    pendingRequests.delete(event.data.requestId);
    if ("error" in event.data) {
      request.reject(
        new SchedulingError(event.data.error.code, event.data.error.message),
      );
    } else {
      request.resolve(event.data.results);
    }
  };
  createdWorker.onerror = (event) => {
    event.preventDefault();
    if (worker === createdWorker) {
      worker = undefined;
    }
    createdWorker.terminate();
    rejectPendingRequests(
      new SchedulingError(
        "WORKER",
        event.message || "The scheduling worker stopped unexpectedly.",
      ),
    );
  };
  createdWorker.onmessageerror = () => {
    if (worker === createdWorker) {
      worker = undefined;
    }
    createdWorker.terminate();
    rejectPendingRequests(
      new SchedulingError(
        "WORKER",
        "The scheduling worker returned data that could not be decoded.",
      ),
    );
  };
  return createdWorker;
}

export async function runScheduling(
  processes: ProcessInput[],
  algorithmIds: AlgorithmId[],
  quantum: number,
): Promise<SchedulingResult[]> {
  const request: SchedulingRequest = { processes, algorithmIds, quantum };
  validateSchedulingRequest(request);

  return new Promise((resolve, reject) => {
    const requestId = nextRequestId++;
    const workerRequest: SchedulingWorkerRequest = {
      ...request,
      requestId,
    };
    pendingRequests.set(requestId, { resolve, reject });
    try {
      getWorker().postMessage(workerRequest);
    } catch (cause) {
      pendingRequests.delete(requestId);
      reject(
        cause instanceof Error
          ? new SchedulingError("WORKER", cause.message)
          : new SchedulingError(
              "WORKER",
              "Unable to send the simulation to the worker.",
            ),
      );
    }
  });
}

export function terminateSchedulerWorker(): void {
  const activeWorker = worker;
  worker = undefined;
  if (activeWorker) {
    activeWorker.onmessage = null;
    activeWorker.onerror = null;
    activeWorker.onmessageerror = null;
    activeWorker.terminate();
  }
  rejectPendingRequests(
    new SchedulingError(
      "WORKER",
      "The scheduling worker was stopped before the simulation completed.",
    ),
  );
}
