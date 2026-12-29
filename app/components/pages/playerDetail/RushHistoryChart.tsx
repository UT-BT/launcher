import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DAY_MS } from '@/app/utils/chartBuckets'
import { formatRush } from '@/app/utils/rush'
import { formatRushDay, formatRushTick, rushHistoryTicks, type RushHistoryPoint } from './rushHistory'

const LINE = 'var(--accent-500)'
const AXIS_TICK = { fill: 'var(--muted-foreground)', fontSize: 11 }
const AXIS_LINE = 'rgb(var(--hairline-rgb) / 0.12)'
const GRID_STROKE = 'rgb(var(--hairline-rgb) / 0.08)'

function RatingTooltip({ active, payload }: { active?: boolean; payload?: { payload: RushHistoryPoint }[] }) {
    const point = payload?.[0]?.payload
    if (!active || !point || point.rating === null) return null
    return (
        <div className="rounded-lg border border-hairline/15 bg-popover px-3 py-2 shadow-xl">
            <div className="text-sm font-semibold text-foreground tabular-nums">{formatRush(point.rating)}</div>
            <div className="text-[11px] text-muted-foreground">{formatRushDay(point.time)}</div>
        </div>
    )
}

function MarkedDay({ cx, cy, payload }: { cx?: number; cy?: number; payload?: RushHistoryPoint }) {
    if (!payload?.marked || cx == null || cy == null) return <g />
    return <circle cx={cx} cy={cy} r={4} fill={LINE} stroke="var(--card)" strokeWidth={2} data-rush-day={formatRushDay(payload.time)} />
}

export default function RushHistoryChart({ points }: { points: RushHistoryPoint[] }) {
    const first = points[0]
    const last = points[points.length - 1]
    const singleDay = first.time === last.time
    const label = singleDay
        ? `${formatRush(last.rating)} on ${formatRushDay(last.time)}`
        : `From ${formatRush(first.rating)} on ${formatRushDay(first.time)} to ${formatRush(last.rating)} on ${formatRushDay(last.time)}`

    return (
        <figure aria-label={label} className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke={GRID_STROKE} vertical={false} />
                    <XAxis
                        dataKey="time"
                        type="number"
                        scale="time"
                        domain={singleDay ? [first.time - DAY_MS, last.time + DAY_MS] : ['dataMin', 'dataMax']}
                        ticks={rushHistoryTicks(points)}
                        tickFormatter={time => formatRushTick(Number(time), points)}
                        tick={AXIS_TICK}
                        axisLine={{ stroke: AXIS_LINE }}
                        tickLine={false}
                        minTickGap={12}
                    />
                    <YAxis
                        domain={['auto', 'auto']}
                        allowDecimals={false}
                        tickFormatter={rating => formatRush(Number(rating))}
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        width={48}
                    />
                    <Tooltip content={<RatingTooltip />} cursor={{ stroke: AXIS_TICK.fill, strokeWidth: 1 }} isAnimationActive={false} />
                    <Line
                        type="linear"
                        dataKey="rating"
                        stroke={LINE}
                        strokeWidth={2}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        dot={<MarkedDay />}
                        activeDot={{ r: 4, fill: LINE, stroke: 'var(--card)', strokeWidth: 2 }}
                        isAnimationActive={false}
                    />
                </LineChart>
            </ResponsiveContainer>
        </figure>
    )
}
