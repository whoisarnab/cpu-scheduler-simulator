import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GanttChart } from "./GanttChart";
import type { ExecutionSegment, ProcessInput } from "../types/scheduling";

const preemptiveProcesses: ProcessInput[] = [
  { id: "P1", arrivalTime: 0, burstTime: 5, priority: 2 },
  { id: "P2", arrivalTime: 2, burstTime: 1, priority: 1 },
];

const preemptiveSegments: ExecutionSegment[] = [
  { processId: "P1", startTime: 0, endTime: 2, isIdle: false },
  { processId: "P2", startTime: 2, endTime: 3, isIdle: false },
  { processId: "P1", startTime: 3, endTime: 6, isIdle: false },
];

const idleProcesses: ProcessInput[] = [
  { id: "P1", arrivalTime: 0, burstTime: 2, priority: 1 },
  { id: "P2", arrivalTime: 2, burstTime: 1, priority: 1 },
  { id: "P3", arrivalTime: 5, burstTime: 1, priority: 1 },
];

const idleSegments: ExecutionSegment[] = [
  { processId: "P1", startTime: 0, endTime: 2, isIdle: false },
  { processId: "P2", startTime: 2, endTime: 3, isIdle: false },
  { processId: "IDLE", startTime: 3, endTime: 5, isIdle: true },
  { processId: "P3", startTime: 5, endTime: 6, isIdle: false },
];

function installAnimationFrames() {
  let nextId = 0;
  const callbacks = new Map<number, FrameRequestCallback>();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    const id = ++nextId;
    callbacks.set(id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => callbacks.delete(id));

  return {
    frame(time: number) {
      const nextFrame = [...callbacks.values()];
      callbacks.clear();
      act(() => nextFrame.forEach((callback) => callback(time)));
    },
    pendingCount: () => callbacks.size,
  };
}

