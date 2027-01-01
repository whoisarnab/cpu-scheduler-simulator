import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { runScheduling, terminateSchedulerWorker } from "./services/scheduler";
import { schedulingResultFixture } from "./test/schedulingFixture";
import {
  algorithms,
  exampleProcesses,
  type SchedulingResult,
} from "./types/scheduling";

vi.mock("./services/scheduler", () => ({
  runScheduling: vi.fn(),
  terminateSchedulerWorker: vi.fn(),
}));

const mockedRunScheduling = vi.mocked(runScheduling);
const originalWindowWidth = window.innerWidth;
const simulatorResultFixture: SchedulingResult = {
  ...schedulingResultFixture,
  algorithm: "srtf",
};
const comparisonResultFixtures: SchedulingResult[] = algorithms.map(
  ({ id }) => ({
    ...schedulingResultFixture,
    algorithm: id,
  }),
);

beforeEach(() => {
  mockedRunScheduling.mockReset();
});

afterEach(() => {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: originalWindowWidth,
  });
  vi.restoreAllMocks();
});

async function openSimulator(user: ReturnType<typeof userEvent.setup>) {
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Simulator" }));
  await screen.findByRole("heading", { name: "Design your workload" });
}

describe("App simulation flow", () => {
  it("collapses the desktop navigation from the dashboard header", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(
      screen.getByRole("button", { name: "Collapse navigation" }),
    );

    expect(screen.getByRole("complementary")).toHaveClass("sidebar-collapsed");
    expect(
      screen.getByRole("button", { name: "Expand navigation" }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("opens a mobile drawer and closes it after navigation, Escape, or backdrop click", async () => {
    const user = userEvent.setup();
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 390,
    });
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Open navigation" }));
    expect(screen.getByRole("button", { name: "Close navigation" }))
      .toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Close navigation drawer" }))
      .toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dismiss navigation" }))
      .toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Compare algorithms" }));
    await screen.findByRole("heading", { name: "Same processes, six perspectives" });
    expect(screen.getByRole("button", { name: "Open navigation" }))
      .toHaveAttribute("aria-expanded", "false");

    await user.click(screen.getByRole("button", { name: "Open navigation" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Open navigation" }))
      .toHaveAttribute("aria-expanded", "false");

    await user.click(screen.getByRole("button", { name: "Open navigation" }));
    await user.click(screen.getByRole("button", { name: "Dismiss navigation" }));
    expect(screen.getByRole("button", { name: "Open navigation" }))
      .toHaveAttribute("aria-expanded", "false");
  });

  it("keeps icon-only navigation and theme controls accessible", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));

    expect(screen.getByRole("button", { name: "Simulator" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Switch to dark mode" }),
    ).toBeInTheDocument();
  });

  it("runs through the worker service, shows results, and supports repeated runs", async () => {
    const user = userEvent.setup();
    mockedRunScheduling.mockResolvedValue([simulatorResultFixture]);
    await openSimulator(user);

    await user.click(screen.getByRole("button", { name: "Run simulation" }));
    await screen.findByRole("table", { name: "Per-process scheduling results" });
    expect(mockedRunScheduling).toHaveBeenCalledTimes(1);
    expect(mockedRunScheduling).toHaveBeenLastCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ id: "P1", arrivalTime: 0, burstTime: 7 }),
      ]),
      ["srtf"],
      2,
    );

    await user.click(screen.getByRole("button", { name: "Run simulation" }));
    await waitFor(() => expect(mockedRunScheduling).toHaveBeenCalledTimes(2));
    expect(
      within(screen.getByRole("table", { name: "Per-process scheduling results" }))
        .getByRole("row", { name: /P1 4 4 0 0/ }),
    ).toBeInTheDocument();
    expect(terminateSchedulerWorker).not.toHaveBeenCalled();
  });

  it("disables repeated submissions while the worker request is pending", async () => {
    const user = userEvent.setup();
    let resolveSimulation!: (results: SchedulingResult[]) => void;
    mockedRunScheduling.mockReturnValue(
      new Promise((resolve) => {
        resolveSimulation = resolve;
      }),
    );
    await openSimulator(user);

    await user.click(screen.getByRole("button", { name: "Run simulation" }));
    const runningButton = screen.getByRole("button", {
      name: "Running in WebAssembly…",
    });
    expect(runningButton).toBeDisabled();
    await user.click(runningButton);
    expect(mockedRunScheduling).toHaveBeenCalledOnce();

    resolveSimulation([simulatorResultFixture]);
    await screen.findByRole("table", { name: "Per-process scheduling results" });
  });

  it("surfaces worker failures and clears the error after configuration changes", async () => {
    const user = userEvent.setup();
    mockedRunScheduling.mockRejectedValue(
      new Error("The WebAssembly module could not be initialized."),
    );
    await openSimulator(user);

    await user.click(screen.getByRole("button", { name: "Run simulation" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The WebAssembly module could not be initialized.",
    );

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Scheduling algorithm" }),
      "fcfs",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("Your schedule is waiting")).toBeInTheDocument();
  });

  it("invalidates results when the selected algorithm changes", async () => {
    const user = userEvent.setup();
    mockedRunScheduling.mockResolvedValue([simulatorResultFixture]);
    await openSimulator(user);

    await user.click(screen.getByRole("button", { name: "Run simulation" }));
    await screen.findByRole("table", { name: "Per-process scheduling results" });
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Scheduling algorithm" }),
      "fcfs",
    );

    expect(screen.queryByRole("table", { name: "Per-process scheduling results" }))
      .not.toBeInTheDocument();
    expect(screen.getByText("Your schedule is waiting")).toBeInTheDocument();
  });

  it("compares all six algorithms with the same workload and quantum", async () => {
    const user = userEvent.setup();
    mockedRunScheduling
      .mockResolvedValueOnce([simulatorResultFixture])
      .mockResolvedValueOnce(comparisonResultFixtures);
    await openSimulator(user);

    await user.click(screen.getByRole("button", { name: "Run simulation" }));
    await screen.findByRole("table", { name: "Per-process scheduling results" });
    await user.click(screen.getByRole("button", { name: "Compare algorithms" }));

    expect(await screen.findByText("Ready when you are")).toBeInTheDocument();
    const quantum = screen.getByRole("spinbutton", {
      name: "Round Robin time quantum",
    });
    await user.clear(quantum);
    await user.type(quantum, "3");
    await user.click(screen.getByRole("button", { name: "Run all six" }));

    await screen.findByText("6 / 6");
    expect(mockedRunScheduling).toHaveBeenCalledTimes(2);
    expect(mockedRunScheduling).toHaveBeenNthCalledWith(
      2,
      exampleProcesses,
      algorithms.map(({ id }) => id),
      3,
    );
  });

  it("surfaces a failed comparison without presenting results", async () => {
    const user = userEvent.setup();
    mockedRunScheduling.mockRejectedValue(
      new Error("The comparison engine failed."),
    );
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Compare algorithms" }));
    await screen.findByRole("heading", { name: "Same processes, six perspectives" });
    await user.click(screen.getByRole("button", { name: "Run all six" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The comparison engine failed.",
    );
    expect(screen.queryByText("6 / 6")).not.toBeInTheDocument();
  });
});
