import { lazy, useState } from 'react'
import { Button } from '@/app/components/ui/button'
import { LazyModalGate } from '@/app/components/shared/LazyModalGate'
import { useAsync } from '@/app/hooks/useAsync'
import { fetchAchievementDefinitions, fetchMyAchievements } from '@/app/utils/api'
import type { DailyMapDay, DailyMapViewer } from '@/app/utils/dailyMapApi'
import { displayMapName } from '@/app/utils/format'
import { getTitleTextStyle } from '@/app/utils/titleStyles'
import { asksForRating, nextCriticTitle, ratedMaps, useRatedMaps, type NextCriticTitle } from './ratingPromptView'

const ReviewModal = lazy(() => import('@/app/components/modals/ReviewModal').then(m => ({ default: m.ReviewModal })))

export interface RatingPromptProps {
    day: DailyMapDay
    me: DailyMapViewer
    accessToken: string
    onReviewed: () => void
}

export function RatingPrompt({ day, me, accessToken, onReviewed }: RatingPromptProps) {
    const rated = useRatedMaps()
    const [reviewing, setReviewing] = useState<{ me: DailyMapViewer; mapName: string } | null>(null)
    const [open, setOpen] = useState(false)
    const mapName = day.map.name

    return (
        <>
            {asksForRating(me, mapName, rated) && (
                <RatingQuestion
                    me={me}
                    mapName={mapName}
                    accessToken={accessToken}
                    onRate={() => {
                        setReviewing({ me, mapName })
                        setOpen(true)
                    }}
                />
            )}
            <LazyModalGate open={open}>
                <ReviewModal
                    open={open}
                    onOpenChange={setOpen}
                    accessToken={accessToken}
                    userId={reviewing?.me.row?.user_id}
                    mapName={reviewing?.mapName ?? null}
                    onSuccess={() => {
                        if (!reviewing) return
                        ratedMaps.add(reviewing.me, reviewing.mapName)
                        if (reviewing.mapName === mapName) onReviewed()
                    }}
                />
            </LazyModalGate>
        </>
    )
}

interface RatingQuestionProps {
    me: DailyMapViewer
    mapName: string
    accessToken: string
    onRate: () => void
}

function RatingQuestion({ me, mapName, accessToken, onRate }: RatingQuestionProps) {
    const next = useNextCriticTitle(accessToken, me)
    return (
        <section aria-label="Your rating" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-hairline/10 bg-card/30 p-3 sm:px-4">
            <div className="flex min-h-10 min-w-0 flex-1 basis-52 flex-col justify-center">
                <p className="font-semibold text-foreground wrap-anywhere">How did you like {displayMapName(mapName)}?</p>
                {next && (
                    <p className="text-sm text-muted-foreground">
                        {next.text}: <span style={getTitleTextStyle(next.title)}>{next.title.name}</span>
                    </p>
                )}
            </div>
            <Button
                onClick={onRate}
                className="touch:h-11 max-sm:w-full border border-accent-500/40 bg-accent-500/15 font-semibold text-accent-200 hover:border-accent-500/60 hover:bg-accent-500/25 hover:text-foreground"
            >
                Rate this map
            </Button>
        </section>
    )
}

function useNextCriticTitle(accessToken: string, me: DailyMapViewer): NextCriticTitle | null {
    const definitions = useAsync(() => fetchAchievementDefinitions(accessToken), [accessToken])
    const progress = useAsync(() => fetchMyAchievements(accessToken), [accessToken, me])
    if (progress.error || !definitions.data || !progress.data) return null
    return nextCriticTitle(definitions.data, progress.data.items)
}
