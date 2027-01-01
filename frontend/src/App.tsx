import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { DashboardPage } from "./pages/DashboardPage";
import { Sidebar, type PageId } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { useTheme } from "./hooks/useTheme";
import {
  runScheduling,
  terminateSchedulerWorker,
} from "./services/scheduler";
import {
  algorithms,
  exampleProcesses,
  type AlgorithmId,
  type ProcessInput,
  type SchedulingResult,
} from "./types/scheduling";

const SimulatorPage = lazy(() =>
  import("./pages/SimulatorPage").then((module) => ({
    default: module.SimulatorPage,
  })),
);
const ComparisonPageLazy = lazy(() =>
  import("./pages/ComparisonPage").then((module) => ({
    default: module.ComparisonPage,
  })),
);
const LearningPage = lazy(() =>
  import("./pages/LearningPage").then((module) => ({
    default: module.LearningPage,
  })),
);

export default function App() {
  const [page, setPage] = useState<PageId>("dashboard");
  const [processes, setProcesses] = useState<ProcessInput[]>(
    exampleProcesses.map((process) => ({ ...process })),
  );
  const [results, setResults] = useState<SchedulingResult[]>([]);
  const [comparisonResults, setComparisonResults] = useState<
    SchedulingResult[]
  >([]);
  const [algorithm, setAlgorithm] = useState<AlgorithmId>("srtf");
  const [quantum, setQuantum] = useState("2");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => window.innerWidth <= 820,
  );
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const simulationInProgress = useRef(false);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => () => terminateSchedulerWorker(), []);

  useEffect(() => {
    function updateViewport() {
      const isMobile = window.innerWidth <= 820;
      setIsMobileViewport(isMobile);
      if (isMobile) {
        setCollapsed(false);
      } else {
        setMobileNavigationOpen(false);
      }
    }

    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  useEffect(() => {
    if (!mobileNavigationOpen) {
      return;
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileNavigationOpen(false);
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileNavigationOpen]);

  useEffect(() => {
    if (!isMobileViewport || !mobileNavigationOpen) {
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobileViewport, mobileNavigationOpen]);

  async function simulate(
    algorithmIds: AlgorithmId[],
    quantum: number,
    isComparison = false,
  ) {
    if (simulationInProgress.current) {
      return;
    }
    simulationInProgress.current = true;
    setLoading(true);
    setError("");
    try {
      const nextResults = await runScheduling(processes, algorithmIds, quantum);
      setResults((current) => {
        const unchanged = current.filter(
          (result) => !algorithmIds.includes(result.algorithm),
        );
        return [...unchanged, ...nextResults];
      });
      if (isComparison) {
        setComparisonResults(nextResults);
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to run the scheduling engine. Check the WebAssembly setup.",
      );
    } finally {
      simulationInProgress.current = false;
      setLoading(false);
    }
  }

  const latestResult = results.at(-1) ?? null;
  const simulatorResult =
    results.find((result) => result.algorithm === algorithm) ?? null;

  function updateProcesses(nextProcesses: ProcessInput[]) {
    setProcesses(nextProcesses);
    setResults([]);
    setComparisonResults([]);
    setError("");
  }

  function invalidateResults() {
    setResults([]);
    setComparisonResults([]);
    setError("");
  }

  function navigateTo(page: PageId) {
    setPage(page);
    setMobileNavigationOpen(false);
  }

  function toggleNavigation() {
    if (isMobileViewport) {
      setMobileNavigationOpen((open) => !open);
    } else {
      setCollapsed((value) => !value);
    }
  }

  return (
    <div className="app-shell">
      <Sidebar
        isMobileViewport={isMobileViewport}
        mobileOpen={mobileNavigationOpen}
        activePage={page}
        onNavigate={navigateTo}
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
        onClose={() => setMobileNavigationOpen(false)}
      />
      {isMobileViewport && mobileNavigationOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Dismiss navigation"
          onClick={() => setMobileNavigationOpen(false)}
        />
      )}
      <main
        className={`main-content ${
          !isMobileViewport && collapsed ? "main-content-expanded" : ""
        }`}
      >
        <Topbar
          page={page}
          theme={theme}
          collapsed={collapsed}
          isMobileViewport={isMobileViewport}
          mobileNavigationOpen={mobileNavigationOpen}
          onToggleNavigation={toggleNavigation}
          onToggleTheme={toggleTheme}
        />
        <div className="page-content">
          {error && <div className="error-banner" role="alert"><span className="error-icon">!</span><div><strong>Simulation couldn’t run</strong><span>{error}</span></div><button onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}
          {page === "dashboard" && <DashboardPage result={latestResult} onNavigate={setPage} />}
          <Suspense fallback={<div className="page-loading" role="status">Preparing your workspace…</div>}>
            {page === "simulator" && (
              <SimulatorPage
                processes={processes}
                onProcessesChange={updateProcesses}
                algorithm={algorithm}
                quantum={quantum}
                onAlgorithmChange={setAlgorithm}
                onQuantumChange={setQuantum}
                result={simulatorResult}
                loading={loading}
                onRun={(algorithm, quantum) => void simulate([algorithm], quantum)}
                onConfigurationChange={invalidateResults}
              />
            )}
            {page === "comparison" && (
              <ComparisonPageLazy
                processes={processes}
                results={comparisonResults}
                loading={loading}
                quantum={quantum}
                onQuantumChange={setQuantum}
                onConfigurationChange={invalidateResults}
                onRun={(quantum) =>
                  void simulate(
                    algorithms.map((algorithm) => algorithm.id),
                    quantum,
                    true,
                  )
                }
                onNavigate={setPage}
              />
            )}
            {page === "learning" && <LearningPage onNavigate={setPage} />}
          </Suspense>
          <footer className="app-footer"><span>Schedulr <span>·</span> CPU scheduling, made clear.</span><span>Built for curious minds <span>✳</span></span></footer>
        </div>
      </main>
    </div>
  );
}
