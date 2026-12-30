interface SparklineProps {
  values: number[];
  tone?: 'accent' | 'amber' | 'coral' | 'cyan';
  label: string;
}

const STROKE_VAR: Record<NonNullable<SparklineProps['tone']>, string> = {
  accent: 'var(--accent-emerald)',
  amber: 'var(--signal-amber)',
  coral: 'var(--signal-coral)',
  cyan: 'var(--signal-cyan)',
};

export function Sparkline({ values, tone = 'accent', label }: SparklineProps) {
  if (values.length < 2) {
    return null;
  }
  const width = 76;
  const height = 26;
  const padding = 3;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1);

  const points = values.map((value, index) => {
    const x = padding + (index / (values.length - 1)) * (width - padding * 2);
    const y = height - padding - ((value - min) / span) * (height - padding * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const lastPoint = points[points.length - 1].split(',');
  const color = STROKE_VAR[tone];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      role="img"
      aria-label={label}
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points.join(' ')}
      />
      <circle cx={lastPoint[0]} cy={lastPoint[1]} r="2.2" fill={color} />
    </svg>
  );
}
