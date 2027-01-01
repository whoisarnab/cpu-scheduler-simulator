import { algorithms, type SchedulingRequest } from "../types/scheduling";
import { SchedulingError } from "./schedulingError";

const int32Min = -2_147_483_648;
const int32Max = 2_147_483_647;
const knownAlgorithms = new Set(algorithms.map((algorithm) => algorithm.id));

export function validateSchedulingRequest(request: SchedulingRequest): void {
  if (!request || !Array.isArray(request.processes)) {
    throw new SchedulingError("INVALID_INPUT", "A process list is required.");
  }
  if (
    !Array.isArray(request.algorithmIds) ||
    request.algorithmIds.length === 0 ||
    request.algorithmIds.some((id) => !knownAlgorithms.has(id))
  ) {
    throw new SchedulingError(
      "INVALID_INPUT",
      "Select at least one supported scheduling algorithm.",
    );
  }
  if (new Set(request.algorithmIds).size !== request.algorithmIds.length) {
    throw new SchedulingError(
      "INVALID_INPUT",
      "Each scheduling algorithm can be requested only once.",
    );
  }

  const processIds = new Set<string>();
  let totalBurstTime = 0;
  for (const process of request.processes) {
    if (!process || typeof process.id !== "string" || !process.id.trim()) {
      throw new SchedulingError(
        "INVALID_INPUT",
        "Every process needs a non-empty ID.",
      );
    }
    const processId = process.id.trim();
    if (processIds.has(processId)) {
      throw new SchedulingError(
        "INVALID_INPUT",
        `Process ID "${process.id}" must be unique.`,
      );
    }
    processIds.add(processId);
    if (
      !Number.isInteger(process.arrivalTime) ||
      process.arrivalTime < 0 ||
      process.arrivalTime > int32Max
    ) {
      throw new SchedulingError(
        "INVALID_INPUT",
        `Process "${process.id}" arrival time must be a non-negative 32-bit integer.`,
      );
    }
    if (
      !Number.isInteger(process.burstTime) ||
      process.burstTime < 1 ||
      process.burstTime > int32Max
    ) {
      throw new SchedulingError(
        "INVALID_INPUT",
        `Process "${process.id}" burst time must be a positive 32-bit integer.`,
      );
    }
    if (
      !Number.isInteger(process.priority) ||
      process.priority < int32Min ||
      process.priority > int32Max
    ) {
      throw new SchedulingError(
        "INVALID_INPUT",
        `Process "${process.id}" priority must be a 32-bit integer.`,
      );
    }
    totalBurstTime += process.burstTime;
    if (totalBurstTime > int32Max) {
      throw new SchedulingError(
        "INVALID_INPUT",
        "Total CPU burst time exceeds the engine's supported time range.",
      );
    }
  }

  if (request.algorithmIds.includes("round-robin")) {
    if (
      !Number.isInteger(request.quantum) ||
      request.quantum < 1 ||
      request.quantum > int32Max
    ) {
      throw new SchedulingError(
        "INVALID_INPUT",
        "Round Robin quantum must be a positive 32-bit integer.",
      );
    }
  }
}
