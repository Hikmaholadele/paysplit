import type { Onboarding } from './types'

/**
 * Where to send a user after sign-in.
 *
 * The onboarding object's shape is not documented in Swagger. The only
 * documented progress field is `progress.percent` (from GET /setup/progress),
 * so it is used when present. If the API returns something else, the user
 * goes to the dashboard, which shows onboarding prompts (Task 6).
 */
export function readOnboardingPercent(onboarding: Onboarding | null): number | null {
  const progress = onboarding?.progress
  const percent =
    progress && typeof progress === 'object' ? (progress as Record<string, unknown>).percent : onboarding?.percent
  return typeof percent === 'number' ? percent : null
}

export function postLoginPath(onboarding: Onboarding | null): string {
  const percent = readOnboardingPercent(onboarding)
  return percent !== null && percent < 100 ? '/onboarding' : '/'
}
