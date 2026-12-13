import { lazy, Suspense, useState } from 'react'
import { SettingsLayout, type SettingsSectionId } from './settings/SettingsLayout'
import { LauncherAppearanceSettings } from './settings/LauncherAppearanceSettings'
import { useDesktopPromo } from '@/app/components/desktopPromo/useDesktopPromo'

const FriendsSettings = lazy(() => import('./settings/FriendsSettings').then(m => ({ default: m.FriendsSettings })))
const PrivacySettings = lazy(() => import('./settings/PrivacySettings').then(m => ({ default: m.PrivacySettings })))
const GameSettingsPlaceholder = lazy(() => import('./settings/GameSettingsPlaceholder').then(m => ({ default: m.GameSettingsPlaceholder })))

export interface WebSettingsProps {
    initialSection?: string
    unlockExclusive?: boolean
    accessToken?: string | null
    onLeave?: () => void
}

function PanelLoading() {
    return (
        <div className="space-y-4 animate-pulse" aria-label="Loading settings">
            <div className="h-7 w-40 rounded bg-hairline/10" />
            <div className="h-4 w-72 max-w-full rounded bg-hairline/5" />
            <div className="h-36 rounded-xl border border-hairline/5 bg-card/30" />
        </div>
    )
}

const REQUESTABLE: readonly SettingsSectionId[] = ['launcher-privacy', 'launcher-friends']

export function WebSettings({ initialSection, unlockExclusive, accessToken = null, onLeave = () => undefined }: WebSettingsProps) {
    const requested = initialSection as SettingsSectionId | undefined
    const [selectedSection, setSelectedSection] = useState<SettingsSectionId>(
        requested && REQUESTABLE.includes(requested) ? requested : 'launcher-appearance',
    )
    const { eligible } = useDesktopPromo()
    const hidden = (selectedSection === 'game-web-placeholder' && !eligible) || (selectedSection === 'launcher-friends' && !accessToken)
    const currentSection = hidden ? 'launcher-appearance' : selectedSection
    const panel = (() => {
        switch (currentSection) {
            case 'launcher-privacy': return <PrivacySettings />
            case 'launcher-friends': return accessToken ? <FriendsSettings accessToken={accessToken} onLeave={onLeave} /> : null
            case 'game-web-placeholder': return <GameSettingsPlaceholder />
            default: return <LauncherAppearanceSettings unlockExclusive={unlockExclusive} />
        }
    })()

    return (
        <SettingsLayout
            currentSection={currentSection}
            onSectionChange={setSelectedSection}
            isGameValid={false}
            showFriends={Boolean(accessToken)}
            launcherVersion={__APP_VERSION__}
            initialDetail={requested === 'launcher-appearance' || (requested !== undefined && REQUESTABLE.includes(requested))}
        >
            <Suspense key={currentSection} fallback={<PanelLoading />}>{panel}</Suspense>
        </SettingsLayout>
    )
}