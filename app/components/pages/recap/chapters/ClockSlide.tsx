import type { CSSProperties } from 'react'
import { Globe } from 'lucide-react'
import type { SlideProps } from '../storyTypes'
import { rise } from '../visual/motion'
import type { ClockMain } from './clockView'
import './clockSlide.css'

const CENTRE = 150
const INNER = 58
const OUTER = 128
const STEP = 15
const TICKS = [0, 6, 12, 18]
const BAR_WIDTH = 600
const BAR_HEIGHT = 240
const BAR_TOP = 10
const BAR_BOTTOM = 30

function polar(angle: number, radius: number): string {
    const radians = ((angle - 90) * Math.PI) / 180
    return `${(CENTRE + radius * Math.cos(radians)).toFixed(2)},${(CENTRE + radius * Math.sin(radians)).toFixed(2)}`
}

function RadialClock({ main }: { main: ClockMain }) {
    const max = Math.max(...main.hours) || 1
    return (
        <svg className="recap-clock-dial" viewBox="0 0 300 300" role="img" aria-label="Hours played by hour of day">
            <circle className="recap-clock-guide" cx={CENTRE} cy={CENTRE} r={OUTER} />
            <circle className="recap-clock-guide" cx={CENTRE} cy={CENTRE} r={INNER - 6} />
            {main.hours.map((hours, hour) => {
                const radius = INNER + Math.max(3, ((OUTER - INNER) * hours) / max)
                const from = hour * STEP + 2
                const to = (hour + 1) * STEP - 2
                const d = `M${polar(from, INNER)} A${INNER},${INNER} 0 0 1 ${polar(to, INNER)} L${polar(to, radius)} A${radius},${radius} 0 0 0 ${polar(from, radius)} Z`
                return (
                    <path
                        key={hour}
                        className="recap-clock-wedge"
                        data-peak={hour === main.peakHour ? '' : undefined}
                        style={{ '--g': hour } as CSSProperties}
                        d={d}
                    />
                )
            })}
            {TICKS.map(hour => {
                const [x, y] = polar(hour * STEP, OUTER + 16).split(',')
                return <text key={hour} x={x} y={y} textAnchor="middle" dominantBaseline="middle">{String(hour).padStart(2, '0')}</text>
            })}
            <text className="recap-clock-value" x={CENTRE} y={CENTRE + 9} textAnchor="middle">{main.peakLabel}</text>
            <text className="recap-clock-caption" x={CENTRE} y={CENTRE + 30} textAnchor="middle">Peak Hour</text>
        </svg>
    )
}

function WeekdayBars({ main }: { main: ClockMain }) {
    const max = Math.max(...main.weekday) || 1
    const slot = BAR_WIDTH / main.weekday.length
    const width = slot * 0.62
    const bestX = main.bestWeekday.day * slot + slot / 2
    const bestTop = BAR_HEIGHT - BAR_BOTTOM - Math.max(2, ((BAR_HEIGHT - BAR_TOP - BAR_BOTTOM) * main.weekday[main.bestWeekday.day]) / max)
    const sticker = { left: `${(bestX / BAR_WIDTH) * 100}%`, top: `${(bestTop / BAR_HEIGHT) * 100}%` } as CSSProperties
    const last = main.weekday.length - 1
    const edge = main.bestWeekday.day === 0 ? 'start' : main.bestWeekday.day === last ? 'end' : undefined
    return (
        <div className="recap-clock-plot">
            <svg className="recap-clock-bars" viewBox={`0 0 ${BAR_WIDTH} ${BAR_HEIGHT}`} role="img" aria-label="Hours by weekday">
                <line className="recap-clock-baseline" x1={0} x2={BAR_WIDTH} y1={BAR_HEIGHT - BAR_BOTTOM} y2={BAR_HEIGHT - BAR_BOTTOM} />
                {main.weekday.map((hours, day) => {
                    const height = Math.max(2, ((BAR_HEIGHT - BAR_TOP - BAR_BOTTOM) * hours) / max)
                    const x = day * slot + (slot - width) / 2
                    const top = BAR_HEIGHT - BAR_BOTTOM - height
                    const best = day === main.bestWeekday.day
                    return (
                        <g key={main.weekdayLabels[day]}>
                            <rect
                                className="recap-clock-bar"
                                data-peak={best ? '' : undefined}
                                style={{ '--g': day } as CSSProperties}
                                x={x}
                                y={top}
                                width={width}
                                height={height}
                                rx={10}
                            />
                            <text x={x + width / 2} y={BAR_HEIGHT - 2} textAnchor="middle" data-peak={best ? '' : undefined}>{main.weekdayLabels[day]}</text>
                        </g>
                    )
                })}
            </svg>
            <span className="recap-clock-sticker" style={sticker} data-edge={edge}>{main.bestWeekday.name} <b>{main.bestWeekday.hours}</b></span>
        </div>
    )
}

export function ClockSlide({ slide }: SlideProps<ClockMain>) {
    const main = slide.main
    return (
        <div className="recap-clock">
            <div className="story-body recap-clock-body">
                <div className="recap-clock-dialwrap" {...rise(2)}>
                    <RadialClock main={main} />
                </div>
                <div className="recap-clock-chart" {...rise(3)}>
                    <span className="story-micro">Hours by Weekday</span>
                    <WeekdayBars main={main} />
                    <span className="story-micro recap-clock-zone"><Globe aria-hidden size={13} />{main.zone}</span>
                </div>
            </div>
        </div>
    )
}
