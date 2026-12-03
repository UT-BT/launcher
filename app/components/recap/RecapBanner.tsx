import { useSyncExternalStore } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { useBroadcastFonts } from '@/app/components/broadcast/broadcastFonts'
import { NavLink } from '@/app/components/navigation/NavLink'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { useRecapStatus } from './RecapStatusProvider'
import { dismissRecapBanner, isRecapBannerDismissed, subscribeRecapBanner } from './recapSeen'
import { recapEntryCopy, recapEntryTarget } from './recapEntryCopy'
import './recapBanner.css'

export function RecapBanner() {
    const { status } = useRecapStatus()
    const { navigate } = useNavigation()
    useBroadcastFonts()
    const year = status?.featured?.year ?? null
    const dismissed = useSyncExternalStore(
        subscribeRecapBanner,
        () => year === null || isRecapBannerDismissed(year),
        () => true,
    )

    if (year === null || dismissed) return null

    const copy = recapEntryCopy(status, year)
    const target = recapEntryTarget('banner')

    return (
        <section data-recap-banner="" className="recap-banner" aria-label={copy.title}>
            <span className="recap-banner-art" aria-hidden>
                <span className="recap-banner-circle" />
                <span className="recap-banner-ring" />
                <span className="recap-banner-grain" />
            </span>
            <div className="recap-banner-body">
                <span className="recap-banner-kicker">UTBT Recap</span>
                <h2 className="recap-banner-title">{copy.title}</h2>
                <p className="recap-banner-line">{copy.line}</p>
                <NavLink
                    view={target.view}
                    params={target.params}
                    onActivate={() => navigate(target.view, target.params)}
                    ariaLabel={copy.open}
                    className="recap-banner-cta"
                >
                    {copy.open}
                    <ArrowRight aria-hidden className="size-4" />
                </NavLink>
            </div>
            <span className="recap-banner-year" aria-hidden>{year}</span>
            <button
                type="button"
                aria-label="Dismiss the Recap banner"
                onClick={() => dismissRecapBanner(year)}
                className="recap-banner-close"
            >
                <X aria-hidden className="size-4" />
            </button>
        </section>
    )
}
