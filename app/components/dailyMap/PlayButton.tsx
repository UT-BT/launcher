import { lazy, useId, useMemo, useState, type ReactNode } from 'react'
import { MapPin, Play } from 'lucide-react'
import { Button } from '@/app/components/ui/button'
import { LazyModalGate } from '@/app/components/shared/LazyModalGate'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import { capabilities } from '@/app/platform'
import type { UserProfile } from '@/app/utils/api'
import type { DailyMapDay } from '@/app/utils/dailyMapApi'
import { DAILY_PLAY_LINES, dailyMapPartner, playButton } from '@/app/utils/dailyMapPlay'
import { SYNC_MODE_OFF } from '@/app/utils/syncMe'
import { SYNC_ME_IDLE_REFRESH_MS } from '@/app/utils/syncMeStore'
import type { DailyMapPlayRequest } from './DailyMapPlayModal'
import { useInstallationStatus } from './useInstallationStatus'
import { useListedServers } from './useListedServers'

const DailyMapPlayModal = lazy(() => import('./DailyMapPlayModal'))

export interface PlayButtonProps {
    day: DailyMapDay
    userProfile: UserProfile | undefined
}

export function PlayButton({ day, userProfile }: PlayButtonProps): ReactNode {
    if (!capabilities.game || day.state !== 'live') return null
    return (
        <DesktopPlayButton
            mapName={day.map.name}
            accessToken={userProfile?.accessToken || null}
            selfId={userProfile?.id != null ? String(userProfile.id) : null}
        />
    )
}

interface DesktopPlayButtonProps {
    mapName: string
    accessToken: string | null
    selfId: string | null
}

function DesktopPlayButton({ mapName, accessToken, selfId }: DesktopPlayButtonProps) {
    const reasonId = useId()
    const installation = useInstallationStatus()
    const sync = useSyncMe(accessToken, { refreshMs: SYNC_ME_IDLE_REFRESH_MS })
    const canLink = installation === 'valid' && sync.data !== null && sync.data.mode !== SYNC_MODE_OFF
    const { servers, settled } = useListedServers(canLink, SYNC_ME_IDLE_REFRESH_MS)
    const partnerChecked = sync.loaded && (!canLink || settled)
    const partner = useMemo(() => dailyMapPartner(servers, sync.data, { selfId, mapName }), [servers, sync.data, selfId, mapName])
    const button = playButton({ signedIn: accessToken !== null, installation, partnerChecked, partner })
    const [request, setRequest] = useState<DailyMapPlayRequest | null>(null)

    const open = (start: DailyMapPlayRequest['start']) => setRequest({ viewer: { selfId, mapName }, partner, start })
    const describedBy = button.reason ? reasonId : undefined

    return (
        <div className="space-y-1.5" data-daily-map-play>
            <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => open('now')} disabled={button.disabled} aria-describedby={describedBy} className="min-w-0 max-w-full shrink touch:min-h-11">
                    <Play aria-hidden className="fill-current" />
                    <span className="truncate">{button.label}</span>
                </Button>
                <Button variant="outline" onClick={() => open('pick')} disabled={button.disabled} aria-describedby={describedBy} className="touch:min-h-11">
                    <MapPin aria-hidden />
                    {DAILY_PLAY_LINES.pickRegion}
                </Button>
            </div>
            {button.reason && <p id={reasonId} className="text-sm text-muted-foreground" data-daily-map-play-reason>{button.reason}</p>}
            <LazyModalGate open={request !== null}>
                {request && accessToken && <DailyMapPlayModal request={request} accessToken={accessToken} onClose={() => setRequest(null)} />}
            </LazyModalGate>
        </div>
    )
}
