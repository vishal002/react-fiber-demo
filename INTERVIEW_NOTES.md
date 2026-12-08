# Explaining react-fiber-demo in an interview

## The 30-second pitch

"Before React 16, React rendered with the stack reconciler. It walked the component tree recursively on the JavaScript call stack, and once an update started it couldn't stop until the whole tree was done. A heavy update blocked the main thread, so typing lagged, frames dropped and animations froze. React Fiber rewrote the reconciler so rendering is split into small units of work that React can pause, resume, prioritize and throw away. I built a demo that shows both models side by side with live metrics. Typing into the Old React panel freezes the page for about a second per keystroke while 5,000 list items render. In the Fiber panel, the keystroke is committed immediately, the list renders in 5 ms slices between frames, and a new keystroke cancels the stale render and starts again."

Then offer to go deeper. Interviewers usually pick one thread to dig into: fibers as a data structure, scheduling, priorities, or how this maps to `startTransition`.

## The problem, explained from first principles

The browser has one main thread for JavaScript, layout, input handling and painting. To show 60 frames per second, each frame has about **16.7 ms** of budget. If JavaScript runs longer than that, the browser can't paint or respond to input, and the user feels it as jank.

The old reconciler rendered recursively: call a component, then recurse into each child, then into theirs. That recursion lives on the native call stack, and **a call stack can't be paused halfway and resumed later**. So an update was all or nothing. For a big tree, "all" could take hundreds of milliseconds, and during that time:

- **Input is blocked:** the character you typed isn't shown until rendering finishes.
- **Frames are dropped:** nothing is painted, so a 1,000 ms render loses about 60 frames.
- **Animations freeze:** any JavaScript-driven animation stops, because `requestAnimationFrame` callbacks can't run either.
- **Urgent and non-urgent work are treated the same:** a keystroke waits behind a 5,000-item list that the user isn't even looking at yet.

A point worth raising yourself: **the problem isn't that rendering is slow, it's that it can't be interrupted.** Fiber doesn't make the total work smaller. It makes the work *schedulable*.

## How the project is structured

- **`src/components/shared.jsx`** holds the constants (`N = 5000` items, `COST = 0.2` ms per item, `SLICE = 5` ms, `SHOW = 60` rows), the `work()` function that simulates the cost of rendering one component, and the `Pipeline` and `List` components both panels use.
- **`src/components/OldReact.jsx`** is the "before" implementation: one uninterruptible pass.
- **`src/components/FiberReact.jsx`** is the "after" implementation: sliced, prioritized and interruptible.
- **`src/components/Heartbeat.jsx`** is a JavaScript-driven animation that shows whether the main thread is free.
- **`src/App.jsx`** lays the two panels out side by side.

Using the same `work()`, `Pipeline` and `List` in both panels is deliberate. Both sides do exactly the same amount of work per keystroke. The only difference is **how the work is scheduled**, so the comparison is fair.

## The "before" flow

For each keystroke, `OldReact.jsx` renders all 5,000 items in one loop before updating anything:

```js
function onChange(e) {
  const v = e.target.value;
  const t0 = performance.now();
  const out = [];
  for (let i = 0; i < N; i++) out.push(work(i, v)); // nothing else can run
  const ms = Math.round(performance.now() - t0);
  setQ(v);
  setItems(out);
  setStats({ ms, frames: Math.floor(ms / 16.7) });
}
```

Each `work()` call busy-waits 0.2 ms, so one keystroke costs about 1,000 ms. `setQ(v)` only runs after the loop, so the input itself doesn't update until the list is done. That is exactly what users experienced with the stack reconciler: the urgent update (the keystroke) was stuck behind the expensive one (the list).

On screen you see the input freeze, the Heartbeat dot stop, and the pipeline jump straight from nothing to done, because the browser never got a chance to paint the stages in between.

## The "after" flow: four Fiber ideas

### 1. Break rendering into units of work

In real React, a **fiber** is a plain object for one component, with `child`, `sibling` and `return` pointers. Those pointers turn the tree into a structure React can walk **with a loop instead of recursion**, keeping its position in a variable (`workInProgress`). Because the position lives in a variable and not on the call stack, React can stop after any fiber and pick up from the same place later. In effect, React implemented its own pausable call stack.

