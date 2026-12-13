import { asString, at, isObject } from '../../utils/json'

const ID = '[A-Za-z0-9_-]+'

/** In-app routes a notification may open. Anything else is not linked. */
const SUPPORTED_ROUTES = [
  /^\/$/,
  /^\/transactions$/,
  new RegExp(`^/transactions/${ID}$`),
  /^\/destinations$/,
  new RegExp(`^/destinations/wallets/${ID}$`),
  new RegExp(`^/destinations/beneficiaries/${ID}$`),
  /^\/split-rules$/,
  new RegExp(`^/split-rules/${ID}$`),
  /^\/settings(\/(profile|income|notifications|security))?$/,
  /^\/onboarding$/,
  /^\/notifications$/,
]

/**
 * Turns a path or same-origin URL into a supported route. External URLs,
 * other origins and unknown paths return null.
 */
export function toSupportedRoute(value: string | null): string | null {
  if (!value) return null
  let url: URL
  try {
    url = new URL(value, window.location.origin)
  } catch {
    return null
  }
  if (url.origin !== window.location.origin) return null
  const path = url.pathname.replace(/\/+$/, '') || '/'
  return SUPPORTED_ROUTES.some((route) => route.test(path)) ? path : null
}

const ENTITY_ROUTES: Array<{ keys: string[]; types: string[]; route: (id: string) => string }> = [
  { keys: ['transactionId'], types: ['transaction'], route: (id) => `/transactions/${id}` },
  { keys: ['walletId'], types: ['wallet'], route: (id) => `/destinations/wallets/${id}` },
  { keys: ['beneficiaryId'], types: ['beneficiary'], route: (id) => `/destinations/beneficiaries/${id}` },
  { keys: ['splitRuleId', 'ruleId'], types: ['split_rule', 'splitrule', 'rule'], route: (id) => `/split-rules/${id}` },
]

/**
 * Finds where a notification should open: an explicit link field if it is
 * a supported route, else a known entity id (e.g. data.transactionId).
 */
export function readNotificationLink(item: unknown): string | null {
  const containers = [item, at(item, 'data'), at(item, 'metadata'), at(item, 'meta'), at(item, 'payload')].filter(isObject)

  for (const source of containers) {
    for (const key of ['link', 'url', 'path', 'actionUrl', 'deepLink', 'href']) {
      const route = toSupportedRoute(asString(source[key]))
      if (route) return route
    }
  }

  for (const source of containers) {
    for (const entity of ENTITY_ROUTES) {
      for (const key of entity.keys) {
        const id = asString(source[key])
        if (id && new RegExp(`^${ID}$`).test(id)) return entity.route(encodeURIComponent(id))
      }
    }
    const entityType = asString(source.entityType ?? source.resourceType)?.toLowerCase().replace(/[\s-]/g, '_')
    const entityId = asString(source.entityId ?? source.resourceId)
    if (entityType && entityId && new RegExp(`^${ID}$`).test(entityId)) {
      const match = ENTITY_ROUTES.find((entity) => entity.types.includes(entityType))
      if (match) return match.route(entityId)
    }
  }
  return null
}
