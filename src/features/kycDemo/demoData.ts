/**
 * Fictional data for the KYC demo. None of these values belong to a real
 * person. They are fixed and read-only in the demo, so nobody can type a
 * real identity number into it.
 */
export const DEMO_PERSON = {
  fullName: 'Ada Demo',
  country: 'Nigeria (fictional demo profile)',
  phone: '0700 000 0000',
  /** Not a valid NIN or BVN: all zeros, used only on screen. */
  idNumber: '00000000000',
} as const

/** Which outcome the simulation plays. A failure happens once; the retry succeeds. */
export type DemoScenario = 'success' | 'identity_name_mismatch' | 'liveness_no_face'

export const DEMO_SCENARIOS: Array<{ value: DemoScenario; label: string }> = [
  { value: 'success', label: 'All steps succeed' },
  { value: 'identity_name_mismatch', label: 'Identity fails once' },
  { value: 'liveness_no_face', label: 'Selfie fails once' },
]

export const DEMO_BANNER_TEXT =
  'DEMO MODE: simulated verification. No identity is checked and nothing is sent to PaySplit.'
