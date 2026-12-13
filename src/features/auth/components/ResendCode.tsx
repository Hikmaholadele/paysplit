import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/Button'

interface ResendCodeProps {
  /** Sends a new code; resolves with the cooldown the backend reports. */
  onResend: () => Promise<number | undefined>
  /** Cooldown to start with, e.g. after a code was just sent. */
  initialCooldown?: number
  onError: (error: unknown) => void
  onSent: () => void
}

/** "Didn't get a code? Resend" with the backend's cooldown as a countdown. */
export function ResendCode({ onResend, initialCooldown = 0, onError, onSent }: ResendCodeProps) {
  const [cooldown, setCooldown] = useState(initialCooldown)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((s) => s - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  async function handleClick() {
    setSending(true)
    try {
      const seconds = await onResend()
      setCooldown(seconds ?? 0)
      onSent()
    } catch (error) {
      onError(error)
    } finally {
      setSending(false)
    }
  }

  return (
    <p className="text-sm text-muted" aria-live="polite">
      Didn&apos;t get a code?{' '}
      {cooldown > 0 ? (
        <span>You can request a new one in {cooldown}s.</span>
      ) : (
        <Button variant="link" className="h-auto p-0 font-medium" loading={sending} onClick={handleClick}>
          Resend code
        </Button>
      )}
    </p>
  )
}
