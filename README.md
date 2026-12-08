# Old React vs React Fiber

A side-by-side demo of synchronous rendering (old stack reconciler) and Fiber's
incremental, interruptible, priority-based rendering.

## Run locally
Requires Node.js 18+.

    npm install
    npm run dev

Then open the URL Vite prints (usually http://localhost:5173).

## How it works
- `OldReact.jsx`: renders all 5,000 items in one loop per keystroke, so input and animation freeze.
- `FiberReact.jsx`: updates the input immediately, then renders the list in 5 ms slices,
  yielding with `MessageChannel` (like React's scheduler) and cancelling stale work on new input.
- `shared.jsx`: tune `COST`, `SLICE` and `N` to make the difference bigger or smaller.

Note: the Fiber side is a hand-written simulation so pauses and interrupts are visible.
In real React 18 apps you get this via `startTransition` / `useDeferredValue`.
