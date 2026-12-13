/** Upload progress bar with a polite text update for screen readers. */
export function UploadProgress({ percent, label = 'Uploading' }: { percent: number; label?: string }) {
  const done = percent >= 100
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-sm">
        <span className="text-muted">{done ? 'Upload complete. Verifying…' : `${label}…`}</span>
        <span className="font-medium text-ink" aria-hidden="true">
          {percent}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 overflow-hidden rounded-full bg-border"
      >
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      {/* Announce only the milestones, not every percent. */}
      <p role="status" className="sr-only">
        {done ? 'Upload complete. Verifying your images.' : percent >= 50 ? 'Upload half way.' : 'Upload started.'}
      </p>
    </div>
  )
}
