import type { KycCountry, NigeriaIdMethod } from './types'

/**
 * Phone number rules for the supported countries: the length of the
 * national number (without the leading trunk 0 or country code) and an
 * example in local format. The backend validates again on save.
 */
const PHONE_RULES: Record<string, { lengths: number[]; example: string; trunk: string }> = {
  NG: { lengths: [10], example: '0803 123 4567', trunk: '0' },
  GH: { lengths: [9], example: '024 123 4567', trunk: '0' },
  KE: { lengths: [9], example: '0712 345 678', trunk: '0' },
  ZA: { lengths: [9], example: '082 123 4567', trunk: '0' },
  GB: { lengths: [10], example: '07400 123456', trunk: '0' },
  US: { lengths: [10], example: '(201) 555-0123', trunk: '1' },
}

export function phoneExample(countryCode: string): string | undefined {
  return PHONE_RULES[countryCode]?.example
}

/**
 * Validates a phone number for the country and returns it in international
 * format (e.g. +2348031234567), or an error message.
 */
export function normalisePhone(
  input: string,
  country: KycCountry | undefined,
): { ok: true; value: string } | { ok: false; error: string } {
  if (!country) return { ok: false, error: 'Select your country first.' }
  const trimmed = input.trim()
  if (!trimmed) return { ok: false, error: 'Enter your phone number.' }
  if (/[^\d\s()+.-]/.test(trimmed)) return { ok: false, error: 'Use digits only.' }

  const dial = country.dialCode.replace(/\D/g, '')
  const rule = PHONE_RULES[country.code]
  let digits = trimmed.replace(/[^\d+]/g, '')
  let national: string

  if (digits.startsWith('+') || digits.startsWith('00')) {
    digits = digits.replace(/^\+|^00/, '')
    if (!dial || !digits.startsWith(dial)) {
      return { ok: false, error: `This number does not start with ${country.dialCode}, the code for ${country.name}.` }
    }
    national = digits.slice(dial.length)
  } else {
    national = digits.replace(/\+/g, '')
    const trunk = rule?.trunk
    if (trunk && national.startsWith(trunk) && rule && rule.lengths.includes(national.length - 1)) {
      national = national.slice(1)
    }
  }

  const example = rule ? `, for example ${rule.example}` : ''
  const valid = rule
    ? rule.lengths.includes(national.length) && !national.startsWith('0')
    : national.length >= 6 && national.length <= 14
  if (!valid) return { ok: false, error: `Enter a valid ${country.name} phone number${example}.` }

  return { ok: true, value: `+${dial}${national}` }
}

export const ID_LABELS: Record<NigeriaIdMethod, string> = { bvn: 'BVN', nin: 'NIN' }

export function validateIdNumber(method: NigeriaIdMethod, value: string): string | undefined {
  const label = ID_LABELS[method]
  if (!value) return `Enter your ${label}.`
  if (!/^\d{11}$/.test(value)) return `Your ${label} must be exactly 11 digits.`
  return undefined
}

/** Backend upload rules (Swagger): PNG or JPG, at most 2 MB. */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = 'image/png,image/jpeg'

export function validateImageFile(file: File): string | undefined {
  const typeOk = file.type === 'image/png' || file.type === 'image/jpeg'
  const extensionOk = /\.(png|jpe?g)$/i.test(file.name)
  if (!typeOk && !(file.type === '' && extensionOk)) {
    return 'This file type is not supported. Upload a PNG or JPG image.'
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return `This image is ${formatBytes(file.size)}. The maximum size is 2 MB.`
  }
  if (file.size === 0) return 'This file is empty. Choose another image.'
  return undefined
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
