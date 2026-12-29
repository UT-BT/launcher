import { cn } from '@/lib/utils'
import type { DailyMapGoal } from '@/app/utils/dailyMapApi'
import { goalView } from './dailyMapStatus'

export function DailyMapGoalProgress({ goal, className }: { goal: DailyMapGoal; className?: string }) {
    const { text, percent } = goalView(goal)
    return (
        <div className={cn('space-y-2', className)}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                <span className="font-semibold text-foreground">Shared goal</span>
                <span className={cn('tabular-nums', goal.reached ? 'text-emerald-300' : 'text-muted-foreground')}>{text}</span>
            </div>
            <div
                role="progressbar"
                aria-label="Shared goal"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                aria-valuetext={text}
                className="h-2 w-full overflow-hidden rounded-full bg-hairline/10"
            >
                <div className={cn('h-full rounded-full', goal.reached ? 'bg-emerald-500' : 'bg-accent-500')} style={{ width: `${percent}%` }} />
            </div>
        </div>
    )
}
