import { useState } from "react";
import {
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { GanttChart } from "../components/GanttChart";
import { ProcessForm } from "../components/ProcessForm";
import { ProcessTable } from "../components/ProcessTable";
import type {
  AlgorithmId,
  ProcessDataset,
  ProcessInput,
  SchedulingResult,
} from "../types/scheduling";
import { algorithms, processDatasets } from "../types/scheduling";
import { processColorForIndex } from "../services/processColors";

interface SimulatorPageProps {
  processes: ProcessInput[];
  onProcessesChange: (processes: ProcessInput[]) => void;
  algorithm: AlgorithmId;
  quantum: string;
  onAlgorithmChange: (algorithm: AlgorithmId) => void;
  onQuantumChange: (quantum: string) => void;
  result: SchedulingResult | null;
  loading: boolean;
  onRun: (algorithm: AlgorithmId, quantum: number) => void;
  onConfigurationChange: () => void;
}

export function SimulatorPage({
  processes,
  onProcessesChange,
  algorithm,
  quantum,
  onAlgorithmChange,
  onQuantumChange,
  result,
  loading,
  onRun,
  onConfigurationChange,
}: SimulatorPageProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingProcess, setEditingProcess] = useState<ProcessInput>();
  const [confirmClear, setConfirmClear] = useState(false);
  const [actionError, setActionError] = useState("");
  const selectedAlgorithm = algorithms.find((item) => item.id === algorithm);
  const needsQuantum = algorithm === "round-robin";
  const quantumValue = Number(quantum);
  const quantumError =
    needsQuantum &&
    (!Number.isInteger(quantumValue) ||
      quantumValue < 1 ||
      quantumValue > 2_147_483_647)
      ? "Time quantum must be a positive 32-bit whole number."
      : "";

  function openAddForm() {
    setEditingProcess(undefined);
    setFormOpen(true);
    setConfirmClear(false);
    setActionError("");
  }

  function saveProcess(nextProcess: ProcessInput, previousProcess?: ProcessInput) {
    const nextProcesses = previousProcess
      ? processes.map((process) =>
          process === previousProcess ? nextProcess : process,
        )
      : [...processes, nextProcess];
    onProcessesChange(nextProcesses);
    setFormOpen(false);
    setEditingProcess(undefined);
    setConfirmClear(false);
    setActionError("");
  }

  function deleteProcess(processToDelete: ProcessInput) {
    onProcessesChange(
      processes.filter((process) => process !== processToDelete),
    );
    if (editingProcess === processToDelete) {
      setEditingProcess(undefined);
      setFormOpen(false);
    }
    setConfirmClear(false);
    setActionError("");
  }

  function clearProcesses() {
    if (processes.length === 0 || loading) {
      return;
    }
    setConfirmClear(true);
  }

  function confirmClearProcesses() {
    if (loading) {
      return;
    }
    onProcessesChange([]);
    setEditingProcess(undefined);
    setFormOpen(false);
    setConfirmClear(false);
    setActionError("");
  }

  function loadDataset(dataset: ProcessDataset) {
    if (loading) {
      return;
    }
    onProcessesChange(dataset.processes.map((process) => ({ ...process })));
    if (dataset.algorithm) {
      onAlgorithmChange(dataset.algorithm);
    }
    if (dataset.quantum !== undefined) {
      onQuantumChange(String(dataset.quantum));
    }
    onConfigurationChange();
    setEditingProcess(undefined);
    setFormOpen(false);
    setConfirmClear(false);
    setActionError("");
  }

  function selectAlgorithm(nextAlgorithm: AlgorithmId) {
    onAlgorithmChange(nextAlgorithm);
    setActionError("");
    onConfigurationChange();
  }

  function updateQuantum(value: string) {
    onQuantumChange(value);
    setActionError("");
    onConfigurationChange();
  }

  function runSimulation() {
    if (loading) {
      return;
    }
    if (processes.length === 0) {
      setActionError("Add at least one process before running a simulation.");
      return;
    }
    if (quantumError) {
      setActionError("");
      return;
    }
    setActionError("");
    onRun(algorithm, quantumValue);
  }

  return (
    <div className="page-stack">
      <div className="page-intro">
        <div>
          <h2>Design your workload</h2>
          <p>
            Manage processes, choose a scheduling strategy, and run the C++
            engine.
          </p>
        </div>
        <button
          className="button button-quiet"
          type="button"
          onClick={() => loadDataset(processDatasets[0])}
          disabled={loading}
        >
          <RotateCcw size={15} /> Load basic example
        </button>
      </div>

      <section className="panel sample-panel" aria-labelledby="samples-title">
        <div className="panel-heading">
          <div>
            <h2 id="samples-title">Start with a sample</h2>
            <p>Load a ready-made process set in one click.</p>
          </div>
        </div>
        <div className="sample-dataset-grid">
          {processDatasets.map((dataset) => (
            <button
              className="sample-dataset-button"
              key={dataset.id}
              type="button"
              onClick={() => loadDataset(dataset)}
              disabled={loading}
              title={dataset.description}
            >
              <span>{dataset.name}</span>
              <small>{dataset.processes.length} processes</small>
            </button>
          ))}
        </div>
      </section>

      <section className="panel process-panel" aria-labelledby="processes-title">
        <div className="panel-heading">
          <div>
            <h2 id="processes-title">
              Processes <span className="count-pill">{processes.length}</span>
            </h2>
            <p>
              Arrival, burst, and priority values are integer time units. Lower
              priority numbers run first.
            </p>
          </div>
          <div className="process-panel-actions">
            <button
              className="button button-outline button-small"
              type="button"
              onClick={openAddForm}
              disabled={loading}
            >
              <Plus size={15} /> Add process
            </button>
            <button
              className="button button-quiet button-small"
              type="button"
              onClick={clearProcesses}
              disabled={loading || processes.length === 0}
            >
              <Trash2 size={14} /> Clear all
            </button>
          </div>
        </div>
        {confirmClear && (
          <div className="clear-confirmation" role="group" aria-labelledby="clear-confirmation-title">
            <div>
              <strong id="clear-confirmation-title">
                Clear all {processes.length} processes?
              </strong>
              <p>This cannot be undone.</p>
            </div>
            <div className="clear-confirmation-actions">
              <button
                className="button button-danger button-small"
                type="button"
                onClick={confirmClearProcesses}
                disabled={loading}
              >
                Yes, clear all
              </button>
              <button
                className="button button-quiet button-small"
                type="button"
                onClick={() => setConfirmClear(false)}
                disabled={loading}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {formOpen && (
          <ProcessForm
            key={editingProcess?.id ?? "new-process"}
            processes={processes}
            editingProcess={editingProcess}
            disabled={loading}
            onSave={saveProcess}
            onCancel={() => {
              setFormOpen(false);
              setEditingProcess(undefined);
            }}
          />
        )}

        {processes.length > 0 ? (
          <ProcessTable
            processes={processes}
            disabled={loading}
            onEdit={(process) => {
              setEditingProcess(process);
              setFormOpen(true);
              setActionError("");
            }}
            onDelete={deleteProcess}
          />
        ) : (
          <EmptyState
            compact
            title="No processes yet"
            description="Add a process or load a sample dataset to get started."
            actionLabel="Add first process"
            onAction={openAddForm}
          />
        )}
      </section>

      <section className="panel config-panel" aria-labelledby="strategy-title">
        <div className="panel-heading">
          <div>
            <h2 id="strategy-title">Choose a strategy</h2>
            <p>
              {selectedAlgorithm?.description} Lower priority values take
              precedence.
            </p>
          </div>
          <span className="engine-status"><span /> C++ ENGINE</span>
        </div>
        <div className="config-row">
          <label className="field-label">
            Scheduling algorithm
            <select
              aria-label="Scheduling algorithm"
              value={algorithm}
              disabled={loading}
              onChange={(event) => {
                const next = algorithms.find(
                  (item) => item.id === event.target.value,
                );
                if (next) {
                  selectAlgorithm(next.id);
                }
              }}
            >
              {algorithms.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </label>
          {needsQuantum && (
            <label className="field-label quantum-field">
              Time quantum
              <input
                aria-label="Time quantum"
                aria-invalid={Boolean(quantumError)}
                aria-describedby={quantumError ? "quantum-error" : undefined}
                type="number"
                inputMode="numeric"
                min="1"
                max="2147483647"
                step="1"
                value={quantum}
                disabled={loading}
                onChange={(event) => updateQuantum(event.target.value)}
              />
              {quantumError && (
                <span className="field-error" id="quantum-error" role="alert">
                  {quantumError}
                </span>
              )}
            </label>
          )}
          <button
            className="button button-primary run-button"
            type="button"
            onClick={runSimulation}
            disabled={loading}
          >
            {loading ? (
              <span className="spinner" aria-hidden="true" />
            ) : (
              <Play size={15} fill="currentColor" />
            )}
            {loading ? "Running in WebAssembly…" : "Run simulation"}
          </button>
        </div>
        {actionError && (
          <div className="inline-error" role="alert">
            {actionError}
          </div>
        )}
      </section>

      <section className="panel results-panel" aria-labelledby="results-title">
        <div className="panel-heading">
          <div>
            <h2 id="results-title">Simulation results</h2>
            <p>
              {result
                ? `${algorithms.find((item) => item.id === result.algorithm)?.name} · C++ engine output`
                : "Run a simulation to see its timeline and metrics."}
            </p>
          </div>
          {result && (
            <span className="panel-badge"><span /> ENGINE RESULT</span>
          )}
        </div>
        {result ? (
          <>
            <div className="simulation-summary-grid">
              <ResultMetric label="Average waiting" value={result.averageWaitingTime} />
              <ResultMetric label="Average turnaround" value={result.averageTurnaroundTime} />
              <ResultMetric label="Average response" value={result.averageResponseTime} />
              <ResultMetric
                label="CPU utilization"
                value={result.cpuUtilization}
                suffix="%"
                decimals={1}
              />
              <ResultMetric
                label="Throughput"
                value={result.throughput}
                suffix=" processes / unit"
              />
              <ResultMetric
                label="Total execution time"
                value={result.totalExecutionTime}
                suffix=" units"
                decimals={0}
              />
            </div>
            <GanttChart
              segments={result.executionSegments}
              processes={processes}
            />
            <div className="metrics-table-wrap">
              <table className="metrics-table" aria-label="Per-process scheduling results">
                <thead>
                  <tr>
                    <th scope="col">PROCESS</th>
                    <th scope="col">COMPLETION</th>
                    <th scope="col">TURNAROUND</th>
                    <th scope="col">WAITING</th>
                    <th scope="col">RESPONSE</th>
                  </tr>
                </thead>
                <tbody>
                  {result.processMetrics.map((metric, index) => (
                    <tr key={metric.processId}>
                      <td>
                        <span
                          className="metric-process-dot"
                          style={{
                            backgroundColor: processColorForIndex(index),
                          }}
                        />
                        {metric.processId}
                      </td>
                      <td>{metric.completionTime}</td>
                      <td>{metric.turnaroundTime}</td>
                      <td>{metric.waitingTime}</td>
                      <td>{metric.responseTime}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : loading ? (
          <div className="simulation-loading" role="status">
            <span className="spinner" />
            <span>Scheduling processes in the C++ WebAssembly engine…</span>
          </div>
        ) : (
          <EmptyState
            compact
            title="Your schedule is waiting"
            description="Run your process set to view engine-calculated scheduling results."
          />
        )}
      </section>
    </div>
  );
}

function ResultMetric({
  label,
  value,
  suffix = " units",
  decimals = 2,
}: {
  label: string;
  value: number;
  suffix?: string;
  decimals?: number;
}) {
  return (
    <article className="simulation-summary-card">
      <span>{label}</span>
      <strong>
        {value.toFixed(decimals)}
        <small>{suffix}</small>
      </strong>
    </article>
  );
}
