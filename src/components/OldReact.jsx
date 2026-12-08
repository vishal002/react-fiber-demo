import { useState } from "react";
import { N, work, Pipeline, List } from "./shared.jsx";

// Stack reconciler style: one uninterruptible pass per update
export default function OldReact() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [stage, setStage] = useState(-1);

  function onChange(e) {
    const v = e.target.value;
    const t0 = performance.now();
    const out = [];
    for (let i = 0; i < N; i++) out.push(work(i, v)); // nothing else can run until this finishes
    const ms = Math.round(performance.now() - t0);
    setQ(v);
    setItems(out);
    setStage(5);
    setStats({ ms, frames: Math.floor(ms / 16.7) });
  }

  return (
    <section className="panel old">
      <div className="top"><h2 className="c">Old React</h2><span className="badge">Synchronous, no pause</span></div>
      <label htmlFor="o">Typing</label>
      <input id="o" value={q} onChange={onChange} placeholder="Type fast here…" />
      <div className="status c">
        {stats ? `Render done: input blocked for ${stats.ms} ms` : "Each keystroke renders all 5,000 items at once"}
      </div>
      <div className="stats">
        <div className="stat"><span>Render time</span><b className="c">{stats ? stats.ms + " ms" : "–"}</b></div>
        <div className="stat"><span>Input blocked</span><b className="c">{stats ? stats.ms + " ms" : "–"}</b></div>
        <div className="stat"><span>Frames dropped</span><b className="c">{stats ? stats.frames : "–"}</b></div>
      </div>
      <Pipeline stage={stage} />
      <List items={items} done={items.length} />
    </section>
  );
}
