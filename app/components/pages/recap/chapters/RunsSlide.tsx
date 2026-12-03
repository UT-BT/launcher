import type { CSSProperties } from 'react'
import { formatCount } from '../storyFormat'
import type { SlideProps } from '../storyTypes'
import { DisplayNumber } from '../visual/DisplayNumber'
import { RISE_ORDER, rise } from '../visual/motion'
import type { RunsMain, RunsMonth } from './runsView'
import './runs.css'

const CHART = { width: 600, height: 200, top: 22, bottom: 22 } as const

function MonthBars({ months }: { months: RunsMonth[] }) {
    const max = Math.max(1, ...months.map(month => month.caps))
    const slot = CHART.width / months.length
    const barWidth = slot * 0.62
    const floor = CHART.height - CHART.bottom
    return (
        <svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} role="img" aria-label="Caps by month">
            <line className="story-runs-axis" x1={0} x2={CHART.width} y1={floor} y2={floor} />
            {months.map((month, index) => {
                const height = Math.max(2, (floor - CHART.top) * month.caps / max)
                const x = index * slot + (slot - barWidth) / 2
                const y = floor - height
                return (
                    <g key={index}>
                        <rect
                            className="story-runs-bar"
                            data-peak={month.peak ? '' : undefined}
                            x={x}
                            y={y}
                            width={barWidth}
                            height={height}
                            rx={4}
                            style={{ '--bar': index } as CSSProperties}
                        />
                        {month.peak && (
                            <text className="story-runs-peak-value" x={x + barWidth / 2} y={y - 7} textAnchor="middle">{formatCount(month.caps)}</text>
                        )}
                        <text x={x + barWidth / 2} y={CHART.height - 4} textAnchor="middle">{month.label}</text>
                    </g>
                )
            })}
        </svg>
    )
}

export function RunsSlide({ slide }: SlideProps<RunsMain>) {
    const main = slide.main
    const chips = [main.standing, main.pbsSet, main.streak].filter((chip): chip is string => chip !== null)
    return (
        <div className="story-body">
            <div className="story-col">
                <DisplayNumber value={main.caps} unit={main.unitLabel} rise={RISE_ORDER.main} />
                {chips.length > 0 && (
                    <div className="story-chips" {...rise(RISE_ORDER.main + 1)}>
                        {chips.map(chip => <span key={chip} className="story-chip">{chip}</span>)}
                    </div>
                )}
                <div className="story-runs-split" {...rise(RISE_ORDER.main + 2)}>
                    <div className="story-runs-split-bar">
                        <i style={{ '--share': main.split.solo } as CSSProperties} />
                        <i style={{ '--share': main.split.team } as CSSProperties} />
                    </div>
                    <div className="story-runs-split-legend">
                        <span><b className="story-num">{main.split.soloLabel}</b>solo</span>
                        <span><b className="story-num">{main.split.teamLabel}</b>team</span>
                    </div>
                </div>
            </div>
            <div className="story-card story-edge story-runs-chart" {...rise(RISE_ORDER.main + 1)}>
                <header>
                    <span className="story-micro">Caps by month</span>
                    <span className="story-chip">{main.peak.month} <b className="story-num">{main.peak.caps}</b></span>
                </header>
                <MonthBars months={main.months} />
            </div>
        </div>
    )
}
