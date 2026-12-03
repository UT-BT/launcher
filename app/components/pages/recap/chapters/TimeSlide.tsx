import { useId } from 'react'
import { TrendingUp } from 'lucide-react'
import type { SlideProps } from '../storyTypes'
import { DisplayNumber } from '../visual/DisplayNumber'
import { rise } from '../visual/motion'
import type { TimeMain } from './timeView'
import './timeSlide.css'

const WIDTH = 600
const HEIGHT = 210
const TOP = 16
const BOTTOM = 24
const GRID = [0, 0.5, 1]

function MonthLine({ main }: { main: TimeMain }) {
    const fill = `recap-time-fill-${useId().replace(/[^A-Za-z0-9]/g, '')}`
    const values = main.months
    const max = Math.max(...values) || 1
    const x = (month: number) => 10 + (month / Math.max(1, values.length - 1)) * (WIDTH - 20)
    const y = (hours: number) => TOP + (1 - hours / max) * (HEIGHT - TOP - BOTTOM)
    const points = values.map((hours, month) => [x(month), y(hours)] as const)
    const line = points.reduce((path, [px, py], index) => {
        if (index === 0) return `M${px},${py}`
        const [x0, y0] = points[index - 1]
        const cx = (x0 + px) / 2
        return `${path} C${cx},${y0} ${cx},${py} ${px},${py}`
    }, '')
    const area = `${line} L${points[points.length - 1][0]},${HEIGHT - BOTTOM} L${points[0][0]},${HEIGHT - BOTTOM} Z`
    const [peakX, peakY] = points[main.peak.month]
    return (
        <svg className="recap-time-line" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Hours per month">
            <defs>
                <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" className="recap-time-stop" stopOpacity={0.32} />
                    <stop offset="1" className="recap-time-stop" stopOpacity={0} />
                </linearGradient>
            </defs>
            {GRID.map(share => <line key={share} className="recap-time-grid" x1={0} x2={WIDTH} y1={y(max * share)} y2={y(max * share)} />)}
            <path className="recap-time-area" d={area} fill={`url(#${fill})`} />
            <path className="recap-time-path" d={line} />
            <circle className="recap-time-peak-ring" cx={peakX} cy={peakY} r={11} />
            <circle className="recap-time-peak" cx={peakX} cy={peakY} r={4.5} />
            {main.monthLabels.map((label, month) => (
                <text key={label} x={x(month)} y={HEIGHT - 4} textAnchor="middle">{label.charAt(0)}</text>
            ))}
        </svg>
    )
}

export function TimeSlide({ slide }: SlideProps<TimeMain>) {
    const main = slide.main
    return (
        <div className="story-body">
            <div className="story-col">
                <DisplayNumber value={main.hours} unit="Hours" rise={2} />
                {(main.standing || main.previous) && (
                    <div className="story-chips" {...rise(3)}>
                        {main.standing && <span className="story-chip"><TrendingUp aria-hidden size={13} />{main.standing}</span>}
                        {main.previous && <span className="story-chip">{main.previous.year} <b>{main.previous.hours}</b></span>}
                    </div>
                )}
            </div>
            <div className="story-card story-edge recap-time-chart" {...rise(3)}>
                <div className="recap-time-head">
                    <span className="story-micro">Hours by month</span>
                    <span className="story-chip">{main.peak.label} <b>{main.peak.hours}</b></span>
                </div>
                <MonthLine main={main} />
            </div>
        </div>
    )
}
