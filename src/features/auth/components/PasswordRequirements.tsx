import { Check, Circle } from 'lucide-react'
import { cn } from '../../../utils/cn'
import { passwordRules } from '../validation'

/** Live checklist of the backend's password rules. */
export function PasswordRequirements({ password, id }: { password: string; id?: string }) {
  return (
    <ul id={id} className="grid gap-1.5 text-sm sm:grid-cols-2" aria-label="Password requirements">
      {passwordRules.map((rule) => {
        const met = rule.test(password)
        return (
          <li key={rule.id} className={cn('flex items-center gap-2', met ? 'text-success' : 'text-muted')}>
            {met ? <Check className="size-4 shrink-0" aria-hidden="true" /> : <Circle className="size-4 shrink-0" aria-hidden="true" />}
            <span>
              {rule.label}
              <span className="sr-only">{met ? ' (met)' : ' (not met)'}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
