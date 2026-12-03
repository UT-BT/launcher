import { useCallback, useEffect, useRef, useState } from 'react'
import { BarChart3, Check, Download, Link2 } from 'lucide-react'
import { NavLink } from '@/app/components/navigation/NavLink'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { saveBlobAsFile } from '@/app/components/pages/events/stream/panels/kit/kitFetch'
import { writeRecapHidden } from '@/app/components/recap/profileRecap'
import { useRecapStatus } from '@/app/components/recap/RecapStatusProvider'
import { useActiveStoryTracker } from '@/app/components/recap/tracker/useStoryTracker'
import { Switch } from '@/app/components/ui/switch'
import { useCopyFeedback } from '@/app/hooks/useCopyFeedback'
import { platformAuth } from '@/app/platform'
import type { SlideProps } from '../storyTypes'
import { rise } from '../visual/motion'
import { loadSummaryCard, useSummaryCardImage } from './summaryCard'
import { SUMMARY_CARD_FORMATS, type SummaryCardFormat, type SummaryCta, type SummaryMain, type SummarySelf } from './summaryView'
import './summary.css'

const NOTICE_MS = 4000

const FORMAT_LABELS: Readonly<Record<SummaryCardFormat, { name: string; ratio: string }>> = {
    story: { name: 'Story', ratio: '9:16' },
    square: { name: 'Square', ratio: '1:1' },
}

type Notify = (text: string) => void

function useNotice(): [string | null, Notify] {
    const [notice, setNotice] = useState<string | null>(null)
    const timer = useRef<number | null>(null)
    useEffect(() => () => {
        if (timer.current !== null) window.clearTimeout(timer.current)
    }, [])
    const notify = useCallback((text: string) => {
        setNotice(text)
        if (timer.current !== null) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setNotice(null), NOTICE_MS)
    }, [])
    return [notice, notify]
}

function SummaryCard({ main, format }: { main: SummaryMain; format: SummaryCardFormat }) {
    const image = useSummaryCardImage(main.cards[format])
    return (
        <figure className="story-card recap-summary-card" data-summary-card={format} data-state={image.src ? 'ready' : image.failed ? 'failed' : 'loading'}>
            {image.src
                ? <img src={image.src} alt={`${main.alias}'s UTBT Recap ${main.year} card`} draggable={false} />
                : <figcaption className="story-micro">{image.failed ? "The card couldn't load." : 'Drawing your card…'}</figcaption>}
        </figure>
    )
}

function FormatPicker({ format, onChange }: { format: SummaryCardFormat; onChange: (format: SummaryCardFormat) => void }) {
    return (
        <div role="radiogroup" aria-label="Image shape" className="recap-summary-formats">
            {SUMMARY_CARD_FORMATS.map(option => (
                <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={option === format}
                    className="recap-summary-format"
                    onClick={() => onChange(option)}
                >
                    {FORMAT_LABELS[option].name}
                    <span className="story-num">{FORMAT_LABELS[option].ratio}</span>
                </button>
            ))}
        </div>
    )
}

function SummaryActions({ main, format, notify }: { main: SummaryMain; format: SummaryCardFormat; notify: Notify }) {
    const tracker = useActiveStoryTracker()
    const [saving, setSaving] = useState(false)
    const copyFailed = useRef(false)
    const { copiedKey, copy } = useCopyFeedback(() => {
        copyFailed.current = true
    })

    const save = async () => {
        setSaving(true)
        try {
            saveBlobAsFile(main.files[format], await loadSummaryCard(main.cards[format]))
            tracker.download()
        } catch {
            notify("Couldn't save the image. Try again.")
        } finally {
            setSaving(false)
        }
    }

    const copyLink = async () => {
        copyFailed.current = false
        await copy('link', main.link)
        if (copyFailed.current) notify("Couldn't copy the link. Try again.")
        else tracker.copy()
    }

    return (
        <div className="recap-summary-actions">
            <button type="button" className="recap-summary-button" data-variant="solid" disabled={saving} onClick={() => void save()}>
                <Download aria-hidden />
                {saving ? 'Saving…' : 'Save Image'}
            </button>
            <button type="button" className="recap-summary-button" onClick={() => void copyLink()}>
                {copiedKey === 'link' ? <Check aria-hidden /> : <Link2 aria-hidden />}
                {copiedKey === 'link' ? 'Link Copied' : 'Copy Link'}
            </button>
        </div>
    )
}

function YearSwitcher({ main }: { main: SummaryMain }) {
    const { navigate } = useNavigation()
    if (main.years.length === 0) return null
    return (
        <nav aria-label="Other years" className="recap-summary-group">
            <span className="story-micro">Other Years</span>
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
                            view="recap-player"
                            params={{ year, playerId: main.playerId }}
                            onActivate={() => navigate('recap-player', { year, playerId: main.playerId, source: 'switcher' })}
                            className="recap-summary-year story-num"
                        >
                            {year}
                        </NavLink>
                    ))}
            </div>
        </nav>
    )
}

function SelfExtras({ self, notify }: { self: SummarySelf; notify: Notify }) {
    const { status, setMeHidden } = useRecapStatus()
    const { navigate } = useNavigation()
    const [pending, setPending] = useState<boolean | null>(null)
    const [saved, setSaved] = useState<boolean | null>(null)
    const hidden = pending ?? saved ?? status?.me?.hidden ?? self.hidden

    const toggle = async (next: boolean) => {
        setPending(next)
        try {
            const profile = await platformAuth.getProfile()
            if (!profile) throw new Error('signed out')
            const stored = await writeRecapHidden(profile.accessToken, next)
            setSaved(stored)
            setMeHidden(stored)
        } catch {
            notify("Couldn't save your Recap setting. Try again.")
        } finally {
            setPending(null)
        }
    }

    return (
        <div className="recap-summary-group" data-summary-self="">
            {(self.views || hidden) && (
                <div className="recap-summary-meta">
                    {self.views && <span className="story-micro" data-summary-views="">{self.views}</span>}
                    {hidden && <span className="story-chip" data-summary-hidden="">Hidden From Others</span>}
                </div>
            )}
            <label className="recap-summary-toggle">
                <span>Hide From Others</span>
                <Switch checked={hidden} disabled={pending !== null} onCheckedChange={next => void toggle(next)} />
            </label>
            {status?.owner && (
                <NavLink
                    view="admin"
                    params={{ adminPage: 'recap' }}
                    onActivate={() => navigate('admin', { adminPage: 'recap' })}
                    className="recap-summary-link"
                >
                    <BarChart3 aria-hidden />
                    Recap Views
                </NavLink>
            )}
        </div>
    )
}

function SummaryCtaButton({ cta, year }: { cta: SummaryCta; year: number }) {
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

export function SummarySlide({ slide }: SlideProps<SummaryMain>) {
    const main = slide.main
    const [format, setFormat] = useState<SummaryCardFormat>('story')
    const [notice, notify] = useNotice()

    return (
        <div className="recap-summary" data-summary="">
            <div className="recap-summary-stage" {...rise(2)}>
                <SummaryCard main={main} format={format} />
            </div>
            <div className="recap-summary-side" {...rise(3)}>
                <div className="recap-summary-group">
                    <FormatPicker format={format} onChange={setFormat} />
                    <SummaryActions main={main} format={format} notify={notify} />
                </div>
                <YearSwitcher main={main} />
                {main.self
                    ? <SelfExtras self={main.self} notify={notify} />
                    : main.cta && <SummaryCtaButton cta={main.cta} year={main.year} />}
            </div>
            {notice && <p role="alert" className="recap-summary-notice">{notice}</p>}
        </div>
    )
}
