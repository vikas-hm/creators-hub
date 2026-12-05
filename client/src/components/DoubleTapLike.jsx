import { useEffect, useRef, useState } from 'react';

// The dots use the four colors of the Creators Hub logo
const DOTS = [
  { a: -90, c: '#ff708e', d: 74, s: 11 },
  { a: -35, c: '#ffc146', d: 84, s: 9 },
  { a: 20, c: '#6e8cfe', d: 76, s: 11 },
  { a: 75, c: '#2dd4c0', d: 82, s: 9 },
  { a: 130, c: '#ff708e', d: 70, s: 8 },
  { a: 185, c: '#ffc146', d: 80, s: 10 },
  { a: 235, c: '#6e8cfe', d: 72, s: 8 },
  { a: 285, c: '#2dd4c0', d: 82, s: 10 },
];

const TAP_MAX_MS = 260; // a longer press is a hold, not a tap
const GAP_MS = 300; // two taps this close together make a double tap

// Wrap a photo or video.
// A double tap (or double click) calls onLike and plays the burst.
// A single tap calls onTap, after a short wait to be sure it is not a double tap.
export default function DoubleTapLike({ onLike, onTap, className = '', children }) {
  const rootRef = useRef(null);
  const down = useRef(null);
  const last = useRef(null);
  const singleId = useRef(null);
  const timers = useRef([]);
  const [bursts, setBursts] = useState([]);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  const burstAt = (x, y) => {
    const id = Date.now() + Math.random();
    setBursts((list) => [...list.slice(-2), { id, x, y }]);
    timers.current.push(
      setTimeout(() => setBursts((list) => list.filter((b) => b.id !== id)), 1000)
    );
  };

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Buttons and links inside keep their own job
    if (e.target.closest('button, a, input, textarea, select')) {
      down.current = null;
      return;
    }
    down.current = { x: e.clientX, y: e.clientY, t: Date.now() };
  };

  const onPointerUp = (e) => {
    const d = down.current;
    down.current = null;
    if (!d) return;

    const now = Date.now();
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);

    // Scrolling or holding is not a tap
    if (moved > 12 || now - d.t > TAP_MAX_MS) {
      last.current = null;
      clearTimeout(singleId.current);
      return;
    }

    const prev = last.current;
    const close =
      prev && now - prev.t < GAP_MS && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 40;

    clearTimeout(singleId.current);

    if (close) {
      last.current = null;
      const rect = rootRef.current.getBoundingClientRect();
      burstAt(e.clientX - rect.left, e.clientY - rect.top);
      if (navigator.vibrate) navigator.vibrate(12);
      onLike();
      return;
    }

    last.current = { x: e.clientX, y: e.clientY, t: now };

    if (onTap) {
      const id = setTimeout(() => {
        last.current = null;
        onTap();
      }, GAP_MS);
      singleId.current = id;
      timers.current.push(id);
    }
  };

  const cancel = () => {
    down.current = null;
  };

  return (
    <div
      ref={rootRef}
      className={'double-tap ' + className}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={cancel}
    >
      {children}

      {bursts.map((b) => (
        <span key={b.id} className="like-burst" style={{ left: b.x, top: b.y }} aria-hidden="true">
          <span className="burst-ring" />
          <span className="burst-orbit">
            {DOTS.map((dot, i) => (
              <span
                key={i}
                className="burst-dot"
                style={{ '--a': dot.a + 'deg', '--c': dot.c, '--d': dot.d + 'px', '--s': dot.s + 'px' }}
              />
            ))}
          </span>
          <span className="burst-heart">
            <svg viewBox="0 0 24 24">
              <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
            </svg>
          </span>
        </span>
      ))}
    </div>
  );
}