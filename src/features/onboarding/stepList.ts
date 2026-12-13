import type { KycStepId } from './types'

/** The three KYC steps, in order. */
export const KYC_STEPS: Array<{ id: KycStepId; title: string; detail: string }> = [
  { id: 'profile', title: 'Profile basics', detail: 'Country and phone number' },
  { id: 'identity', title: 'Identity verification', detail: 'BVN, NIN or ID document' },
  { id: 'liveness', title: 'Biometric liveness', detail: 'A quick selfie' },
]
