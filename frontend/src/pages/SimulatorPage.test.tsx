import { useState } from "react";
import {
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SimulatorPage } from "./SimulatorPage";
import {
  exampleProcesses,
  type AlgorithmId,
  type ProcessInput,
  type SchedulingResult,
} from "../types/scheduling";
import { schedulingResultFixture } from "../test/schedulingFixture";

interface HarnessProps {
  initialProcesses?: ProcessInput[];
  result?: SchedulingResult | null;
  loading?: boolean;
  onRun?: (algorithm: SchedulingResult["algorithm"], quantum: number) => void;
  onConfigurationChange?: () => void;
}

function SimulatorHarness({
  initialProcesses,
  result = null,
  loading = false,
  onRun = () => {},
  onConfigurationChange = () => {},
}: HarnessProps) {
  const [processes, setProcesses] = useState<ProcessInput[]>(() =>
    (initialProcesses ?? exampleProcesses).map((process) => ({ ...process })),
  );
  const [algorithm, setAlgorithm] = useState<AlgorithmId>("srtf");
  const [quantum, setQuantum] = useState("2");

  return (
    <SimulatorPage
      processes={processes}
      onProcessesChange={setProcesses}
      algorithm={algorithm}
      quantum={quantum}
      onAlgorithmChange={setAlgorithm}
      onQuantumChange={setQuantum}
      result={result}
      loading={loading}
      onRun={onRun}
      onConfigurationChange={onConfigurationChange}
    />
  );
}