In the demo, one call to `work(i, v)` plays the role of `performUnitOfWork(fiber)`, and the job object `{ i, out }` is the saved position.

### 2. Time slicing: work for 5 ms, then yield

React's work loop in concurrent mode is roughly:

```js
while (workInProgress !== null && !shouldYield()) {
  performUnitOfWork(workInProgress);
}
```

`shouldYield()` becomes true after about 5 ms. React then stops and schedules the rest with a `MessageChannel` message, which lets the browser paint and process input before React continues. The demo does the same thing:

```js
const ch = new MessageChannel();
ch.port1.onmessage = () => {
  if (j.cancelled) return;
  const end = performance.now() + SLICE;                 // 5 ms slice
  while (j.i < N && performance.now() < end) j.out.push(work(j.i++, v));
  setDone(j.i);
  if (j.i < N) ch.port2.postMessage(0);                  // yield, then resume
  else setStage(5);                                      // finished: "commit"
};
ch.port2.postMessage(0);
```

**Why `MessageChannel` instead of `setTimeout`:** browsers clamp nested `setTimeout` calls to at least 4 ms, which would waste most of each slice. `requestAnimationFrame` only fires once per frame, which is too rarely. `requestIdleCallback` fires unpredictably and wasn't supported in Safari for a long time. A `MessageChannel` message runs as soon as the browser has handled pending input and painting, which is what React's scheduler uses.

### 3. Prioritize urgent updates

Not every update is equally urgent. React assigns each update a **lane** (a priority bit, introduced in React 17). Input events get a high-priority lane; transitions get a lower one. React handles urgent lanes first and returns to lower ones later.

In the demo, `setQ(v)` runs at the start of the handler, before any list work, so the keystroke is committed and painted right away. The list is scheduled as background work. The pipeline labels Header and Typing input as HIGH and the List and Remaining UI as LOW to make this visible.

### 4. Interrupt and restart stale work

React keeps two trees: **current** (on screen) and **workInProgress** (being built). Fibers link to their counterpart through `alternate`. If newer input arrives before workInProgress is finished, React can **discard it and start again** from the latest state. The user never sees a half-built UI, because nothing reaches the DOM until the commit.

In the demo:

```js
if (job.current) {
  job.current.cancelled = true;          // drop the unfinished render
  setS((x) => ({ ...x, ints: x.ints + 1 }));
}
```

The next scheduled slice of the old job sees `cancelled` and returns. Old React has no equivalent: it finishes rendering for text the user has already changed.

## Render phase vs commit phase

This is the most common follow-up, so know it cold:

1. **Render phase:** call components, diff against the current tree, mark what changed. **Interruptible.** It can run more than once for the same update, so it must be pure.
2. **Commit phase:** apply DOM changes, run layout effects, then schedule `useEffect`. **Synchronous and never interrupted**, so the DOM is never left half updated.

In the demo, the List stage is the render phase and the final DOM update stage stands in for the commit. In the Fiber panel, DOM update only lights up once all 5,000 items are done.

## How the measurement works

Measuring performance must not change performance, so the metrics are kept cheap.

- **Render time / Input blocked (Old React)** is `performance.now()` before and after the loop. Since the loop runs inside the event handler, the time it takes is exactly the time the input is blocked.
- **Frames dropped** is that duration divided by 16.7 ms, the number of 60 fps frames that couldn't be painted.
- **Input response (Fiber)** is the time from the keystroke's `event.timeStamp` to the next `requestAnimationFrame` callback, which is roughly when the new character is painted. It stays at a few milliseconds because at most one 5 ms slice can be in the way.
- **Pauses made** counts every time the render yielded back to the browser.
- **Interrupts** counts unfinished renders that were cancelled by a newer keystroke.
- **The Heartbeat** moves a dot with `requestAnimationFrame`. It's a visual FPS meter: when the main thread is blocked, it stops.
- **`COST = 0.2` ms of busy-wait per item** simulates a heavy component, so the problem is visible even on a fast laptop.

## Trade-offs and limitations (be upfront about these)

