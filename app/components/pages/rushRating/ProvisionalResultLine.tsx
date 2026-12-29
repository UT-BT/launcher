import { useEffect } from 'react'
import { ChevronRight } from 'lucide-react'
import type { RushPeriodKind } from '@/app/utils/api'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { NavLink } from '@/app/components/navigation/NavLink'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { formatRushPeriod } from '@/app/components/pages/playerDetail/rushResults'
import { loadProvisionalResult } from './provisionalResult'
import type { RushTabProps } from './RushRatingPage.types'
import { rushTabParams } from './tabs'

interface ProvisionalResultLineProps extends Pick<
  RushTabProps,
  'accessToken' | 'viewerId' | 'caches' | 'onCachesChange' | 'refresh'
> {
  kind: RushPeriodKind
}

export function ProvisionalResultLine({
  kind,
  accessToken,
  viewerId,
  caches,
  onCachesChange,
  refresh,
}: ProvisionalResultLineProps) {
  const { navigate } = useNavigation()
  const winner = caches.likelyWinners[kind]

  useEffect(() => {
    const controller = new AbortController()
    loadProvisionalResult(accessToken, kind, controller.signal)
      .catch(() => null)
      .then((found) => {
        if (controller.signal.aborted) return
        onCachesChange((prev) => ({ ...prev, likelyWinners: { ...prev.likelyWinners, [kind]: found } }))
      })
    return () => controller.abort()
  }, [accessToken, kind, onCachesChange, refresh.count])

  if (!winner) return null

  const period = formatRushPeriod(winner.period)
  const params = rushTabParams(kind, winner.period)
  const isViewer = winner.user_id === viewerId

  return (
    <section
      aria-label={`Provisional result of ${period}`}
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-dashed border-amber-500/30 bg-card/30 px-4 py-2"
    >
      <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-bold text-amber-300">
        Provisional
      </span>
      <span className="text-sm text-muted-foreground">Likely winner of {period}</span>
      <PlayerInfo
        userId={winner.user_id}
        alias={winner.alias}
        title={winner.active_title}
        highlight={isViewer}
        showYouBadge={isViewer}
      />
      <NavLink
        view="rush-rating"
        params={params}
        onActivate={() => navigate('rush-rating', params)}
        className="ml-auto inline-flex h-9 touch:h-11 shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 text-sm font-medium text-foreground transition-colors hover:bg-hairline/5"
      >
        See {period} <ChevronRight className="size-4" aria-hidden />
      </NavLink>
    </section>
  )
}
