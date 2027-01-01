import { ArrowUpRight, BookOpen, CheckCircle2, Clock3, RotateCcw, Shield, Zap } from "lucide-react";
import type { PageId } from "../components/Sidebar";
import { algorithms } from "../types/scheduling";

const icons = [Clock3, Zap, RotateCcw, Shield, Shield, RotateCcw];

export function LearningPage({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  return (
    <div className="page-stack">
      <div className="page-intro"><div><h2>A little theory goes a long way</h2><p>Get comfortable with the ideas behind the algorithms before you put them to work.</p></div></div>
      <section className="learning-hero">
        <div className="learning-hero-copy">
          <span className="welcome-pill"><BookOpen size={13} /> SCHEDULING 101</span>
          <h2>Who gets the CPU<br />next?</h2>
          <p>An operating system's scheduler chooses which process runs next. The right strategy depends on what you care about: fairness, speed, or keeping everyone moving.</p>
        </div>
        <div className="learning-hero-art"><div className="learning-orbit"><div className="learning-cpu">CPU</div><span>P1</span><span>P2</span><span>P3</span></div></div>
      </section>
      <section className="learning-section">
        <div className="section-heading"><div><span className="eyebrow">THE TOOLKIT</span><h2>Six ways to share the processor</h2></div><span className="section-note">A quick field guide</span></div>
        <div className="algorithm-cards">{algorithms.map((algorithm, index) => {
          const Icon = icons[index];
          return <article className="algorithm-card" key={algorithm.id}>
            <div className={`algorithm-icon algorithm-icon-${index % 4}`}><Icon size={18} /></div>
            <div className="algorithm-card-heading"><h3>{algorithm.name}</h3><span>{algorithm.category}</span></div>
            <p>{algorithm.description}</p>
            <div className="algorithm-principle"><CheckCircle2 size={14} /><span>{algorithm.id === "priority" || algorithm.id === "priority-preemptive" ? "Smaller priority value runs first" : algorithm.id === "round-robin" ? "A time quantum keeps turns fair" : algorithm.id === "srtf" ? "Shortest remaining time gets the CPU" : algorithm.id === "sjf" ? "Shortest available burst runs first" : "Arrival order decides who runs next"}</span></div>
          </article>;
        })}</div>
      </section>
      <section className="concept-strip">
        <div><span className="concept-number">01</span><div><h3>Arrival time</h3><p>When a process joins the ready queue.</p></div></div>
        <div><span className="concept-number">02</span><div><h3>Burst time</h3><p>How long a process needs the CPU.</p></div></div>
        <div><span className="concept-number">03</span><div><h3>Preemption</h3><p>Pausing one process to run another.</p></div></div>
      </section>
      <div className="learning-footer"><span>Ready to see these ideas in action?</span><button className="text-action" onClick={() => onNavigate("simulator")}>Try a simulation <ArrowUpRight size={15} /></button></div>
    </div>
  );
}
