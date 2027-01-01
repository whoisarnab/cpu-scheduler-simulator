import { ArrowRight, Clock3, GitCompareArrows, Gauge, Sparkles } from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import type { PageId } from "../components/Sidebar";
import { algorithms, type SchedulingResult } from "../types/scheduling";

interface DashboardPageProps {
  result: SchedulingResult | null;
  onNavigate: (page: PageId) => void;
}

export function DashboardPage({ result, onNavigate }: DashboardPageProps) {
  const selectedAlgorithm = result
    ? algorithms.find((algorithm) => algorithm.id === result.algorithm)?.name
    : undefined;
  const avgWait = result?.averageWaitingTime.toFixed(1) ?? "—";
  const avgTurnaround = result?.averageTurnaroundTime.toFixed(1) ?? "—";
  const avgResponse = result?.averageResponseTime.toFixed(1) ?? "—";

  return (
    <div className="page-stack">
      <section className="welcome-banner">
        <div className="welcome-copy">
          <span className="welcome-pill"><Sparkles size={13} /> YOUR SCHEDULING WORKSPACE</span>
          <h2>Make every CPU cycle<br /><em>count.</em></h2>
          <p>See how different scheduling strategies shape the way processes get things done.</p>
          <button className="button button-light" onClick={() => onNavigate("simulator")}>
            Open simulator <ArrowRight size={16} />
          </button>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="art-ring art-ring-one" />
          <div className="art-ring art-ring-two" />
          <div className="art-chip"><span>CPU</span><div className="chip-wave">⌁</div></div>
          <div className="art-node art-node-one">P1</div>
          <div className="art-node art-node-two">P2</div>
          <div className="art-node art-node-three">P3</div>
          <div className="art-dash art-dash-one" />
          <div className="art-dash art-dash-two" />
          <div className="art-dash art-dash-three" />
        </div>
        <div className="banner-decoration banner-decoration-one" />
        <div className="banner-decoration banner-decoration-two" />
      </section>

      <section className="stat-grid" aria-label="Latest simulation metrics">
        <article className="stat-card">
          <div className="stat-heading"><span>AVERAGE WAITING TIME</span><Clock3 size={16} /></div>
          <div className="stat-value">{avgWait}<small>{result ? " units" : ""}</small></div>
          <div className="stat-foot">{result ? selectedAlgorithm : "Run a simulation to see your metrics"}</div>
        </article>
        <article className="stat-card">
          <div className="stat-heading"><span>TURNAROUND TIME</span><Gauge size={16} /></div>
          <div className="stat-value">{avgTurnaround}<small>{result ? " units" : ""}</small></div>
          <div className="stat-foot">{result ? "Average time from arrival to completion" : "Your first result is one run away"}</div>
        </article>
        <article className="stat-card">
          <div className="stat-heading"><span>RESPONSE TIME</span><GitCompareArrows size={16} /></div>
          <div className="stat-value">{avgResponse}<small>{result ? " units" : ""}</small></div>
          <div className="stat-foot">{result ? `${result.processMetrics.length} processes scheduled` : "Measure how quickly work begins"}</div>
        </article>
      </section>

      <section className="content-grid">
        <article className="panel activity-panel">
          <div className="panel-heading">
            <div><h2>Latest simulation</h2><p>{result ? "Your most recent schedule at a glance." : "Your recent scheduling activity will show up here."}</p></div>
            {result && <span className="panel-badge"><span /> COMPLETE</span>}
          </div>
          {result ? (
            <div className="recent-result">
              <div className="recent-icon"><Clock3 size={19} /></div>
              <div><strong>{selectedAlgorithm}</strong><span>{result.executionSegments.length} execution segments · {result.processMetrics.length} processes</span></div>
              <button className="icon-button" aria-label="Open simulator" onClick={() => onNavigate("simulator")}><ArrowRight size={17} /></button>
            </div>
          ) : (
            <EmptyState
              compact
              title="Nothing on the board yet"
              description="Run your first simulation to see real scheduling metrics here."
              actionLabel="Start a simulation"
              onAction={() => onNavigate("simulator")}
            />
          )}
        </article>

        <article className="panel quick-panel">
          <div className="panel-heading">
            <div><h2>Pick up where you left off</h2><p>Choose a path to explore.</p></div>
          </div>
          <button className="quick-link" onClick={() => onNavigate("simulator")}>
            <span className="quick-icon quick-icon-blue"><Gauge size={18} /></span>
            <span><strong>Build a simulation</strong><small>Set up processes and see them run</small></span>
            <ArrowRight size={16} />
          </button>
          <button className="quick-link" onClick={() => onNavigate("comparison")}>
            <span className="quick-icon quick-icon-purple"><GitCompareArrows size={18} /></span>
            <span><strong>Compare strategies</strong><small>Find the best fit for your workload</small></span>
            <ArrowRight size={16} />
          </button>
          <button className="quick-link" onClick={() => onNavigate("learning")}>
            <span className="quick-icon quick-icon-mint"><Sparkles size={18} /></span>
            <span><strong>Explore the basics</strong><small>Get to know scheduling concepts</small></span>
            <ArrowRight size={16} />
          </button>
        </article>
      </section>

      <div className="dashboard-note">
        <span className="note-icon">i</span>
        <span>All schedules are computed by the C++ engine running in WebAssembly. Your workload stays in your browser.</span>
      </div>
    </div>
  );
}