- **The Fiber side is a hand-written simulation, not React's internals.** It reproduces the scheduling ideas (slices, yielding, priority, cancellation) so they're visible as numbers. In a real app React does this for you.
- **Old React runs its work in the event handler**, not inside React's render phase. That keeps the demo simple; the effect on the main thread is the same as a long synchronous render.
- **Both panels run on React 18.** That is actually a good talking point: in React 18, a normal `setState` from an event is still rendered synchronously. Fiber only makes rendering interruptible when you mark the update as non-urgent (see below).
- **The busy-wait is synthetic.** The numbers show the *shape* of the difference, not production figures.
- **Only 60 rows are put in the DOM.** The cost of all 5,000 is simulated by `work()`. A real 5,000-row list would also need virtualization.
- **Each slice calls `setDone`**, which triggers a small React render. React's own scheduler doesn't have that overhead.
- **Total time can be slightly longer with Fiber**, because of yielding. The win is responsiveness, not throughput.

## Questions you're likely to get

**"What is React Fiber?"** The reconciliation engine introduced in React 16 (2017). Each component is represented as a fiber object, so rendering can be split into units of work that are paused, resumed, prioritized or discarded.

**"Why couldn't the old reconciler pause?"** It relied on recursion, which lives on the native JavaScript call stack. You can't suspend a call stack and resume it later. Fiber keeps its own linked structure of fibers and walks it with a loop, so its position is just a pointer it can save.

**"Does Fiber make React faster?"** Not in total work, and sometimes slightly slower overall. It makes the app *feel* faster by keeping the main thread free for input and painting, and by skipping work that's already stale.

**"Does Fiber use threads or Web Workers?"** No. Everything still runs on the main thread. It's cooperative scheduling: React voluntarily yields every few milliseconds.

**"Which phase can be interrupted?"** Only the render phase. The commit phase is synchronous so users never see a partially updated DOM.

**"Why must components be pure?"** In concurrent rendering, React may start, pause, throw away and restart a render, so a component can be called several times for one update. Side effects belong in event handlers or effects. This is also why `componentWillMount`, `componentWillReceiveProps` and `componentWillUpdate` were renamed with an `UNSAFE_` prefix, and why `StrictMode` double-invokes renders in development.

**"If Fiber shipped in React 16, why did concurrent features only arrive in React 18?"** React 16 shipped the new architecture but kept rendering synchronous for compatibility. React 18 made concurrent rendering available through `createRoot` and opt-in APIs, so existing apps didn't break.

**"How would you get the Fiber panel's behavior in a real app?"** Keep the input update urgent and mark the list update as a transition, or derive a lagging value:

```jsx
const [text, setText] = useState("");
const deferredText = useDeferredValue(text);   // list renders with the older value
return (
  <>
    <input value={text} onChange={(e) => setText(e.target.value)} />
    <BigList query={deferredText} />            {/* wrap BigList in React.memo */}
  </>
);
```

or:

```jsx
const [isPending, startTransition] = useTransition();
onChange={(e) => {
  setText(e.target.value);                         // urgent
  startTransition(() => setQuery(e.target.value)); // interruptible
}}
```

`React.memo` matters with `useDeferredValue`: without it, `BigList` re-renders on every urgent update anyway.

**"`useDeferredValue` vs debouncing?"** A debounce waits a fixed time even on fast devices, and once rendering starts it still blocks. `useDeferredValue` starts immediately, adapts to the device, and the render can be interrupted by the next keystroke.

**"What is double buffering in React?"** Keeping a current tree and a workInProgress tree. On commit, workInProgress becomes current. Reusing fibers through `alternate` avoids allocating a new tree on every update.

**"How did you verify it works?"** With the live metrics. In the Old React panel, input blocked is about 1,000 ms per keystroke, about 60 frames are dropped and the Heartbeat stops. In the Fiber panel, input response stays at a few milliseconds, the pauses counter climbs while the list progresses, and typing mid-render increases interrupts. A Chrome Performance recording backs this up: one long task per keystroke on the left, many short 5 ms tasks on the right.

## How to close

"The general lesson is that responsiveness depends less on how fast you render and more on whether rendering can be interrupted. Fiber turned React's rendering into small, prioritized units of work, so urgent updates like typing always go first and heavy, less urgent updates fill the gaps. In practice that means keeping input updates urgent and moving expensive updates into `startTransition` or `useDeferredValue`."
