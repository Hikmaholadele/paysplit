import { useEffect } from 'react'

/** Sets the browser tab title, e.g. "Dashboard · PaySplit". */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title ? `${title} · PaySplit` : 'PaySplit'
  }, [title])
}
