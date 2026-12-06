import { useEffect, useState } from 'react'
import type { DashboardData } from '../../../shared/types'
import { getDashboard } from '../api'

export function useDashboard(projectId?: string) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    void getDashboard(projectId)
      .then((value) => {
        if (active) setData(value)
      })
      .catch(() => {
        if (active) setData(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [projectId])

  return { data, loading }
}
