import { useState, type CSSProperties } from 'react'
import { Calendar, Flag } from 'lucide-react'
import { cn } from '@/lib/utils'
import { nextScreenshotStage, screenshotUrlFor, type ScreenshotStage } from '@/app/utils/mapScreenshots'
import type { SlideProps } from '../storyTypes'
import { rise } from '../visual/motion'
import type { CalendarDay, OpeningMain } from './openingView'
import './openingSlide.css'

const CELL = 15
const SQUARE = 12
const TOP = 18
const BAND = TOP + 7 * CELL + 8
const MAP_PREFIX = /^(CTF-BT-|CTF-)/i
const LEVELS = [0, 1, 2, 3, 4] as const

export function mapParts(map: string): { prefix: string; name: string } {
    const prefix = map.match(MAP_PREFIX)?.[0] ?? ''
    return { prefix: prefix.replace(/-$/, ''), name: map.slice(prefix.length) || map }
}

export function mapInitials(map: string): string {
    return mapParts(map).name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase()
}

function MapShot({ map }: { map: string }) {
    const [state, setState] = useState<{ map: string; stage: ScreenshotStage | 'none' }>({ map, stage: 'derived' })
    const stage = state.map === map ? state.stage : 'derived'
    if (stage === 'none' || stage === 'default') {
        return <span className="recap-opening-shot" data-placeholder={mapInitials(map)} aria-hidden />
    }
    return (
        <span className="recap-opening-shot">
            <img
                src={screenshotUrlFor(stage, map, 'card')}
                alt=""
                width={256}
                height={256}
                decoding="async"
                onError={() => setState({ map, stage: nextScreenshotStage(stage) })}
            />
        </span>
    )
}

function CalendarGrid({ main, split }: { main: OpeningMain; split: boolean }) {
    const { days, columns, months } = main.calendar
    const half = split ? Math.ceil(columns / 2) : columns
    const rows = Math.ceil(columns / half)
    const place = (day: CalendarDay) => ({
        x: (day.column % half) * CELL,
        y: Math.floor(day.column / half) * BAND + TOP + day.row * CELL,
    })
    return (
        <svg
            className={cn('recap-calendar', split ? 'story-portrait-only' : 'story-wide')}
            viewBox={`0 0 ${half * CELL} ${rows * BAND - 8}`}
            role="img"
            aria-label={main.unit === 'caps' ? 'Caps per day' : 'Hours played per day'}
        >
            {months.filter(month => month.column % half < half - 1).map(month => (
                <text key={month.label} x={(month.column % half) * CELL} y={Math.floor(month.column / half) * BAND + 11}>{month.label}</text>
            ))}
            {days.map(day => {
                const { x, y } = place(day)
                return (
                    <rect
                        key={day.date}
                        x={x}
                        y={y}
                        width={SQUARE}
                        height={SQUARE}
                        rx={3}
                        data-level={day.level}
                        data-first={day.first ? '' : undefined}
                        data-busiest={day.busiest ? '' : undefined}
                        style={{ '--g': day.column % half } as CSSProperties}
                    />
                )
            })}
        </svg>
    )
}

export function OpeningSlide({ slide }: SlideProps<OpeningMain>) {
    const main = slide.main
    const { prefix, name } = mapParts(main.firstCap.map)
    const busiest = main.calendar.days.some(day => day.busiest)
    return (
        <div className="story-body recap-opening">
            <div className="story-card story-edge recap-firstcap" {...rise(2)}>
                <MapShot map={main.firstCap.map} />
                <div className="recap-firstcap-text">
                    <span className="story-micro">{`First cap of ${main.year}`}</span>
                    <span className="recap-map-name">
                        {prefix && <span className="recap-map-prefix">{prefix}</span>}
                        <span className="recap-map-bare">{name}</span>
                    </span>
                    <span className="story-num recap-firstcap-time">{main.firstCap.time}</span>
                    {main.firstCap.more !== null && (
                        <span className="story-chip"><Flag aria-hidden size={13} />Then <b>{main.firstCap.more}</b> more</span>
                    )}
                </div>
            </div>
            <div className="story-card story-edge recap-calendar-card" {...rise(3)}>
                <div className="recap-calendar-head">
                    <span className="story-micro">{`Your ${main.year}, day by day`}</span>
                    <span className="story-chip"><Calendar aria-hidden size={13} /><b>{main.calendar.daysPlayed}</b> days played</span>
                </div>
                <CalendarGrid main={main} split={false} />
                <CalendarGrid main={main} split />
                <div className="recap-calendar-legend">
                    <span className="recap-legend-marks">
                        <span className="recap-legend-mark"><i data-first="" />First cap</span>
                        {busiest && <span className="recap-legend-mark"><i data-busiest="" />Busiest day</span>}
                    </span>
                    <span className="recap-legend-scale">Less</span>
                    {LEVELS.map(level => <i key={level} data-level={level} />)}
                    <span className="recap-legend-scale">More</span>
                </div>
            </div>
        </div>
    )
}
