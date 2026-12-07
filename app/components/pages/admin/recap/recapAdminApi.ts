import { apiGet, type RecapAnalytics, type RecapRecompute } from '@/app/utils/api'
import type { RecomputeBody } from './recapAdminView'

export async function readAnalytics(accessToken: string, year: number, before?: string, signal?: AbortSignal): Promise<RecapAnalytics> {
  const query = new URLSearchParams({ year: String(year) })
  if (before) query.set('before', before)
  const data = await apiGet<{ analytics: RecapAnalytics }>(`/recap/admin/views?${query}`, { token: accessToken, signal })
  return data.analytics
}

export async function recompute(accessToken: string, body: RecomputeBody): Promise<RecapRecompute> {
  const data = await apiGet<{ recompute: RecapRecompute }>('/recap/admin/recompute', { token: accessToken, method: 'POST', body })
  return data.recompute
}