function currentTime() {
  return screen.getByLabelText("Current simulation time").textContent;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("interactive Gantt chart", () => {
  it("renders preemptive execution blocks with stable process colors and order details", async () => {
    const user = userEvent.setup();
    render(
      <GanttChart
        processes={preemptiveProcesses}
        segments={preemptiveSegments}
      />,
    );

    const p1Segments = screen.getAllByRole("button", {
      name: /Process P1,/,
    });
    expect(p1Segments).toHaveLength(2);
    expect(p1Segments[0].getAttribute("style")).toContain(
      "--segment-color: var(--chart-blue)",
    );
    expect(p1Segments[1].getAttribute("style")).toContain(
      "--segment-color: var(--chart-blue)",
    );
    expect(p1Segments[1]).toHaveAccessibleName(
      "Process P1, from 3 to 6, duration 3, execution segment 3",
    );
    expect(
      screen.getByRole("button", { name: /Process P2,/ }).getAttribute("style"),
    ).toContain("--segment-color: var(--chart-purple)");

    await user.click(p1Segments[1]);
    expect(
      screen.getByRole("dialog", {
        name: "Execution details for segment 3",
      }),
    ).toHaveTextContent("Process P1");
    expect(screen.getByText("Execution order").parentElement).toHaveTextContent("3");
  });

  it("renders idle periods, seeks to a selected block, and shows idle details", async () => {
    const user = userEvent.setup();
    render(<GanttChart processes={idleProcesses} segments={idleSegments} />);

    const idleSegment = screen.getByRole("button", {
      name: "CPU idle, from 3 to 5, duration 2, execution segment 3",
    });
    expect(idleSegment).toHaveClass("gantt-segment-idle");
    await user.click(idleSegment);

    expect(currentTime()).toBe("3 / 6");
    expect(screen.getByRole("dialog", { name: "Execution details for segment 3" }))
      .toHaveTextContent("CPU idle period");
    expect(screen.getByText("The CPU has no ready process during this interval."))
      .toBeInTheDocument();
    expect(screen.getByText("Start time").parentElement).toHaveTextContent("3");
    expect(screen.getByText("End time").parentElement).toHaveTextContent("5");
  });

  it("steps forward and backward through process status transitions and resets", async () => {
    const user = userEvent.setup();
    render(<GanttChart processes={idleProcesses} segments={idleSegments} />);

    expect(screen.getByRole("listitem", { name: "P1: Running" })).toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "P2: Not Arrived" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Step forward one time unit" }));
    expect(currentTime()).toBe("1 / 6");
    await user.click(screen.getByRole("button", { name: "Step forward one time unit" }));
    expect(currentTime()).toBe("2 / 6");
    expect(screen.getByRole("listitem", { name: "P1: Completed" })).toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "P2: Running" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Step backward one time unit" }));
    expect(currentTime()).toBe("1 / 6");
    expect(screen.getByRole("listitem", { name: "P1: Running" })).toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "P2: Not Arrived" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reset simulation" }));
    expect(currentTime()).toBe("0 / 6");
    expect(screen.getByRole("button", { name: "Step backward one time unit" }))
      .toBeDisabled();
  });

  it("supports play, pause, resume, and changing playback speed while playing", async () => {
    const user = userEvent.setup();
    const animation = installAnimationFrames();
    render(<GanttChart processes={preemptiveProcesses} segments={preemptiveSegments} />);

    await user.click(screen.getByRole("button", { name: "Play simulation" }));
    animation.frame(0);
    animation.frame(500);
    expect(currentTime()).toBe("0.50 / 6");

    await user.click(screen.getByRole("button", { name: "Pause simulation" }));
    expect(animation.pendingCount()).toBe(0);
    await user.click(screen.getByRole("button", { name: "Resume simulation" }));
    animation.frame(1000);
    await user.selectOptions(screen.getByRole("combobox", { name: "Playback speed" }), "2");
    animation.frame(1500);
    expect(currentTime()).toBe("1.50 / 6");
  });

  it("seeks with the timeline slider and navigates to adjacent segments", async () => {
    const user = userEvent.setup();
    render(<GanttChart processes={idleProcesses} segments={idleSegments} />);

    const slider = screen.getByRole("slider", { name: "Seek simulation time" });
    fireEvent.change(slider, { target: { value: "5" } });
    expect(currentTime()).toBe("5 / 6");
    expect(screen.getByRole("listitem", { name: "P3: Running" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Previous segment" }));
    expect(currentTime()).toBe("3 / 6");
    expect(screen.getByRole("dialog", { name: "Execution details for segment 3" }))
      .toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next segment" }));
    expect(currentTime()).toBe("5 / 6");
    expect(screen.getByRole("dialog", { name: "Execution details for segment 4" }))
      .toBeInTheDocument();
  });

  it("stops at the end and allows replay", async () => {
    const user = userEvent.setup();
    const animation = installAnimationFrames();
    render(<GanttChart processes={preemptiveProcesses} segments={preemptiveSegments} />);

    await user.click(screen.getByRole("button", { name: "Play simulation" }));
    animation.frame(0);
    animation.frame(10_000);
    expect(currentTime()).toBe("6 / 6");
    expect(screen.getByText("Simulation complete")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Step forward one time unit" }))
      .toBeDisabled();
    expect(animation.pendingCount()).toBe(0);

    await user.click(screen.getByRole("button", { name: "Replay simulation" }));
    expect(currentTime()).toBe("0 / 6");
    expect(screen.getByRole("button", { name: "Pause simulation" })).toBeInTheDocument();
  });

  it("handles an empty execution timeline without exposing playback controls", () => {
    render(<GanttChart processes={[]} segments={[]} />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "No execution segments to play.",
    );
    expect(screen.queryByRole("slider", { name: "Seek simulation time" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Play simulation" })).toBeNull();
  });

  it("virtualizes large timelines and process lists", () => {
    const processCount = 2_000;
    const processes = Array.from({ length: processCount }, (_, index) => ({
      id: `P${index + 1}`,
      arrivalTime: index,
      burstTime: 1,
      priority: 1,
    }));
    const segments = processes.map((process, index) => ({
      processId: process.id,
      startTime: index,
      endTime: index + 1,
      isIdle: false,
    }));
    const { container } = render(
      <GanttChart processes={processes} segments={segments} />,
    );

    expect(screen.getByText(/2,000 execution segments/)).toBeInTheDocument();
    expect(container.querySelectorAll(".gantt-segment").length).toBeLessThan(100);
    expect(screen.getAllByRole("listitem").length).toBeLessThan(30);
    expect(screen.getByText("+1984 more processes")).toBeInTheDocument();
  });
});