function renderSimulator(props: HarnessProps = {}) {
  const onRun = props.onRun ?? vi.fn();
  const onConfigurationChange = props.onConfigurationChange ?? vi.fn();
  const view = render(
    <SimulatorHarness
      {...props}
      onRun={onRun}
      onConfigurationChange={onConfigurationChange}
    />,
  );
  return { ...view, onRun, onConfigurationChange };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("SimulatorPage process management", () => {
  it("adds a process using the next available ID", async () => {
    const user = userEvent.setup();
    renderSimulator();

    await user.click(screen.getByRole("button", { name: "Add process" }));
    const form = screen.getByRole("form", { name: "Add a process" });
    expect(within(form).getByLabelText("Process ID")).toHaveValue("P5");
    await user.clear(within(form).getByLabelText("Burst time"));
    await user.type(within(form).getByLabelText("Burst time"), "3");
    await user.click(within(form).getByRole("button", { name: "Add process" }));

    expect(screen.getByRole("row", { name: /P5/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Processes 5/ })).toBeInTheDocument();
  });

  it("edits process fields and deletes a process", async () => {
    const user = userEvent.setup();
    renderSimulator();

    await user.click(screen.getByRole("button", { name: "Edit process P1" }));
    const form = screen.getByRole("form", { name: "Edit process P1" });
    await user.clear(within(form).getByLabelText("Process ID"));
    await user.type(within(form).getByLabelText("Process ID"), "Proc-A");
    await user.clear(within(form).getByLabelText("Burst time"));
    await user.type(within(form).getByLabelText("Burst time"), "8");
    await user.click(within(form).getByRole("button", { name: "Save changes" }));

    const editedRow = screen.getByRole("row", { name: /Proc-A/ });
    expect(editedRow).toHaveTextContent("8");
    expect(screen.queryByRole("row", { name: /^P1/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete process P2" }));
    expect(screen.queryByRole("row", { name: /P2/ })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Processes 3/ })).toBeInTheDocument();
  });

  it("rejects duplicate IDs and invalid numeric fields before saving", async () => {
    const user = userEvent.setup();
    renderSimulator();

    await user.click(screen.getByRole("button", { name: "Add process" }));
    const form = screen.getByRole("form", { name: "Add a process" });
    await user.clear(within(form).getByLabelText("Process ID"));
    await user.type(within(form).getByLabelText("Process ID"), "P1");
    fireEvent.change(within(form).getByLabelText("Arrival time"), {
      target: { value: "-1" },
    });
    fireEvent.change(within(form).getByLabelText("Burst time"), {
      target: { value: "0" },
    });
    fireEvent.change(within(form).getByRole("spinbutton", { name: "Priority" }), {
      target: { value: "2147483648" },
    });
    await user.click(within(form).getByRole("button", { name: "Add process" }));

    expect(within(form).getByText(/already in use/)).toBeInTheDocument();
    expect(within(form).getByText(/non-negative whole number/)).toBeInTheDocument();
    expect(within(form).getByText(/positive whole number/)).toBeInTheDocument();
    expect(within(form).getByText(/supported by the engine/)).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(exampleProcesses.length + 1);
  });

  it("confirms clearing all processes and supports canceling the action", async () => {
    const user = userEvent.setup();
    renderSimulator();

    await user.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.getByText("Clear all 4 processes?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { name: /Processes 4/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear all" }));
    await user.click(screen.getByRole("button", { name: "Yes, clear all" }));
    expect(screen.getByRole("heading", { name: /Processes 0/ })).toBeInTheDocument();
    expect(screen.getByText("No processes yet")).toBeInTheDocument();
  });

  it("loads sample datasets in one action and applies recommended settings", async () => {
    const user = userEvent.setup();
    const { onConfigurationChange } = renderSimulator();

    await user.click(screen.getByRole("button", { name: /CPU idle time/ }));
    expect(screen.getByRole("heading", { name: /Processes 3/ })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Scheduling algorithm" })).toHaveValue("fcfs");

    await user.click(screen.getByRole("button", { name: /^Different arrivals/ }));
    expect(screen.getByRole("heading", { name: /Processes 4/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Priority scheduling/ }));
    expect(
      screen.getByRole("combobox", { name: "Scheduling algorithm" }),
    ).toHaveValue("priority-preemptive");

    await user.click(screen.getByRole("button", { name: /^Round Robin/ }));
    expect(screen.getByRole("heading", { name: /Processes 4/ })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Scheduling algorithm" })).toHaveValue("round-robin");
    expect(screen.getByRole("spinbutton", { name: "Time quantum" })).toHaveValue(2);
    expect(onConfigurationChange).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /Larger workload/ }));
    expect(screen.getByRole("heading", { name: /Processes 20/ })).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(21);
  });

  it("keeps the empty workload actionable", async () => {
    const user = userEvent.setup();
    const { onRun } = renderSimulator({ initialProcesses: [] });

    await user.click(screen.getByRole("button", { name: "Run simulation" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Add at least one process before running a simulation.",
    );
    expect(onRun).not.toHaveBeenCalled();
  });
});

describe("SimulatorPage configuration and results", () => {
  it("offers and dispatches all six algorithms", async () => {
    const user = userEvent.setup();
    const { onRun } = renderSimulator();
    const select = screen.getByRole("combobox", {
      name: "Scheduling algorithm",
    });
    const algorithmIds: AlgorithmId[] = [
      "fcfs",
      "sjf",
      "srtf",
      "priority",
      "priority-preemptive",
      "round-robin",
    ];

    for (const algorithm of algorithmIds) {
      await user.selectOptions(select, algorithm);
      expect(select).toHaveValue(algorithm);
      await user.click(screen.getByRole("button", { name: "Run simulation" }));
      expect(onRun).toHaveBeenLastCalledWith(algorithm, 2);
    }
    expect(onRun).toHaveBeenCalledTimes(algorithmIds.length);
  });

  it("shows quantum only for Round Robin and validates it before running", async () => {
    const user = userEvent.setup();
    const { onRun, onConfigurationChange } = renderSimulator();
    const algorithmSelect = screen.getByRole("combobox", {
      name: "Scheduling algorithm",
    });

    expect(screen.queryByRole("spinbutton", { name: "Time quantum" })).toBeNull();
    await user.selectOptions(algorithmSelect, "round-robin");
    expect(screen.getByRole("spinbutton", { name: "Time quantum" })).toBeInTheDocument();
    expect(onConfigurationChange).toHaveBeenCalled();

    const quantum = screen.getByRole("spinbutton", { name: "Time quantum" });
    fireEvent.change(quantum, { target: { value: "0" } });
    await user.click(screen.getByRole("button", { name: "Run simulation" }));
    expect(
      screen.getByText("Time quantum must be a positive 32-bit whole number."),
    ).toBeInTheDocument();
    expect(onRun).not.toHaveBeenCalled();

    fireEvent.change(quantum, { target: { value: "3" } });
    await user.click(screen.getByRole("button", { name: "Run simulation" }));
    expect(onRun).toHaveBeenCalledWith("round-robin", 3);
  });

  it("prevents duplicate runs while loading", () => {
    renderSimulator({ loading: true });
    expect(
      screen.getByRole("button", { name: "Running in WebAssembly…" }),
    ).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Scheduling processes in the C++ WebAssembly engine…",
    );
  });

  it("renders engine metrics, process metrics, and idle timeline segments", () => {
    renderSimulator({
      initialProcesses: [{ id: "P1", arrivalTime: 0, burstTime: 4, priority: 1 }],
      result: {
        ...schedulingResultFixture,
        executionSegments: [
          { processId: "IDLE", startTime: 0, endTime: 2, isIdle: true },
          { processId: "P1", startTime: 2, endTime: 6, isIdle: false },
        ],
        processMetrics: [
          {
            ...schedulingResultFixture.processMetrics[0],
            arrivalTime: 2,
            startTime: 2,
            completionTime: 6,
            turnaroundTime: 4,
          },
        ],
        cpuUtilization: 66.6666666667,
        throughput: 1 / 6,
        totalExecutionTime: 6,
      },
    });

    expect(screen.getByText("Average waiting")).toBeInTheDocument();
    expect(screen.getByText("CPU utilization")).toBeInTheDocument();
    expect(
      screen.getByText(
        (_, element) =>
          element?.tagName === "STRONG" && element.textContent === "66.7%",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("0.17")).toBeInTheDocument();
    expect(
      screen.getByText(
        (_, element) =>
          element?.tagName === "STRONG" && element.textContent === "6 units",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /P1 6 4 0 0/ })).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Process status" }),
    ).toHaveTextContent("CPU idle");
  });
});
