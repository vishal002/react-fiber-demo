# Old React vs React Fiber

A side-by-side demo of synchronous rendering (old stack reconciler) and Fiber's
incremental, interruptible, priority-based rendering.

**Live demo:** [vishal002.github.io/react-fiber-demo](https://vishal002.github.io/react-fiber-demo/)

![Old React blocks input and animation; Fiber keeps typing responsive while rendering](demo3.gif)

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

## Deploy to GitHub Pages

Same pattern as [llm-streaming-performance](https://vishal002.github.io/llm-streaming-performance/):

1. Push this repo to `https://github.com/vishal002/react-fiber-demo` (already set as `origin`).
2. On GitHub: **Settings → Pages** → **Build and deployment** → Source: **Deploy from a branch** → Branch: **`gh-pages`** / **`/ (root)`** → Save.
3. From your machine (logged into GitHub so `git push` works):

   ```bash
   npm run deploy
   ```

   This runs `vite build` and pushes the contents of `dist` to the `gh-pages` branch. `vite.config.js` uses `base: './'` so JS/CSS load correctly under `https://vishal002.github.io/react-fiber-demo/`.

After a minute or two, the site should be live at the URL above. Re-run `npm run deploy` whenever you want to publish updates.
