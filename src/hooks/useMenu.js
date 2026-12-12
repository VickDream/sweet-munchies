import { useEffect, useState } from 'react'
import { SHEET_REFRESH_INTERVAL } from '../config/business.js'
import { fetchMenu } from '../services/sheetsService.ts'

export function useMenu() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let disposed = false
    let timeoutId
    let controller

    const refresh = async () => {
      controller = new AbortController()
      try {
        const menu = await fetchMenu(controller.signal)
        if (!disposed) {
          setData(menu)
          setError(null)
        }
      } catch (cause) {
        if (!disposed && cause.name !== 'AbortError') {
          setError(cause instanceof Error ? cause.message : 'Error al cargar el menú.')
        }
      } finally {
        if (!disposed) timeoutId = window.setTimeout(refresh, SHEET_REFRESH_INTERVAL)
      }
    }

    refresh()
    return () => {
      disposed = true
      window.clearTimeout(timeoutId)
      controller?.abort()
    }
  }, [])

  return { data, error, isLoading: !data }
}
