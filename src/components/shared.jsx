export const N = 5000;      // items in the list
export const COST = 0.2;    // simulated ms to render one item (~1 s total)
export const SLICE = 5;     // Fiber time slice in ms
export const SHOW = 60;     // rows actually put in the DOM

const F = ["Aarav","Priya","Rohan","Sneha","Vikram","Ananya","Kabir","Isha","Arjun","Meera"];
const L = ["Pooja","Ishaan","Kavya","Nikhil","Rao","Iyer","Shah","Nair","Gupta","Das"];
const C = ["Mumbai","Delhi","Bangalore","Pune","Chennai","Kolkata","Jaipur","Hyderabad"];
const STAGES = [["Header","HIGH"],["Typing input","HIGH"],["List (5,000 items)","LOW"],["Remaining UI","LOW"],["DOM update",""]];

// Simulated cost of rendering one component: busy-wait so the main thread is really occupied
export function work(i, q) {
  const t = performance.now();
  while (performance.now() - t < COST) {}
  return { id: i, name: F[i % 10] + " " + L[(i * 7 + q.length) % 10], city: C[(i * 3) % 8] };
}

export function Pipeline({ stage }) {
  return (
    <ul className="pipe">
      {STAGES.map(([name, pr], i) => (
        <li key={name} className={i < stage ? "done" : i === stage ? "run" : ""}>
          {name}
          {i === stage && stage < 4
            ? <span className="pr">{stage === 2 ? "rendering…" : ""}</span>
            : pr && <span className={"pr " + pr}>{pr}</span>}
        </li>
      ))}
    </ul>
  );
}

export function List({ items, done }) {
  return (
    <div className="list-block">
      <div className="lhead"><span>List</span><span>{done.toLocaleString()} / 5,000</span></div>
      <div className="bar"><i style={{ width: (done / N) * 100 + "%" }} /></div>
      <div className="list">
        {items.length ? items.slice(0, SHOW).map((p) => (
          <div className="row" key={p.id}>
            <span className="av">{p.name.split(" ").map((w) => w[0]).join("")}</span>
            <div>{p.name}<small>#{p.id + 1} · {p.city}</small></div>
          </div>
        )) : <div className="empty">Type to start rendering</div>}
      </div>
    </div>
  );
}
