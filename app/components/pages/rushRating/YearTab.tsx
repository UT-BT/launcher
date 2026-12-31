import { RUSH_COUNTED_MAPS } from '@/app/utils/rush'
import { scoreLayout, scorePodium } from './periodLayouts'
import { PeriodFrame } from './PeriodFrame'
import { PeriodRace } from './PeriodRace'
import { isRunningPeriod, requestedPeriodKey } from './periodView'
import { ProvisionalResultLine } from './ProvisionalResultLine'
import { cacheOfList } from './rankingView'
import type { RushPeriodTabProps } from './RushRatingPage.types'
import { useRushList } from './useRushList'

const COUNTED_MAPS = RUSH_COUNTED_MAPS.year
const LAYOUT = scoreLayout('Rusher of the Year ranking', COUNTED_MAPS)
const PODIUM = scorePodium(COUNTED_MAPS)

export function YearTab({ period, ...props }: RushPeriodTabProps) {
    const list = useRushList(props, 'year')
    const answered = cacheOfList(list.cache, requestedPeriodKey('year', period)).about

    return (
        <PeriodFrame kind="year" period={period} answered={answered} refreshCount={props.refresh.count}>
            {(periodKey, onMissing) => (
                <>
                    {isRunningPeriod('year', period, Date.now()) && <ProvisionalResultLine {...props} kind="year" />}
                    <PeriodRace
                        key={periodKey}
                        kind="year"
                        race="score"
                        rule={`Best ${COUNTED_MAPS} maps with a time set in the year.`}
                        periodKey={periodKey}
                        onMissing={onMissing}
                        layout={LAYOUT}
                        podium={PODIUM}
                        list={list}
                    />
                </>
            )}
        </PeriodFrame>
    )
}
