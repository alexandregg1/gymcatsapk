// Gráficos SVG leves, sem dependências
const W = 320;

const niceMax = (v) => {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
};

/** series: [{ name, color, points: [{label, value}] }] — todas com os mesmos rótulos */
export function LineChart({ series, height = 170, unit = '', minZero = false }) {
  const pts = series.flatMap((s) => s.points.map((p) => p.value)).filter((v) => v != null);
  if (!pts.length) return <div className="empty small">Sem dados ainda</div>;
  const padL = 34, padR = 10, padT = 12, padB = 24;
  const H = height;
  let lo = minZero ? 0 : Math.min(...pts);
  let hi = Math.max(...pts);
  if (lo === hi) {
    const pad = Math.max(4, Math.ceil(hi * 0.1));
    lo = Math.max(0, lo - pad);
    hi = hi + pad;
  } else {
    const span = hi - lo;
    lo = minZero ? 0 : Math.max(0, lo - span * 0.15);
    hi = hi + span * 0.15;
  }
  const labels = series[0].points.map((p) => p.label);
  const n = labels.length;
  const x = (i) => padL + (n === 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (n - 1));
  const y = (v) => padT + (H - padT - padB) * (1 - (v - lo) / (hi - lo));
  const ticks = 4;
  const labelEvery = Math.ceil(n / 6);

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img">
      <g className="grid">
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const v = lo + ((hi - lo) * i) / ticks;
          return (
            <g key={i}>
              <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} strokeDasharray="3 4" />
              <text x={padL - 6} y={y(v) + 3} textAnchor="end">{Math.round(v)}{unit}</text>
            </g>
          );
        })}
      </g>
      {labels.map((l, i) => (i % labelEvery === 0 || i === n - 1) && (
        <text key={i} x={x(i)} y={H - 6} textAnchor="middle">{l}</text>
      ))}
      {series.map((s, si) => {
        const valid = s.points.map((p, i) => [i, p.value]).filter(([, v]) => v != null);
        const d = valid.map(([i, v], k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
        const area = valid.length > 1
          ? `${d} L${x(valid[valid.length - 1][0])},${H - padB} L${x(valid[0][0])},${H - padB} Z`
          : null;
        return (
          <g key={si}>
            {area && si === 0 && <path d={area} fill={s.color} opacity=".1" />}
            <path d={d} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {valid.map(([i, v]) => (
              <circle key={i} cx={x(i)} cy={y(v)} r="3.5" fill="var(--surface)" stroke={s.color} strokeWidth="2" />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/** data: [{label, value, highlight}] */
export function BarChart({ data, height = 150, color = 'var(--primary)' }) {
  const padT = 18, padB = 22, padX = 6;
  const H = height;
  const max = niceMax(Math.max(1, ...data.map((d) => d.value)));
  const bw = (W - padX * 2) / data.length;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img">
      {data.map((d, i) => {
        const h = ((H - padT - padB) * d.value) / max;
        const bx = padX + i * bw + bw * 0.22;
        const w = bw * 0.56;
        return (
          <g key={i}>
            <rect x={bx} y={padT} width={w} height={H - padT - padB} rx="8" fill="var(--surface-2)" />
            <rect x={bx} y={H - padB - h} width={w} height={h} rx="8" fill={color} opacity={d.highlight === false ? 0.45 : 1} />
            {d.value > 0 && <text x={bx + w / 2} y={H - padB - h - 5} textAnchor="middle" style={{ fontWeight: 700 }}>{d.value}</text>}
            <text x={bx + w / 2} y={H - 6} textAnchor="middle">{d.label}</text>
          </g>
        );
      })}
    </svg>
  );
}
