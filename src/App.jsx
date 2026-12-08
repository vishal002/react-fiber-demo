import OldReact from "./components/OldReact.jsx";
import FiberReact from "./components/FiberReact.jsx";
import Heartbeat from "./components/Heartbeat.jsx";

export default function App() {
  return (
    <div className="app">
      <header className="page-head">
        <h1>Old React vs React Fiber</h1>
        <p className="lead">
          Type in both boxes. Old React blocks on 5,000 items; Fiber slices work and keeps input responsive.
        </p>
      </header>
      <div className="grid">
        <OldReact />
        <FiberReact />
      </div>
      <Heartbeat />
    </div>
  );
}
