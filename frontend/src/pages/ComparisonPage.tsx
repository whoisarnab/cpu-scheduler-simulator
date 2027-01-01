import { useMemo, useState } from "react";
import {
  ArrowRight,
  Download,
  FileJson,
  GitCompareArrows,
  Play,
  Printer,
  TableProperties,
} from "lucide-react";
import { PerformanceChart } from "../charts/PerformanceChart";
import { EmptyState } from "../components/EmptyState";
import type { PageId } from "../components/Sidebar";
import type { ProcessInput, SchedulingResult } from "../types/scheduling";
import { algorithms } from "../types/scheduling";
import {
  algorithmColors,
  chartMetrics,
  comparisonMetrics,
  exportComparisonCsv,
  exportSimulationJson,
  formatMetric,
  getMetricInsights,
  getMetricMean,
  sortComparisonResults,
  type ComparisonMetric,
  type SortDirection,
} from "../services/comparison";

interface ComparisonPageProps {
  processes: ProcessInput[];
  results: SchedulingResult[];
  loading: boolean;
  quantum: string;
  onQuantumChange: (quantum: string) => void;
  onConfigurationChange: () => void;
  onRun: (quantum: number) => void;
  onNavigate: (page: PageId) => void;
}

export function ComparisonPage({
  processes,
  results,
  loading,
  quantum,
  onQuantumChange,
  onConfigurationChange,
  onRun,
  onNavigate,
}: ComparisonPageProps) {
  const [sortMetric, setSortMetric] =
    useState<ComparisonMetric>("averageWaitingTime");
  const [sortDirection, setSortDirection] =
    useState<SortDirection>("ascending");
  const [exportError, setExportError] = useState("");
  const hasResults = results.length > 0;
  const quantumValue = Number(quantum);
  const quantumValid =
    Number.isInteger(quantumValue) &&
    quantumValue >= 1 &&
    quantumValue <= 2_147_483_647;
  const sortedResults = useMemo(
    () => sortComparisonResults(results, sortMetric, sortDirection),
    [results, sortDirection, sortMetric],
  );
  const insights = useMemo(() => getMetricInsights(results), [results]);
  const metricMeans = useMemo(
    () =>
      comparisonMetrics.map(({ id }) => ({
        metric: id,
        mean: getMetricMean(results, id),
        resultCount: results.filter((result) =>
          Number.isFinite(result[id]),
        ).length,
      })),
    [results],
  );
  const workload = useMemo(() => summarizeWorkload(processes), [processes]);

  function runComparison() {
    if (!loading && processes.length > 0 && quantumValid) {
      setExportError("");
      onRun(quantumValue);
    }
  }

  function changeSort(metric: ComparisonMetric) {
    if (metric === sortMetric) {
      setSortDirection((direction) =>
        direction === "ascending" ? "descending" : "ascending",
      );
      return;
    }
    setSortMetric(metric);
    setSortDirection(
      comparisonMetrics.find((item) => item.id === metric)?.goal === "maximize"
        ? "descending"
        : "ascending",
    );
  }

  function exportCsv() {
    exportTextFile(
      "scheduler-comparison.csv",
      exportComparisonCsv(results, processes, quantumValue),
      "text/csv;charset=utf-8",
    );
  }

  function exportJson() {
    exportTextFile(
      "scheduler-simulation-results.json",
      exportSimulationJson(results, processes, quantumValue),
      "application/json;charset=utf-8",
    );
  }

  function exportTextFile(filename: string, contents: string, type: string) {
    setExportError("");
    try {
      const blob = new Blob([contents], { type });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      try {
        link.href = url;
        link.download = filename;
        link.hidden = true;
        document.body.append(link);
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 0);
      }
    } catch (cause) {
      const detail =
        cause instanceof Error ? ` ${cause.message}` : " Please try again.";
      setExportError(`Unable to create the export.${detail}`);
    }
  }

  const quantumError = !quantumValid
    ? "Time quantum must be a positive 32-bit integer."
    : "";

  return (
    <div className="page-stack comparison-page">
      <div className="page-intro">
        <div>
          <span className="welcome-pill">
            <TableProperties size={13} /> WORKLOAD ANALYTICS
          </span>
          <h2>Same processes, six perspectives</h2>
          <p>
            Compare the C++ engine&apos;s schedules for one workload. Results
            describe this dataset; no algorithm is universally best.
          </p>
        </div>
        <button
          className="button button-primary comparison-run-button"
          type="button"
          disabled={loading || processes.length === 0 || !quantumValid}
          onClick={runComparison}
        >
          {loading ? (
            <span className="spinner" aria-hidden="true" />
          ) : (
            <Play size={15} fill="currentColor" />
          )}
          {loading ? "Comparing…" : "Run all six"}
        </button>
      </div>

      <section className="panel comparison-controls" aria-label="Comparison setup">
        <div className="comparison-context">
          <span className="quick-icon quick-icon-purple">
            <GitCompareArrows size={18} />
          </span>
          <div>
            <strong>Current workload</strong>
            <span>
              {processes.length} processes · configured in the simulator
            </span>
          </div>
        </div>
        <label className="field-label compact-label">
          ROUND ROBIN QUANTUM
          <input
            aria-label="Round Robin time quantum"
            aria-invalid={Boolean(quantumError)}
            aria-describedby={
              quantumError ? "comparison-quantum-error" : "quantum-help"
            }
            type="number"
            min="1"
            max="2147483647"
            step="1"
            value={quantum}
            disabled={loading}
            onChange={(event) => {
              onQuantumChange(event.target.value);
              onConfigurationChange();
            }}
          />
          <span className="field-help" id="quantum-help">
            Used by Round Robin only.
          </span>
          {quantumError && (
            <span
              className="field-error"
              id="comparison-quantum-error"
              role="alert"
            >
              {quantumError}
            </span>
          )}
        </label>
      </section>

      {loading && (
        <div className="comparison-loading" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>
            Running all six algorithms in the C++ WebAssembly engine…
          </span>
        </div>
      )}

      {hasResults ? (
        <>
          <section
            className="comparison-overview"
            aria-label="Workload and comparison summary"
          >
            <SummaryCard
              label="Algorithms compared"
              value={`${results.length} / ${algorithms.length}`}
              detail="C++ engine results"
            />
            <SummaryCard
              label="Processes"
              value={String(workload.processCount)}
              detail="Same input for every algorithm"
            />
            <SummaryCard
              label="Combined CPU burst"
              value={formatMetric(workload.totalBurstTime, "totalExecutionTime")}
              detail="Sum of configured burst times"
            />
            <SummaryCard
              label="Arrival-time range"
              value={
                workload.arrivalRange
                  ? `${workload.arrivalRange[0]}–${workload.arrivalRange[1]} units`
                  : "—"
              }
              detail="Earliest to latest process arrival"
            />
          </section>

          {results.length < algorithms.length && (
            <div className="comparison-incomplete" role="status">
              {results.length} of {algorithms.length} algorithms have results.
              Run the comparison to compute any missing algorithms.
            </div>
          )}

          <section
            className="panel comparison-summary-statistics"
            aria-labelledby="summary-statistics-title"
          >
            <div className="panel-heading">
              <div>
                <h2 id="summary-statistics-title">Summary statistics</h2>
                <p>
                  Arithmetic means of each algorithm&apos;s aggregate result;
                  these are descriptive, not a separate schedule.
                </p>
              </div>
            </div>
            <div className="summary-statistics-grid">
              {metricMeans.map(({ metric, mean, resultCount }) => {
                const definition = comparisonMetrics.find(
                  (item) => item.id === metric,
                );
                if (!definition) {
                  return null;
                }
                return (
                  <article
                    className="summary-stat-card"
                    key={metric}
                    aria-label={`Mean ${definition.label} across algorithms`}
                  >
                    <span>{definition.label}</span>
                    <strong>
                      {mean === null ? "—" : formatMetric(mean, metric)}
                    </strong>
                    <small>
                      {resultCount} algorithm
                      {resultCount === 1 ? "" : "s"} included
                    </small>
                  </article>
                );
              })}
            </div>
          </section>

          <section
            className="panel comparison-insights-panel"
            aria-labelledby="insights-title"
          >
            <div className="panel-heading">
              <div>
                <h2 id="insights-title">Best results for this workload</h2>
                <p>
                  Leaders are based on unrounded engine metrics. Ties are shown
                  together.
                </p>
              </div>
              <span className="panel-badge">
                <span /> WORKLOAD-SPECIFIC
              </span>
            </div>
            <div className="comparison-insights">
              {insights.map((insight) => {
                const definition = comparisonMetrics.find(
                  (item) => item.id === insight.metric,
                );
                if (!definition) {
                  return null;
                }
                return (
                  <article
                    className="insight-card"
                    key={insight.metric}
                    aria-label={`${definition.label} insight`}
                  >
                    <span>{definition.label}</span>
                    <strong>
                      {insight.algorithms.length > 0
                        ? insight.algorithms
                            .map(
                              (id) =>
                                algorithms.find(
                                  (algorithm) => algorithm.id === id,
                                )?.shortName ?? id,
                            )
                            .join(", ")
                        : "Not available"}
                    </strong>
                    <small>
                      {insight.value === null
                        ? "No finite result for this metric"
                        : formatMetric(insight.value, insight.metric)}
                    </small>
                  </article>
                );
              })}
            </div>
          </section>

          <section
            className="comparison-stats"
            aria-label="Performance comparison charts"
          >
            {chartMetrics.map((metric) => {
              const definition = comparisonMetrics.find(
                (item) => item.id === metric,
              );
              if (!definition) {
                return null;
              }
              return (
                <article className="panel chart-panel" key={metric}>
                  <div className="panel-heading">
                    <div>
                      <h2>{definition.label}</h2>
                      <p>
                        {definition.goal === "minimize"
                          ? "Lower is better for this workload."
                          : "Higher is better for this workload."}
                      </p>
                    </div>
                  </div>
                  <PerformanceChart results={results} metric={metric} />
                </article>
              );
            })}
          </section>

          <section
            className="panel comparison-table-panel"
            aria-labelledby="comparison-results-title"
          >
            <div className="panel-heading">
              <div>
                <h2 id="comparison-results-title">Performance summary</h2>
                <p>
                  Values are rounded to two decimals for display. Select a
                  metric heading to sort.
                </p>
              </div>
              <span className="panel-badge">
                <span /> {results.length} ALGORITHMS
              </span>
            </div>
            <div className="comparison-actions" aria-label="Export comparison">
              <button
                className="button button-outline button-small"
                type="button"
                disabled={loading}
                onClick={exportCsv}
              >
                <Download size={14} /> Export CSV
              </button>
              <button
                className="button button-outline button-small"
                type="button"
                disabled={loading}
                onClick={exportJson}
              >
                <FileJson size={14} /> Export complete JSON
              </button>
              <button
                className="button button-quiet button-small"
                type="button"
                disabled={loading}
                onClick={() => window.print()}
              >
                <Printer size={14} /> Print report
              </button>
            </div>
            {exportError && (
              <div className="inline-error" role="alert">
                {exportError}
              </div>
            )}
            <div className="table-scroll">
              <table className="comparison-table" aria-label="Algorithm performance comparison">
                <thead>
                  <tr>
                    <th scope="col">ALGORITHM</th>
                    {comparisonMetrics.map((metric) => (
                      <th
                        key={metric.id}
                        scope="col"
                        aria-sort={
                          sortMetric === metric.id
                            ? sortDirection
                            : "none"
                        }
                      >
                        <button
                          className="comparison-sort-button"
                          type="button"
                          aria-label={`Sort by ${metric.label}${
                            sortMetric === metric.id
                              ? `, currently ${sortDirection}`
                              : ""
                          }`}
                          onClick={() => changeSort(metric.id)}
                        >
                          {metric.label}
                          <span aria-hidden="true">
                            {sortMetric !== metric.id
                              ? "↕"
                              : sortDirection === "ascending"
                                ? "↑"
                                : "↓"}
                          </span>
                          <small>({metric.unit})</small>
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedResults.map((result) => {
                    const algorithm = algorithms.find(
                      (item) => item.id === result.algorithm,
                    );
                    return (
                      <tr key={result.algorithm}>
                        <td>
                          <span
                            className="algorithm-color"
                            style={{
                              backgroundColor: algorithmColors[result.algorithm],
                            }}
                            aria-hidden="true"
                          />
                          {algorithm?.name ?? result.algorithm}
                        </td>
                        {comparisonMetrics.map((metric) => (
                          <td key={metric.id}>
                            {formatMetric(result[metric.id], metric.id)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          <button
            className="text-action comparison-rerun"
            type="button"
            disabled={loading || processes.length === 0 || !quantumValid}
            onClick={runComparison}
          >
            Run comparison again <ArrowRight size={15} />
          </button>
        </>
      ) : loading ? null : (
        <section className="panel comparison-empty">
          <EmptyState
            title={processes.length ? "Ready when you are" : "Add a workload first"}
            description={
              processes.length
                ? "Compare six real schedules on your current process workload. Results come directly from the C++ engine."
                : "Add processes in the simulator before comparing scheduling strategies."
            }
            actionLabel={
              processes.length ? "Run all six algorithms" : "Open the simulator"
            }
            onAction={
              processes.length ? runComparison : () => onNavigate("simulator")
            }
          />
        </section>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <article className="panel comparison-summary-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function summarizeWorkload(processes: ProcessInput[]) {
  if (processes.length === 0) {
    return {
      processCount: 0,
      totalBurstTime: 0,
      arrivalRange: null as [number, number] | null,
    };
  }

  let earliestArrival = Number.POSITIVE_INFINITY;
  let latestArrival = Number.NEGATIVE_INFINITY;
  let totalBurstTime = 0;
  for (const process of processes) {
    earliestArrival = Math.min(earliestArrival, process.arrivalTime);
    latestArrival = Math.max(latestArrival, process.arrivalTime);
    totalBurstTime += process.burstTime;
  }
  return {
    processCount: processes.length,
    totalBurstTime,
    arrivalRange: [earliestArrival, latestArrival] as [number, number],
  };
}
