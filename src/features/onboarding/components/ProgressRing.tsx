/** Circular progress indicator with the percentage in the middle. */
export function ProgressRing({ percent, label, size = 72, thickness = 7, tone = 'default' }: { percent: number; label: string; size?: number; thickness?: number; tone?: 'default' | 'soft' }) {
  const stroke = thickness
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, percent))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className={tone === 'soft' ? 'stroke-brand-soft' : 'stroke-border'} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap={tone === 'soft' ? 'butt' : 'round'}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          className={`${tone === 'soft' ? 'stroke-brand' : 'stroke-primary'} transition-[stroke-dashoffset] duration-500`}
        />
      </svg>
      <span className={`absolute font-semibold text-ink ${size > 100 ? 'text-xl font-medium' : 'text-sm'}`} aria-hidden="true">
        {clamped}%
      </span>
    </div>
  )
}
