import { formatNaira } from '../../../utils/money'

/**
 * Goal progress for a wallet with a target, drawn as in the Web Design: a
 * dark hatched bar with a round handle at the current point. Targets are
 * informational only.
 */
export function TargetProgress({ balance, target, progress }: { balance: number; target: number; progress: number | null }) {
  const percent = Math.max(0, Math.min(100, Math.round(progress ?? (balance / target) * 100)))
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between gap-2 text-xs text-muted">
        <span>Target: {formatNaira(target, { decimals: false })}</span>
        <span className="font-semibold text-ink">{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Progress towards target"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}% of ${formatNaira(target)} target`}
        className="relative h-7 rounded-full bg-gray-100"
      >
        <div
          className="h-full rounded-full"
          style={{
            width: `${Math.max(percent, 4)}%`,
            backgroundImage: 'repeating-linear-gradient(135deg, #000 0 6px, #323232 6px 10px)',
          }}
        />
        <span
          aria-hidden="true"
          className="absolute top-1/2 size-9 -translate-x-1/2 -translate-y-1/2 rounded-full border border-gray-300 shadow-md"
          style={{ left: `${Math.min(Math.max(percent, 4), 97)}%`, background: 'radial-gradient(circle at 70% 50%, #fff 0 35%, #aeaeae 100%)' }}
        />
      </div>
    </div>
  )
}
