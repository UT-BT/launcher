import { useSyncExternalStore } from 'react'
import { Gift, X } from 'lucide-react'
import { NavLink } from '@/app/components/navigation/NavLink'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { useRecapStatus } from './RecapStatusProvider'
import { dismissRecapBanner, isRecapBannerDismissed, subscribeRecapBanner } from './recapSeen'
import { recapEntryCopy, recapEntryTarget } from './recapEntryCopy'

export function RecapBanner() {
    const { status } = useRecapStatus()
    const { navigate } = useNavigation()
    const year = status?.featured?.year ?? null
    const dismissed = useSyncExternalStore(
        subscribeRecapBanner,
        () => year === null || isRecapBannerDismissed(year),
        () => true,
    )

    if (year === null || dismissed) return null

    const copy = recapEntryCopy(status, year)
    const target = recapEntryTarget(year, 'banner')

    return (
        <div
            data-recap-banner=""
            className="flex items-center gap-2.5 rounded-lg border border-hairline/10 bg-card/30 pl-3 text-sm text-muted-foreground"
        >
            <Gift aria-hidden className="size-4 shrink-0" />
            <p className="min-w-0 flex-1 py-2.5 leading-5">
                <span className="font-medium text-foreground">{copy.title}</span>
                <span aria-hidden="true"> · </span>
                {copy.line}
            </p>
            <NavLink
                view={target.view}
                params={target.params}
                onActivate={() => navigate(target.view, target.params)}
                ariaLabel={copy.open}
                className="flex min-h-11 shrink-0 items-center rounded-lg px-3 font-medium text-accent-300 underline-offset-2 hover:text-accent-200 hover:underline active:text-accent-200 cursor-pointer"
            >
                Open
            </NavLink>
            <button
                type="button"
                aria-label="Dismiss the Recap banner"
                onClick={() => dismissRecapBanner(year)}
                className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-hairline/10 active:bg-hairline/10 cursor-pointer"
            >
                <X aria-hidden className="size-4" />
            </button>
        </div>
    )
}
