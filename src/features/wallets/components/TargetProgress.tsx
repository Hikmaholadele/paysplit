import { formatNaira } from '../../../utils/money'

/** Goal progress for a wallet with a target. Targets are informational only. */
export function TargetProgress({ balance, target, progress, colour }: { balance: number; target: number; progress: number | null; colour: string }) {
  const percent = Math.max(0, Math.min(100, Math.round(progress ?? (balance / target) * 100)))
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between gap-2 text-xs text-muted">
        <span>
          Target {formatNaira(target)}
        </span>
        <span className="font-medium text-ink">{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Progress towards target"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}% of ${formatNaira(target)} target`}
        className="h-2 overflow-hidden rounded-full bg-border"
      >
        <div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: colour }} />
      </div>
    </div>
  )
}
