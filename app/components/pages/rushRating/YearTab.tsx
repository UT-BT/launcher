import { scoreLayout } from './periodLayouts'
import { PeriodFrame } from './PeriodFrame'
import { PeriodRace } from './PeriodRace'
import { isRunningPeriod, requestedPeriodKey } from './periodView'
import { ProvisionalResultLine } from './ProvisionalResultLine'
import { cacheOfList } from './rankingView'
import type { RushPeriodTabProps } from './RushRatingPage.types'
import { useRushList } from './useRushList'

const COUNTED_MAPS = 250
const LAYOUT = scoreLayout('Rusher of the Year ranking', COUNTED_MAPS)

export function YearTab({ period, ...props }: RushPeriodTabProps) {
    const list = useRushList(props, 'year')
    const answered = cacheOfList(list.cache, requestedPeriodKey('year', period)).about

    return (
        <PeriodFrame kind="year" period={period} answeredKey={answered?.key} refreshCount={props.refresh.count}>
            {(periodKey, onMissing) => (
                <>
                    {isRunningPeriod('year', period, Date.now()) && <ProvisionalResultLine {...props} kind="year" />}
                    <PeriodRace
                        key={periodKey}
                        kind="year"
                        race="score"
                        rule={`The highest score wins: the best ${COUNTED_MAPS} maps with a time set in the year.`}
                        periodKey={periodKey}
                        onMissing={onMissing}
                        layout={LAYOUT}
                        list={list}
                    />
                </>
            )}
        </PeriodFrame>
    )
}
