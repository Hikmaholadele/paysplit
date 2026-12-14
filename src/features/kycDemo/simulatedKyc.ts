import type { DemoScenario } from './demoData'

/**
 * Simulated KYC "service" for the demo. It runs entirely in the browser:
 * no HTTP client is imported here, no request is made, and nothing is
 * stored. Results exist only in the demo page's React state.
 */

export type DemoStep = 'profile' | 'identity' | 'liveness'

export interface SimulatedFailure {
  title: string
  message: string
}

export type SimulatedResult = { ok: true } | { ok: false; failure: SimulatedFailure }

/** Short pause so loading states are visible in a recording. */
const DEFAULT_DELAY_MS = 1200

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

const FAILURES: Record<Exclude<DemoScenario, 'success'>, { step: DemoStep; failure: SimulatedFailure }> = {
  identity_name_mismatch: {
    step: 'identity',
    failure: {
      title: 'Simulated failure: name mismatch',
      message:
        'In the real flow this is shown when the name on the NIN does not match the PaySplit account. Select the button again to retry the simulation.',
    },
  },
  liveness_no_face: {
    step: 'liveness',
    failure: {
      title: 'Simulated failure: no face found',
      message:
        'In the real flow this is shown when the selfie has no clear face. Take the simulated photo again and resubmit.',
    },
  },
}

/**
 * Creates a simulator for one demo run. The chosen failure happens only on
 * the first attempt at its step, so a single run shows the error and the retry.
 */
export function createKycSimulator(scenario: DemoScenario, delayMs = DEFAULT_DELAY_MS) {
  const attempts: Record<DemoStep, number> = { profile: 0, identity: 0, liveness: 0 }

  async function run(step: DemoStep): Promise<SimulatedResult> {
    attempts[step] += 1
    await wait(delayMs)
    if (scenario !== 'success') {
      const planned = FAILURES[scenario]
      if (planned.step === step && attempts[step] === 1) return { ok: false, failure: planned.failure }
    }
    return { ok: true }
  }

  return {
    saveProfile: () => run('profile'),
    verifyIdentity: () => run('identity'),
    submitSelfie: () => run('liveness'),
  }
}

export type KycSimulator = ReturnType<typeof createKycSimulator>
