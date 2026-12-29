import { useEffect } from 'react'
import { RUSH_COUNTED_MAPS } from '@/app/utils/rush'
import { hasBonus, risingLayout, risingPodium, scoreLayout, scorePodium } from './periodLayouts'
import { PeriodFrame } from './PeriodFrame'
import { PeriodRace } from './PeriodRace'
import { isRunningPeriod, requestedPeriodKey } from './periodView'
import { ProvisionalResultLine } from './ProvisionalResultLine'
import { cacheOfList } from './rankingView'
import type { RushPeriodTabProps } from './RushRatingPage.types'
import { useRushList } from './useRushList'

const COUNTED_MAPS = RUSH_COUNTED_MAPS.month
const SCORE_LAYOUT = scoreLayout('Rusher of the Month ranking', COUNTED_MAPS)
const SCORE_PODIUM = scorePodium(COUNTED_MAPS)
const BONUS_RULE = 'Map of the Day adds up to 100 points.'
const RISING_LAYOUT = risingLayout('Rising Rusher ranking')

export function MonthTab({ period, ...props }: RushPeriodTabProps) {
    const score = useRushList(props, 'month')
    const rising = useRushList(props, 'rising')
    const requested = requestedPeriodKey('month', period)
    const scores = cacheOfList(score.cache, requested)
    const answered = scores.about ?? cacheOfList(rising.cache, requested).about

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
                    <div className="grid items-start gap-x-6 gap-y-10 xl:grid-cols-2">
                        <PeriodRace
                            key={`score ${periodKey}`}
                            kind="month"
                            race="score"
                            rule={`Best ${COUNTED_MAPS} maps with a time set in the month`}
                            bonusRule={showsBonus || caches.bonusPeriod === requested ? BONUS_RULE : undefined}
                            periodKey={periodKey}
                            onMissing={onMissing}
                            layout={SCORE_LAYOUT}
                            podium={SCORE_PODIUM}
                            compact
                            list={score}
                        />
                        <PeriodRace
                            key={`rising ${periodKey}`}
                            kind="rising"
                            race="rising"
                            rule="Most rating gained in the month. The Rusher of the Month sits out."
                            periodKey={periodKey}
                            onMissing={onMissing}
                            layout={RISING_LAYOUT}
                            podium={risingPodium}
                            compact
                            list={rising}
                        />
                    </div>
                </>
            )}
        </PeriodFrame>
    )
}
