import type { CSSProperties } from 'react'
import type { SlideProps } from '../storyTypes'
import { RISE_ORDER, rise } from '../visual/motion'
import type { CommunityDayMain, CommunityMonth } from './communityStoryView'
import './community.css'

function bar(share: number): CSSProperties {
    return { '--share': share } as CSSProperties
}

function MonthColumn({ month, busiest }: { month: CommunityMonth; busiest: string | null }) {
    return (
        <li className="community-month" data-month={month.label} data-busiest={month.busiest ? '' : undefined}>
            <span className="community-month-bars">
                {month.busiest && busiest && <span className="community-month-mark story-num" data-busiest-day="">{busiest}</span>}
                {month.hoursShare !== null && <span className="community-bar" data-tone="playtime" style={bar(month.hoursShare)} />}
                <span className="community-bar" data-tone="caps" style={bar(month.capsShare)} />
            </span>
            <span className="community-month-label">{month.label}</span>
        </li>
    )
}

export function CommunityDaySlide({ slide }: SlideProps<CommunityDayMain>) {
    const { months, hours, busiest } = slide.main
    return (
        <div className="story-card story-edge community-chart" data-community-months="" {...rise(RISE_ORDER.main)}>
            <span className="community-legend">
                {hours && <span className="story-micro" data-tone="playtime">Hours</span>}
                <span className="story-micro" data-tone="caps">Caps</span>
                <span className="story-micro community-legend-utc">By UTC month</span>
            </span>
            <ol className="community-months">
                {months.map(month => <MonthColumn key={month.label} month={month} busiest={busiest} />)}
            </ol>
        </div>
    )
}
