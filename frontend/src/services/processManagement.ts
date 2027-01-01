import type { ProcessInput } from "../types/scheduling";

const int32Min = -2_147_483_648;
const int32Max = 2_147_483_647;

export interface ProcessDraft {
  id: string;
  arrivalTime: string;
  burstTime: string;
  priority: string;
}

export type ProcessDraftErrors = Partial<
  Record<keyof ProcessDraft, string>
>;

export function createProcessDraft(process?: ProcessInput): ProcessDraft {
  return {
    id: process?.id ?? "",
    arrivalTime: process ? String(process.arrivalTime) : "0",
    burstTime: process ? String(process.burstTime) : "1",
    priority: process ? String(process.priority) : "1",
  };
}

export function generateProcessId(processes: ProcessInput[]): string {
  const usedIds = new Set(processes.map((process) => process.id.trim()));
  let index = 1;
  while (usedIds.has(`P${index}`)) {
    index += 1;
  }
  return `P${index}`;
}

export function validateProcessDraft(
  draft: ProcessDraft,
  processes: ProcessInput[],
  editingProcess?: ProcessInput,
): ProcessDraftErrors {
  const errors: ProcessDraftErrors = {};
  const processId = draft.id.trim();

  if (!processId) {
    errors.id = "Process ID is required.";
  } else if (
    processes.some(
      (process) =>
        process !== editingProcess && process.id.trim() === processId,
    )
  ) {
    errors.id = `Process ID "${processId}" is already in use.`;
  }

  const arrivalTime = parseInteger(draft.arrivalTime);
  if (draft.arrivalTime.trim() === "") {
    errors.arrivalTime = "Arrival time is required.";
  } else if (
    arrivalTime === undefined ||
    arrivalTime < 0 ||
    arrivalTime > int32Max
  ) {
    errors.arrivalTime = "Enter a non-negative whole number.";
  }

  const burstTime = parseInteger(draft.burstTime);
  if (draft.burstTime.trim() === "") {
    errors.burstTime = "Burst time is required.";
  } else if (
    burstTime === undefined ||
    burstTime < 1 ||
    burstTime > int32Max
  ) {
    errors.burstTime = "Enter a positive whole number.";
  } else {
    const existingBurstTime = processes.reduce(
      (total, process) =>
        process === editingProcess ? total : total + process.burstTime,
      0,
    );
    if (existingBurstTime + burstTime > int32Max) {
      errors.burstTime =
        "Total CPU burst time exceeds the engine's supported range.";
    }
  }

  const priority = parseInteger(draft.priority);
  if (draft.priority.trim() === "") {
    errors.priority = "Priority is required.";
  } else if (
    priority === undefined ||
    priority < int32Min ||
    priority > int32Max
  ) {
    errors.priority = "Enter a whole number supported by the engine.";
  }

  return errors;
}

export function processFromDraft(draft: ProcessDraft): ProcessInput {
  return {
    id: draft.id.trim(),
    arrivalTime: Number(draft.arrivalTime),
    burstTime: Number(draft.burstTime),
    priority: Number(draft.priority),
  };
}

function parseInteger(value: string): number | undefined {
  if (value.trim() === "") {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : undefined;
}
