import { formatINR } from '../utils/calc';

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function wedgePath(cx, cy, rInner, rOuter, startAngle, endAngle) {
  const p1 = polarToCartesian(cx, cy, rOuter, startAngle);
  const p2 = polarToCartesian(cx, cy, rOuter, endAngle);
  const p3 = polarToCartesian(cx, cy, rInner, endAngle);
  const p4 = polarToCartesian(cx, cy, rInner, startAngle);
  const large = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    `L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${p4.x.toFixed(1)} ${p4.y.toFixed(1)}`,
    'Z',
  ].join(' ');
}

export function SpendingWheel({ breakdown = [], total = 0, score = 100 }) {
  const cx = 110;
  const cy = 110;
  const rInner = 38;
  const rMax = 96;

  const slices = breakdown.slice(0, 6);
  const maxAmt = Math.max(...slices.map((s) => s.total), 1);
  const count = Math.max(slices.length, 5);
  const step = 360 / count;

  return (
    <div className="wheel-box" aria-label="Category Spending Wheel">
      <svg viewBox="0 0 220 220" className="wheel-svg" role="img">
        <defs>
          <radialGradient id="wheelGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx={cx} cy={cy} r="102" fill="url(#wheelGlow)" />
        <circle cx={cx} cy={cy} r={rMax} fill="rgba(255,255,255,0.03)" stroke="var(--border)" strokeWidth="1" />
        <circle cx={cx} cy={cy} r="67" fill="none" stroke="var(--border)" strokeDasharray="3 4" strokeWidth="1" />

        {slices.length > 0 ? (
          slices.map((s, idx) => {
            const start = idx * step + 2;
            const end = (idx + 1) * step - 2;
            const radius = rInner + 18 + (s.total / maxAmt) * (rMax - rInner - 20);
            return (
              <path
                key={s.id}
                d={wedgePath(cx, cy, rInner + 2, radius, start, end)}
                fill={s.color}
                fillOpacity="0.78"
                stroke="rgba(255,255,255,0.35)"
                strokeWidth="1"
              >
                <title>{`${s.label}: ${formatINR(s.total)} (${s.pct}%)`}</title>
              </path>
            );
          })
        ) : (
          Array.from({ length: 5 }).map((_, idx) => (
            <path
              key={idx}
              d={wedgePath(cx, cy, rInner + 2, rInner + 32, idx * 72 + 3, (idx + 1) * 72 - 3)}
              fill="rgba(255,255,255,0.06)"
              stroke="var(--border)"
              strokeWidth="1"
            />
          ))
        )}

        <circle cx={cx} cy={cy} r={rInner} fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.2" />
        <text x={cx} y={cy - 4} textAnchor="middle" fill="var(--text-primary)" fontSize="18" fontWeight="800" className="mono">
          {score}%
        </text>
        <text x={cx} y={cy + 12} textAnchor="middle" fill="var(--text-muted)" fontSize="8.5" fontWeight="700">
          ON BUDGET
        </text>
      </svg>

      <div className="wheel-caption">
        <span className="card-subtitle">Period Spend</span>
        <strong className="mono">{formatINR(total)}</strong>
      </div>
    </div>
  );
}
