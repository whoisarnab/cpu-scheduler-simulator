import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { schedulingResultFixture } from "../test/schedulingFixture";
import {
  algorithms,
  exampleProcesses,
  type ProcessInput,
  type SchedulingResult,
} from "../types/scheduling";
import { ComparisonPage } from "./ComparisonPage";

vi.mock("../charts/PerformanceChart", () => ({
  PerformanceChart: ({ metric }: { metric: string }) => (
    <div data-testid={`chart-${metric}`} />
  ),
}));

const comparisonResults: SchedulingResult[] = algorithms.map(
  ({ id }, index) => ({
    ...schedulingResultFixture,
    algorithm: id,
    averageWaitingTime: index < 2 ? 1 : index + 1,
    averageTurnaroundTime: 10 + index,
    averageResponseTime: 8 - index,
    cpuUtilization: 60 + index * 5,
    throughput: index / 10,
    totalExecutionTime: 20 + index,
  }),
);

interface HarnessProps {
  processes?: ProcessInput[];
  results?: SchedulingResult[];
  onRun?: (quantum: number) => void;
  onNavigate?: (page: "dashboard" | "simulator" | "comparison" | "learning") => void;
}

function ComparisonHarness({
  processes = exampleProcesses,
  results = [],
  onRun = () => {},
  onNavigate = () => {},
}: HarnessProps) {
  const [quantum, setQuantum] = useState("2");
  return (
    <ComparisonPage
      processes={processes}
      results={results}
      loading={false}
      quantum={quantum}
      onQuantumChange={setQuantum}
      onConfigurationChange={() => {}}
      onRun={onRun}
      onNavigate={onNavigate}
    />
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (originalWindowPrint) {
    Object.defineProperty(window, "print", originalWindowPrint);
  } else {
    Reflect.deleteProperty(window, "print");
  }
});

const originalWindowPrint = Object.getOwnPropertyDescriptor(window, "print");

describe("algorithm comparison page", () => {
  it("validates Round Robin quantum and requests comparison for a valid workload", async () => {
    const user = userEvent.setup();
    const onRun = vi.fn();
    render(<ComparisonHarness onRun={onRun} />);

    const quantum = screen.getByRole("spinbutton", {
      name: "Round Robin time quantum",
    });
    await user.clear(quantum);
    await user.type(quantum, "0");
    expect(quantum).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Run all six" })).toBeDisabled();

    await user.clear(quantum);
    await user.type(quantum, "3");
    await user.click(screen.getByRole("button", { name: "Run all six" }));
    expect(onRun).toHaveBeenCalledWith(3);
  });

  it("shows an empty-workload action without submitting a request", async () => {
    const user = userEvent.setup();
    const onRun = vi.fn();
    const onNavigate = vi.fn();
    render(
      <ComparisonHarness
        processes={[]}
        onRun={onRun}
        onNavigate={onNavigate}
      />,
    );

    expect(screen.getByText("Add a workload first")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /Open the simulator/ }),
    );
    expect(onNavigate).toHaveBeenCalledWith("simulator");
    expect(onRun).not.toHaveBeenCalled();
  });

  it("renders workload facts, all metric charts, insights and sortable actual results", async () => {
    const user = userEvent.setup();
    render(
      <ComparisonHarness
        processes={exampleProcesses}
        results={comparisonResults}
      />,
    );

    expect(screen.getByText("6 / 6")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    for (const metric of [
      "averageWaitingTime",
      "averageTurnaroundTime",
      "averageResponseTime",
      "cpuUtilization",
      "throughput",
    ]) {
      expect(screen.getByTestId(`chart-${metric}`)).toBeInTheDocument();
    }

    const waitingInsight = screen.getByRole("article", {
      name: "Average waiting time insight",
    });
    expect(waitingInsight).toHaveTextContent("FCFS, SJF");
    expect(waitingInsight).toHaveTextContent("1.00 time units");
    expect(
      screen.getByRole("article", {
        name: "Mean Average waiting time across algorithms",
      }),
    ).toHaveTextContent("3.33 time units");
    expect(screen.getByText(/no algorithm is universally best/i)).toBeInTheDocument();

    const table = screen.getByRole("table", {
      name: "Algorithm performance comparison",
    });
    expect(
      within(table).getAllByRole("row")[1],
    ).toHaveTextContent("First Come, First Served");
    await user.click(
      screen.getByRole("button", { name: "Sort by CPU utilization" }),
    );
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent(
      "Round Robin",
    );
    expect(within(table).getByText("0.50 processes / time unit")).toBeInTheDocument();
    expect(within(table).getByText("25.00 time units")).toBeInTheDocument();
  });

  it("shows incomplete metrics as unavailable without inventing insight winners", () => {
    const incomplete = {
      ...schedulingResultFixture,
      averageWaitingTime: Number.NaN,
      cpuUtilization: Number.POSITIVE_INFINITY,
    };
    render(
      <ComparisonHarness
        processes={exampleProcesses}
        results={[incomplete]}
      />,
    );

    expect(screen.getByText(/1 of 6 algorithms have results/)).toBeInTheDocument();
    expect(
      screen.getByRole("article", { name: "Average waiting time insight" }),
    ).toHaveTextContent("Not available");
    expect(screen.getByRole("table")).toHaveTextContent("—");
  });

  it("downloads CSV and complete JSON files and offers a print report", async () => {
    const user = userEvent.setup();
    const downloads: string[] = [];
    const createObjectURL = vi.fn((_blob: Blob) => "blob:comparison-export");
    const revokeObjectURL = vi.fn();
    const nativeURL = globalThis.URL;
    vi.stubGlobal(
      "URL",
      Object.assign(class extends nativeURL {}, {
        createObjectURL,
        revokeObjectURL,
      }),
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      function (this: HTMLAnchorElement) {
        downloads.push(this.download);
      },
    );
    const print = vi.fn();
    Object.defineProperty(window, "print", {
      configurable: true,
      value: print,
    });
    render(
      <ComparisonHarness
        processes={exampleProcesses}
        results={comparisonResults}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Export CSV" }));
    await user.click(
      screen.getByRole("button", { name: "Export complete JSON" }),
    );
    await user.click(screen.getByRole("button", { name: "Print report" }));

    expect(downloads).toEqual([
      "scheduler-comparison.csv",
      "scheduler-simulation-results.json",
    ]);
    expect(createObjectURL).toHaveBeenCalledTimes(2);
    expect(createObjectURL.mock.calls[0][0]).toBeInstanceOf(Blob);
    expect(print).toHaveBeenCalledOnce();
  });

  it("surfaces export API failures instead of silently dropping a download", async () => {
    const user = userEvent.setup();
    const nativeURL = globalThis.URL;
    vi.stubGlobal(
      "URL",
      Object.assign(class extends nativeURL {}, {
        createObjectURL: vi.fn(() => {
          throw new Error("Download blocked.");
        }),
        revokeObjectURL: vi.fn(),
      }),
    );
    render(
      <ComparisonHarness
        processes={exampleProcesses}
        results={comparisonResults}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Export CSV" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to create the export. Download blocked.",
    );
  });
});
