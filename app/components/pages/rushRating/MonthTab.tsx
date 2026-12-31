import { useEffect } from 'react'
import type { RushPlayer } from '@/app/utils/api'
import { RUSH_COUNTED_MAPS } from '@/app/utils/rush'
import { hasBonus, risingLayout, risingPodium, scoreLayout, scorePodium } from './periodLayouts'
import { PeriodFrame } from './PeriodFrame'
import { PeriodRace } from './PeriodRace'
import { isRunningPeriod, requestedPeriodKey } from './periodView'
import { ProvisionalResultLine } from './ProvisionalResultLine'
import { cacheOfList, ownRowOffPage } from './rankingView'
import { RushListToolbar } from './RushListParts'
import type { RushPeriodTabProps } from './RushRatingPage.types'
import { useRushList } from './useRushList'

const COUNTED_MAPS = RUSH_COUNTED_MAPS.month
const RULE = `Best ${COUNTED_MAPS} maps with a time set in the month.`
const BONUS_RULE = `Best ${COUNTED_MAPS} maps, plus up to 100 Map of the Day points.`
const SCORE_LAYOUT = scoreLayout('Rusher of the Month ranking', COUNTED_MAPS)
const SCORE_PODIUM = scorePodium(COUNTED_MAPS)
const RISING_LAYOUT = risingLayout('Rising Rusher ranking')

export function MonthTab({ period, ...props }: RushPeriodTabProps) {
    const score = useRushList(props, 'month')
    const rising = useRushList(props, 'rising')
    const requested = requestedPeriodKey('month', period)
    const scores = cacheOfList(score.cache, requested)
    const risers = cacheOfList(rising.cache, requested)
    const answered = scores.about ?? risers.about
    const showsOwnPlace = [scores, risers].some(cache => ownRowOffPage<RushPlayer>(cache, props.viewerId, 'rows') !== null)

    const { caches, onCachesChange } = props
    const showsBonus = hasBonus([...scores.rows, scores.me])
    useEffect(() => {
        if (showsBonus) onCachesChange(prev => ({ ...prev, bonusPeriod: requested }))
    }, [showsBonus, requested, onCachesChange])

    return (
        <PeriodFrame kind="month" period={period} answered={answered} refreshCount={props.refresh.count}>
            {(periodKey, onMissing) => (
                <>
                    {isRunningPeriod('month', period, Date.now()) && <ProvisionalResultLine {...props} kind="month" />}
                    <RushListToolbar state={score.state} onStateChange={score.onStateChange} calculatedAt={scores.calculatedAt} />
                    <div className="grid gap-x-6 max-xl:gap-y-10 xl:grid-cols-2">
                        <PeriodRace
                            key={`score ${periodKey}`}
                            kind="month"
                            race="score"
                            rule={showsBonus || caches.bonusPeriod === requested ? BONUS_RULE : RULE}
                            periodKey={periodKey}
                            onMissing={onMissing}
                            layout={SCORE_LAYOUT}
                            podium={SCORE_PODIUM}
                            beside={{ showsOwnPlace, noOwnPlace: 'You have no rating in this month.' }}
                            list={score}
                        />
                        <PeriodRace
                            key={`rising ${periodKey}`}
                            kind="rising"
                            race="rising"
                            rule="Most rating gained. The Rusher of the Month sits out."
                            periodKey={periodKey}
                            onMissing={onMissing}
                            layout={RISING_LAYOUT}
                            podium={risingPodium}
                            beside={{ showsOwnPlace, noOwnPlace: 'You gained no rating in this month.' }}
                            list={rising}
                        />
                    </div>
                </>
            )}
        </PeriodFrame>
    )
}
