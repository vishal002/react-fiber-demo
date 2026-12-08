import OldReact from "./components/OldReact.jsx";
import FiberReact from "./components/FiberReact.jsx";
import Heartbeat from "./components/Heartbeat.jsx";

export default function App() {
  return (
    <>
      <h1>Old React vs React Fiber</h1>
      <p className="lead">
        Type quickly in both boxes. Old React renders all 5,000 items in one go and freezes the page;
        Fiber splits the work into 5 ms slices, lets your keystrokes in first, and restarts when you interrupt it.
      </p>
      <div className="grid">
        <OldReact />
        <FiberReact />
      </div>
      <Heartbeat />
    </>
  );
}
