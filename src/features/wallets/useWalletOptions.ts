import { useMemo } from 'react'
import { useResource } from '../../hooks/useResource'
import { categoriesApi, walletsApi } from './api'
import { fallbackAccentOptions } from './colours'
import { ACCENT_COLOURS } from './types'

const loadCategories = () => categoriesApi.list()
const loadColours = () => walletsApi.accentColours()

/**
 * Categories (GET /categories) and accent colours (GET /wallets/accent-colors)
 * for the wallet form. If the colour list cannot be loaded, the colours
 * documented in Swagger's enum are offered instead, so the form still works.
 */
export function useWalletOptions() {
  const categories = useResource(loadCategories)
  const colours = useResource(loadColours)
  const colourOptions = useMemo(
    () => (colours.data && colours.data.length ? colours.data : fallbackAccentOptions(ACCENT_COLOURS)),
    [colours.data],
  )
  return { categories, colourOptions }
}
