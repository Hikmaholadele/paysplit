/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string
  /** "true" enables the simulated KYC demo at /demo/kyc in the dev server only. */
  readonly VITE_KYC_DEMO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
