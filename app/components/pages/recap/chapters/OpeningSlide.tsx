import { useState, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { nextScreenshotStage, screenshotUrlFor, type ScreenshotStage } from '@/app/utils/mapScreenshots'
import type { SlideProps } from '../storyTypes'
import { rise } from '../visual/motion'
import type { CalendarDay, OpeningMain } from './openingView'
import './openingSlide.css'

const CELL = 16
const SQUARE = 13
const TOP = 22
const BAND_GAP = 14
const MAP_PREFIX = /^(CTF-BT-|CTF-)/i
const LEVELS = [0, 1, 2, 3, 4] as const

export function mapParts(map: string): { prefix: string; name: string } {
    const prefix = map.match(MAP_PREFIX)?.[0] ?? ''
    return { prefix: prefix.replace(/-$/, ''), name: map.slice(prefix.length) || map }
}

export function mapInitials(map: string): string {
    return mapParts(map).name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase()
}

function MapThumb({ map }: { map: string }) {
    const [state, setState] = useState<{ map: string; stage: ScreenshotStage | 'none' }>({ map, stage: 'derived' })
    const stage = state.map === map ? state.stage : 'derived'
    if (stage === 'none' || stage === 'default') return null
    return (
        <span className="recap-firstcap-shot">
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

function shortDate(iso: string): string {
    const date = new Date(`${iso}T12:00:00Z`)
    if (Number.isNaN(date.getTime())) return iso
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

const PIN_EDGE = 0.12

function pinLabel(kind: 'first' | 'busiest'): string {
    return kind === 'first' ? 'First Cap' : 'Busiest Day'
}

function Pin({ day, kind, x, y, width, height }: { day: CalendarDay; kind: 'first' | 'busiest'; x: number; y: number; width: number; height: number }) {
    const share = (x + SQUARE / 2) / width
    const style = { left: `${share * 100}%`, height: `${(y / height) * 100}%` } as CSSProperties
    const edge = share < PIN_EDGE ? 'start' : share > 1 - PIN_EDGE ? 'end' : undefined
    return (
        <span className="recap-cal-pin" data-kind={kind} data-edge={edge} style={style}>
            <span className="recap-cal-pin-label">
                {pinLabel(kind)} <b>{shortDate(day.date)}</b>
            </span>
        </span>
    )
}

function PinKey({ day, kind }: { day: CalendarDay; kind: 'first' | 'busiest' }) {
    return (
        <span className="recap-cal-key" data-kind={kind}>
            <i />
            {pinLabel(kind)} <b>{shortDate(day.date)}</b>
        </span>
    )
}

function CalendarGrid({ main, split }: { main: OpeningMain; split: boolean }) {
    const { days, columns, months } = main.calendar
    const half = split ? Math.ceil(columns / 2) : columns
    const rows = Math.ceil(columns / half)
    const band = TOP + 7 * CELL + BAND_GAP
    const width = half * CELL
    const height = rows * band - BAND_GAP
    const place = (day: CalendarDay) => ({
        x: (day.column % half) * CELL,
        y: Math.floor(day.column / half) * band + TOP + day.row * CELL,
    })
    const first = days.find(day => day.first)
    const busiest = days.find(day => day.busiest && !day.first)
    return (
        <div className={cn('recap-cal', split ? 'story-portrait-only' : 'story-wide')} data-split={split ? '' : undefined}>
            <div className="recap-cal-plot">
                <svg
                    className="recap-calendar"
                    viewBox={`0 0 ${width} ${height}`}
                    role="img"
                    aria-label={main.unit === 'caps' ? 'Caps per day' : 'Hours played per day'}
                >
                    {months.filter(month => month.column % half < half - 1).map(month => (
                        <text key={month.label} x={(month.column % half) * CELL} y={Math.floor(month.column / half) * band + 13}>{month.label}</text>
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
                                rx={3.5}
                                data-level={day.level}
                                data-first={day.first ? '' : undefined}
                                data-busiest={day.busiest ? '' : undefined}
                                style={{ '--g': day.column % half } as CSSProperties}
                            />
                        )
                    })}
                </svg>
                {!split && first && <Pin day={first} kind="first" {...place(first)} width={width} height={height} />}
                {!split && busiest && <Pin day={busiest} kind="busiest" {...place(busiest)} width={width} height={height} />}
            </div>
            {split && (first || busiest) && (
                <div className="recap-cal-keys">
                    {first && <PinKey day={first} kind="first" />}
                    {busiest && <PinKey day={busiest} kind="busiest" />}
                </div>
            )}
        </div>
    )
}

export function OpeningSlide({ slide }: SlideProps<OpeningMain>) {
    const main = slide.main
    const { name } = mapParts(main.firstCap.map)
    return (
        <div className="recap-opening">
            <div className="recap-opening-top" {...rise(2)}>
                <div className="recap-firstcap">
                    <MapThumb map={main.firstCap.map} />
                    <div className="recap-firstcap-text">
                        <span className="story-micro">{`First Cap of ${main.year}`}</span>
                        <span className="recap-firstcap-line">
                            <span className="recap-map-bare">{name}</span>
                            <span className="story-num recap-firstcap-time">{main.firstCap.time}</span>
                        </span>
                        {main.firstCap.more !== null && (
                            <span className="recap-firstcap-more">… followed by <b>{main.firstCap.more}</b> more</span>
                        )}
                    </div>
                </div>
                <div className="recap-calendar-legend story-wide" aria-hidden>
                    <span>Less</span>
                    {LEVELS.map(level => <i key={level} data-level={level} />)}
                    <span>More</span>
                </div>
            </div>
            <div className="recap-opening-cal" {...rise(3)}>
                <CalendarGrid main={main} split={false} />
                <CalendarGrid main={main} split />
            </div>
        </div>
    )
}
