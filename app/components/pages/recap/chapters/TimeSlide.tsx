import { useId, type CSSProperties } from 'react'
import { TrendingUp } from 'lucide-react'
import type { SlideProps } from '../storyTypes'
import { DisplayNumber } from '../visual/DisplayNumber'
import { rise } from '../visual/motion'
import type { TimeMain } from './timeView'
import './timeSlide.css'

const WIDTH = 600
const HEIGHT = 260
const TOP = 34
const BOTTOM = 30

function MonthLine({ main }: { main: TimeMain }) {
    const id = useId().replace(/[^A-Za-z0-9]/g, '')
    const values = main.months
    const max = Math.max(...values) || 1
    const x = (month: number) => 12 + (month / Math.max(1, values.length - 1)) * (WIDTH - 24)
    const y = (hours: number) => TOP + (1 - hours / max) * (HEIGHT - TOP - BOTTOM)
    const points = values.map((hours, month) => [x(month), y(hours)] as const)
    const line = points.reduce((path, [px, py], index) => {
        if (index === 0) return `M${px},${py}`
        const [x0, y0] = points[index - 1]
        const cx = (x0 + px) / 2
        return `${path} C${cx},${y0} ${cx},${py} ${px},${py}`
    }, '')
    const floor = HEIGHT - BOTTOM
    const area = `${line} L${points[points.length - 1][0]},${floor} L${points[0][0]},${floor} Z`
    const [peakX, peakY] = points[main.peak.month]
    const sticker = { left: `${(peakX / WIDTH) * 100}%`, top: `${(peakY / HEIGHT) * 100}%` } as CSSProperties
    return (
        <div className="recap-time-plot">
            <svg className="recap-time-line" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Hours per month">
                <defs>
                    <clipPath id={`wipe-${id}`}>
                        <rect className="recap-time-wipe" x={0} y={0} width={WIDTH} height={HEIGHT} />
                    </clipPath>
                </defs>
                <g clipPath={`url(#wipe-${id})`}>
                    <path className="recap-time-area" d={area} />
                    <path className="recap-time-path" d={line} />
                </g>
                <line className="recap-time-floor" x1={0} x2={WIDTH} y1={floor} y2={floor} />
                <circle className="recap-time-peak" cx={peakX} cy={peakY} r={8} />
                {main.monthLabels.map((label, month) => (
                    <text key={label} x={x(month)} y={HEIGHT - 6} textAnchor="middle" data-peak={month === main.peak.month ? '' : undefined}>{label.charAt(0)}</text>
                ))}
            </svg>
            <span className="recap-time-sticker" style={sticker}>
                {main.peak.label} <b>{main.peak.hours}</b>
            </span>
        </div>
    )
}

export function TimeSlide({ slide }: SlideProps<TimeMain>) {
    const main = slide.main
    return (
        <div className="story-body recap-time">
            <div className="story-col">
                <DisplayNumber value={main.hours} unit="hours" rise={2} />
                {(main.standing || main.previous) && (
                    <div className="story-chips" {...rise(3)}>
                        {main.standing && <span className="story-chip"><TrendingUp aria-hidden size={14} />{main.standing}</span>}
                        {main.previous && <span className="story-chip">{main.previous.year}: <b>{main.previous.hours}</b></span>}
                    </div>
                )}
            </div>
            <div className="recap-time-chart" {...rise(3)}>
                <span className="story-micro">Hours by Month</span>
                <MonthLine main={main} />
            </div>
        </div>
    )
}
