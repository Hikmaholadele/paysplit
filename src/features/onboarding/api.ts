import type { AxiosProgressEvent } from 'axios'
import { apiClient } from '../../api/client'
import { parseCountries, parseKycStatus, parseSalaryAccount, parseSetupProgress } from './normalise'
import type {
  InternationalDocumentType,
  KycCountry,
  KycStatus,
  NigeriaIdentityRequest,
  ProgressHandler,
  SalaryAccount,
  SetupProgress,
  UpdateProfileRequest,
} from './types'

function uploadProgress(onProgress?: ProgressHandler) {
  if (!onProgress) return undefined
  return (event: AxiosProgressEvent) => {
    if (event.total) onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)))
  }
}

/**
 * KYC endpoints. Identity numbers and images are passed straight to the
 * request and never stored, cached or logged by the app.
 * Multipart bodies are sent as FormData; Axios sets the boundary header.
 */
export const kycApi = {
  /** GET /kyc/countries (no auth). */
  async countries(): Promise<KycCountry[]> {
    const { data } = await apiClient.get<unknown>('/kyc/countries')
    return parseCountries(data)
  },

  /** GET /kyc/status: per-step status, attempts remaining and currentStep. */
  async status(): Promise<KycStatus> {
    const { data } = await apiClient.get<unknown>('/kyc/status')
    return parseKycStatus(data)
  },

  /** PUT /kyc/profile: step 1. Returns the KYC status. */
  async updateProfile(body: UpdateProfileRequest): Promise<KycStatus> {
    const { data } = await apiClient.put<unknown>('/kyc/profile', body)
    return parseKycStatus(data)
  },

  /** POST /kyc/identity/nigeria: step 2 (Nigeria), BVN or NIN. */
  async verifyNigeria(body: NigeriaIdentityRequest): Promise<void> {
    await apiClient.post('/kyc/identity/nigeria', body)
  },

  /** POST /kyc/identity/international: step 2 (international), multipart. */
  async verifyInternational(
    input: { documentType: InternationalDocumentType; front: File; back?: File | null },
    onProgress?: ProgressHandler,
  ): Promise<void> {
    const form = new FormData()
    form.append('documentType', input.documentType)
    form.append('front', input.front)
    if (input.back) form.append('back', input.back)
    await apiClient.post('/kyc/identity/international', form, {
      onUploadProgress: uploadProgress(onProgress),
      timeout: 120_000,
    })
  },

  /** POST /kyc/liveness: step 3, multipart `selfie`. */
  async submitLiveness(selfie: Blob, onProgress?: ProgressHandler): Promise<void> {
    const form = new FormData()
    const name = selfie instanceof File ? selfie.name : selfie.type === 'image/png' ? 'selfie.png' : 'selfie.jpg'
    form.append('selfie', selfie, name)
    await apiClient.post('/kyc/liveness', form, {
      onUploadProgress: uploadProgress(onProgress),
      timeout: 120_000,
    })
  },
}

export const salaryAccountApi = {
  /** GET /salary-account. */
  async get(): Promise<SalaryAccount> {
    const { data } = await apiClient.get<unknown>('/salary-account')
    return parseSalaryAccount(data)
  },

  /** POST /salary-account/identity: adds a BVN or NIN so the account can be issued. */
  async addIdentity(body: NigeriaIdentityRequest): Promise<void> {
    await apiClient.post('/salary-account/identity', body)
  },
}

export const setupApi = {
  /** GET /setup/progress: setupChecklist and progress.percent. */
  async progress(): Promise<SetupProgress> {
    const { data } = await apiClient.get<unknown>('/setup/progress')
    return parseSetupProgress(data)
  },
}
