import { useEffect, useRef, useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import logo from '@/app/assets/logo.webp'
import { NavLink } from '@/app/components/navigation/NavLink'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { useCopyFeedback } from '@/app/hooks/useCopyFeedback'
import { platformAuth } from '@/app/platform'
import type { SlideProps } from '../storyTypes'
import { rise } from '../visual/motion'
import type { CommunitySummaryCta, CommunitySummaryMain } from './communityStoryView'
import '../chapters/summary.css'
import './community.css'

const NOTICE_MS = 4000

function SummaryCard({ main }: { main: CommunitySummaryMain }) {
    return (
        <div className="story-card story-edge community-summary-card" data-community-card="">
            <span className="community-summary-brand">
                <img src={logo} alt="" draggable={false} />
                <span className="story-micro">UTBT Recap</span>
            </span>
            <span className="community-summary-year">{main.year}</span>
            <span className="story-micro">The year on UTBT</span>
            <dl className="community-summary-totals">
                {main.totals.map(total => (
                    <div key={total.key} className="community-summary-total">
                        <dt className="story-micro">{total.label}</dt>
                        <dd className="story-num" data-tone={total.tone}>{total.value}</dd>
                    </div>
                ))}
            </dl>
        </div>
    )
}

function CopyLink({ link }: { link: string }) {
    const [failed, setFailed] = useState(false)
    const timer = useRef<number | null>(null)
    const { copiedKey, copy } = useCopyFeedback(() => {
        setFailed(true)
        if (timer.current !== null) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setFailed(false), NOTICE_MS)
    })
    useEffect(() => () => {
        if (timer.current !== null) window.clearTimeout(timer.current)
    }, [])
    const copied = copiedKey === 'link'
    return (
        <>
            <button type="button" className="recap-summary-button" data-variant="solid" onClick={() => void copy('link', link)}>
                {copied ? <Check aria-hidden /> : <Link2 aria-hidden />}
                {copied ? 'Link copied' : 'Copy link'}
            </button>
            {failed && <p role="alert" className="recap-summary-notice">Couldn't copy the link. Try again.</p>}
        </>
    )
}

function YearSwitcher({ main }: { main: CommunitySummaryMain }) {
    const { navigate } = useNavigation()
    if (main.years.length === 0) return null
    return (
        <nav aria-label="Other years" className="recap-summary-group">
            <span className="story-micro">Other years</span>
            <div className="recap-summary-years">
                {main.years.map(({ year, current }) => current
                    ? (
                        <button key={year} type="button" className="recap-summary-year story-num" aria-current="page" disabled>
                            {year}
                        </button>
                    )
                    : (
                        <NavLink
                            key={year}
                            view="recap-year"
                            params={{ year }}
                            onActivate={() => navigate('recap-year', { year, source: 'switcher' })}
                            className="recap-summary-year story-num"
                        >
                            {year}
                        </NavLink>
                    ))}
            </div>
        </nav>
    )
}

function CtaButton({ cta, year }: { cta: CommunitySummaryCta; year: number }) {
    const { navigate } = useNavigation()
    const className = 'recap-summary-button recap-summary-cta'
    if (cta.kind === 'login') {
        return (
            <button type="button" className={className} onClick={() => void platformAuth.login()}>
                {cta.label}
            </button>
        )
    }
    return (
        <NavLink view="recap-year" params={{ year }} onActivate={() => navigate('recap-year', { year })} className={className}>
            {cta.label}
        </NavLink>
    )
}

export function CommunitySummarySlide({ slide }: SlideProps<CommunitySummaryMain>) {
    const main = slide.main
    return (
        <div className="recap-summary community-summary" data-summary="">
            <div className="recap-summary-stage" {...rise(2)}>
                <SummaryCard main={main} />
            </div>
            <div className="recap-summary-side" {...rise(3)}>
                <div className="recap-summary-group">
                    <div className="recap-summary-actions">
                        <CopyLink link={main.link} />
                    </div>
                </div>
                <YearSwitcher main={main} />
                {main.cta && <CtaButton cta={main.cta} year={main.year} />}
            </div>
        </div>
    )
}
