import { useRef, useState } from "react";
import { N, SLICE, SHOW, work, Pipeline, List } from "./shared.jsx";

// Fiber style: high-priority input first, low-priority list in time slices, interruptible
export default function FiberReact() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [done, setDone] = useState(0);
  const [stage, setStage] = useState(-1);
  const [s, setS] = useState({ resp: null, pauses: 0, ints: 0 });
  const job = useRef(null);

  function onChange(e) {
    const v = e.target.value;
    const t = e.timeStamp;
    setQ(v); // commit the keystroke immediately
    requestAnimationFrame(() => setS((x) => ({ ...x, resp: Math.max(1, Math.round(performance.now() - t)) })));

    // A new update interrupts the unfinished render
    if (job.current) {
      job.current.cancelled = true;
      setS((x) => ({ ...x, ints: x.ints + 1 }));
    }
    const j = { cancelled: false, i: 0, out: [] };
    job.current = j;
    setStage(2);
    setDone(0);

    // MessageChannel is how React's scheduler yields back to the browser
    const ch = new MessageChannel();
    ch.port1.onmessage = () => {
      if (j.cancelled) return;
      const end = performance.now() + SLICE;
      while (j.i < N && performance.now() < end) j.out.push(work(j.i++, v)); // work one slice
      setDone(j.i);
      if (j.i <= SHOW || j.i === N) setItems(j.out.slice(0, SHOW));
      if (j.i < N) {
        setS((x) => ({ ...x, pauses: x.pauses + 1 }));
        ch.port2.postMessage(0); // pause, then resume in the next task
      } else {
        setStage(5);
        job.current = null;
      }
    };
    ch.port2.postMessage(0);
  }

  const running = stage === 2;
  return (
    <section className="panel fib">
      <div className="top"><h2 className="c">React Fiber</h2><span className="badge">Concurrent, with pause</span></div>
      <label htmlFor="f">Typing</label>
      <input id="f" value={q} onChange={onChange} placeholder="Type fast here…" />
      <div className="status c">
        {running ? "Fiber rendering in slices: keep typing"
          : stage === 5 ? "Render done: input never blocked"
          : "Each keystroke schedules a low-priority list render"}
      </div>
      <div className="stats">
        <div className="stat"><span>Input response</span><b className="c">{s.resp ? s.resp + " ms" : "–"}</b></div>
        <div className="stat"><span>Pauses made</span><b className="c">{s.pauses}</b></div>
        <div className="stat"><span>Interrupts</span><b className="c">{s.ints}</b></div>
      </div>
      <Pipeline stage={stage} />
      <List items={items} done={done} />
    </section>
  );
}
