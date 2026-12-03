import type { CSSProperties } from 'react'
import { Globe } from 'lucide-react'
import type { SlideProps } from '../storyTypes'
import { rise } from '../visual/motion'
import type { ClockMain } from './clockView'
import './clockSlide.css'

const CENTRE = 130
const INNER = 50
const OUTER = 112
const STEP = 15
const TICKS = [0, 6, 12, 18]
const BAR_WIDTH = 600
const BAR_HEIGHT = 200
const BAR_TOP = 22
const BAR_BOTTOM = 22

function polar(angle: number, radius: number): string {
    const radians = ((angle - 90) * Math.PI) / 180
    return `${(CENTRE + radius * Math.cos(radians)).toFixed(2)},${(CENTRE + radius * Math.sin(radians)).toFixed(2)}`
}

function RadialClock({ main }: { main: ClockMain }) {
    const max = Math.max(...main.hours) || 1
    return (
        <svg className="recap-clock-dial" viewBox="0 0 260 260" role="img" aria-label="Hours played by hour of day">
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
                const [x, y] = polar(hour * STEP, OUTER + 13).split(',')
                return <text key={hour} x={x} y={y} textAnchor="middle" dominantBaseline="middle">{String(hour).padStart(2, '0')}</text>
            })}
            <text className="recap-clock-value" x={CENTRE} y={CENTRE + 6} textAnchor="middle">{main.peakLabel}</text>
            <text className="recap-clock-caption" x={CENTRE} y={CENTRE + 22} textAnchor="middle">PEAK</text>
        </svg>
    )
}

function WeekdayBars({ main }: { main: ClockMain }) {
    const max = Math.max(...main.weekday) || 1
    const slot = BAR_WIDTH / main.weekday.length
    const width = slot * 0.62
    return (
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
                            rx={4}
                        />
                        <text x={x + width / 2} y={BAR_HEIGHT - 4} textAnchor="middle">{main.weekdayLabels[day]}</text>
                    </g>
                )
            })}
        </svg>
    )
}

export function ClockSlide({ slide }: SlideProps<ClockMain>) {
    const main = slide.main
    return (
        <div className="recap-clock">
            <span className="story-micro recap-clock-zone" {...rise(2)}><Globe aria-hidden size={12} />{main.zone}</span>
            <div className="story-body recap-clock-body">
                <div className="story-card story-edge recap-clock-card" {...rise(2)}>
                    <RadialClock main={main} />
                </div>
                <div className="story-card story-edge recap-clock-chart" {...rise(3)}>
                    <div className="recap-clock-head">
                        <span className="story-micro">Hours by weekday</span>
                        <span className="story-chip">{main.bestWeekday.name} <b>{main.bestWeekday.hours}</b></span>
                    </div>
                    <WeekdayBars main={main} />
                </div>
            </div>
        </div>
    )
}
