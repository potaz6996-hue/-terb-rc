import React, { useRef, useState } from 'react';
import type { JoystickInput } from './WorldCanvas';

interface TouchJoystickProps {
  joystickRef: React.MutableRefObject<JoystickInput>;
}

export const TouchJoystick: React.FC<TouchJoystickProps> = ({ joystickRef }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const activePointerId = useRef<number | null>(null);
  const maxRadius = 36;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    joystickRef.current = { dx: dx / maxRadius, dy: dy / maxRadius };
  };

  const reset = () => {
    activePointerId.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    joystickRef.current = { dx: 0, dy: 0 };
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={(e) => {
        e.stopPropagation();
        activePointerId.current = e.pointerId;
        setActive(true);
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerId.current === e.pointerId) {
          e.stopPropagation();
          updateFromClient(e.clientX, e.clientY);
        }
      }}
      onPointerUp={(e) => {
        if (activePointerId.current === e.pointerId) {
          e.stopPropagation();
          reset();
        }
      }}
      onPointerCancel={reset}
      aria-label="Mozgás irányító kar"
      className={`relative flex h-24 w-24 sm:h-28 sm:w-28 touch-none select-none items-center justify-center rounded-full border transition-colors ${
        active
          ? 'border-sky-400/70 bg-slate-950/80'
          : 'border-white/25 bg-slate-950/65'
      } shadow-xl`}
    >
      {/* Subtle directional guides */}
      <span className="pointer-events-none absolute top-2 text-[9px] font-bold text-slate-400/70">
        ▲
      </span>
      <span className="pointer-events-none absolute bottom-2 text-[9px] font-bold text-slate-400/70">
        ▼
      </span>
      <span className="pointer-events-none absolute left-2 text-[9px] font-bold text-slate-400/70">
        ◀
      </span>
      <span className="pointer-events-none absolute right-2 text-[9px] font-bold text-slate-400/70">
        ▶
      </span>

      <div
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`h-11 w-11 sm:h-12 sm:w-12 rounded-full border shadow-md transition-colors ${
          active
            ? 'bg-sky-400 border-white/80'
            : 'bg-sky-400/80 border-white/45'
        }`}
      />
    </div>
  );
};
