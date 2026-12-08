import { useEffect, useRef } from "react";

// JS-driven animation: it stutters whenever the main thread is blocked
export default function Heartbeat() {
  const dot = useRef();
  useEffect(() => {
    let id;
    const frame = (t) => {
      if (dot.current) dot.current.style.left = 50 + 48 * Math.sin(t / 300) + "%";
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, []);
  return <div className="pulse">Main thread<div><i ref={dot} /></div>stutters when blocked</div>;
}
