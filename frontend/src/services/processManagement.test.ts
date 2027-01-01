import { describe, expect, it } from "vitest";
import {
  generateProcessId,
  processFromDraft,
  validateProcessDraft,
} from "./processManagement";
import type { ProcessInput } from "../types/scheduling";

const existing: ProcessInput[] = [
  { id: "P1", arrivalTime: 0, burstTime: 3, priority: 2 },
  { id: "P3", arrivalTime: 2, burstTime: 1, priority: 1 },
];

describe("process management", () => {
  it("generates the first unused automatic process ID", () => {
    expect(generateProcessId(existing)).toBe("P2");
    expect(generateProcessId([])).toBe("P1");
  });

  it("rejects duplicate IDs and invalid numeric fields", () => {
    const errors = validateProcessDraft(
      {
        id: " P1 ",
        arrivalTime: "-1",
        burstTime: "0",
        priority: "2147483648",
      },
      existing,
    );

    expect(errors).toMatchObject({
      id: 'Process ID "P1" is already in use.',
      arrivalTime: "Enter a non-negative whole number.",
      burstTime: "Enter a positive whole number.",
      priority: "Enter a whole number supported by the engine.",
    });
  });

  it("requires values and rejects fractional input", () => {
    const errors = validateProcessDraft(
      { id: "  ", arrivalTime: "", burstTime: "1.5", priority: "" },
      [],
    );

    expect(errors).toMatchObject({
      id: "Process ID is required.",
      arrivalTime: "Arrival time is required.",
      burstTime: "Enter a positive whole number.",
      priority: "Priority is required.",
    });
  });

  it("allows valid signed priorities and excludes the edited process from duplicate checks", () => {
    const process = existing[0];
    const errors = validateProcessDraft(
      {
        id: "P1",
        arrivalTime: "0",
        burstTime: "5",
        priority: "-4",
      },
      existing,
      process,
    );

    expect(errors).toEqual({});
    expect(
      processFromDraft({
        id: " P1 ",
        arrivalTime: "0",
        burstTime: "5",
        priority: "-4",
      }),
    ).toEqual({
      id: "P1",
      arrivalTime: 0,
      burstTime: 5,
      priority: -4,
    });
  });

  it("prevents a total CPU burst outside the engine's integer range", () => {
    const errors = validateProcessDraft(
      {
        id: "P2",
        arrivalTime: "0",
        burstTime: "2147483647",
        priority: "0",
      },
      existing,
    );

    expect(errors.burstTime).toMatch(/engine's supported range/);
  });
});
