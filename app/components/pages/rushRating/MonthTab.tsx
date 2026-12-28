import { risingLayout, scoreLayout } from './periodLayouts'
import { PeriodFrame } from './PeriodFrame'
import { PeriodRace } from './PeriodRace'
import { isRunningPeriod, requestedPeriodKey } from './periodView'
import { ProvisionalResultLine } from './ProvisionalResultLine'
import { cacheOfList } from './rankingView'
import type { RushPeriodTabProps } from './RushRatingPage.types'
import { useRushList } from './useRushList'

const COUNTED_MAPS = 50
const SCORE_LAYOUT = scoreLayout('Rusher of the Month ranking', COUNTED_MAPS)
const RISING_LAYOUT = risingLayout('Rising Rusher ranking')

export function MonthTab({ period, ...props }: RushPeriodTabProps) {
    const score = useRushList(props, 'month')
    const rising = useRushList(props, 'rising')
    const requested = requestedPeriodKey('month', period)
    const answered = cacheOfList(score.cache, requested).about ?? cacheOfList(rising.cache, requested).about

    return (
        <PeriodFrame kind="month" period={period} answeredKey={answered?.key} refreshCount={props.refresh.count}>
            {(periodKey, onMissing) => (
                <>
                    {isRunningPeriod('month', period, Date.now()) && <ProvisionalResultLine {...props} kind="month" />}
                    <div className="grid items-start gap-x-6 gap-y-10 xl:grid-cols-2">
                        <PeriodRace
                            key={`score ${periodKey}`}
                            kind="month"
                            race="score"
                            rule={`The highest score wins: the best ${COUNTED_MAPS} maps with a time set in the month.`}
                            periodKey={periodKey}
                            onMissing={onMissing}
                            layout={SCORE_LAYOUT}
                            list={score}
                        />
                        <PeriodRace
                            key={`rising ${periodKey}`}
                            kind="rising"
                            race="rising"
                            rule="The most rating gained wins. The Rusher of the Month sits out."
                            periodKey={periodKey}
                            onMissing={onMissing}
                            layout={RISING_LAYOUT}
                            list={rising}
                        />
                    </div>
                </>
            )}
        </PeriodFrame>
    )
}
