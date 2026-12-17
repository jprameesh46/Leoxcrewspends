import { useState, useRef } from 'react';
import { ArrowRight, Check } from 'lucide-react';

export function SlideToConfirm({ label = 'Slide to settle', onConfirm, disabled = false }) {
  const trackRef = useRef(null);
  const [progress, setProgress] = useState(0); // 0..1
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState(false);

  const updateFromClientX = (clientX) => {
    const track = trackRef.current;
    if (!track) return 0;
    const rect = track.getBoundingClientRect();
    const thumbSize = 42;
    const maxTravel = Math.max(rect.width - thumbSize - 8, 1);
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left - thumbSize / 2 - 4) / maxTravel));
    setProgress(ratio);
    return ratio;
  };

  const handlePointerDown = (e) => {
    if (disabled || done) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e) => {
    if (!dragging) return;
    setDragging(false);
    const finalRatio = updateFromClientX(e.clientX);
    if (finalRatio >= 0.82) {
      setProgress(1);
      setDone(true);
      Promise.resolve(onConfirm?.()).finally(() => {
        setTimeout(() => {
          setDone(false);
          setProgress(0);
        }, 700);
      });
    } else {
      setProgress(0);
    }
  };

  return (
    <div
      ref={trackRef}
      className={`slide-pill-track ${disabled ? 'disabled' : ''} ${done ? 'done' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        setDragging(false);
        setProgress(0);
      }}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onConfirm?.();
        }
      }}
    >
      <div className="slide-pill-fill" style={{ width: `${Math.max(12, progress * 100)}%` }} />
      <span
        className="slide-pill-thumb"
        style={{
          left: `calc(4px + (100% - 50px) * ${progress})`,
          transition: dragging ? 'none' : 'left 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {done ? <Check size={17} /> : <ArrowRight size={17} />}
      </span>
      <span className="slide-pill-label" style={{ opacity: Math.max(0.2, 1 - progress * 1.1) }}>
        {done ? 'Settled!' : label}
      </span>
    </div>
  );
}
