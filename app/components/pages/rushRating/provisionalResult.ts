import type { RushPeriodKind, RushProvisionalWinner } from '@/app/utils/api'
import { fetchRushPeriod, fetchRushWinners } from '@/app/utils/rushApi'
import { likelyWinner } from './periodView'

export async function loadProvisionalResult(
  accessToken: string,
  kind: RushPeriodKind,
  signal?: AbortSignal
): Promise<RushProvisionalWinner | null> {
  const { provisional } = await fetchRushWinners(accessToken, { limit: 1 }, signal)
  const winner = likelyWinner(provisional, kind)
  if (!winner) return null
  const { state } = await fetchRushPeriod(accessToken, winner.period, { limit: 1 }, signal)
  return state === 'provisional' ? winner : null
}
