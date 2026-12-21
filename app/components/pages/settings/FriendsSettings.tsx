import { useState } from 'react'
import { Ban, UserCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/app/components/ui/button'
import { friendsDock } from '@/app/components/friends/friendsDockState'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import { SYNC_PRIVACY, saveSyncMode, type SyncMode } from '@/app/utils/syncMe'
import { SettingsSection } from './SettingsComponents'

export const SYNC_MODE_OPTIONS: readonly { mode: SyncMode; label: string; line: string; detail: string }[] = [
    {
        mode: 1,
        label: 'Open',
        line: 'Anyone can join you without asking.',
        detail: 'Anyone in your synced group joins you straight away.',
    },
    {
        mode: 2,
        label: 'Ask',
        line: 'Friends join without asking. Anyone else asks first.',
        detail: 'Friends join you straight away. Anyone else asks, and you see it between runs.',
    },
    {
        mode: 3,
        label: 'Friends only',
        line: 'Only friends can see you and join you.',
        detail: 'Only your friends see you in the group, and they join you straight away.',
    },
    {
        mode: 4,
        label: 'Off',
        line: 'Nobody can see you or join you.',
        detail: "Nobody in the group sees you or joins you, and friends don't see you online or in game.",
    },
]

export const SAVES_AT_ONCE = 'Saves at once and applies in game right away.'

interface SyncPrivacySettingProps {
    mode: SyncMode
    saving: boolean
    error: string | null
    onChange: (mode: SyncMode) => void
}

export function SyncPrivacySetting({ mode, saving, error, onChange }: SyncPrivacySettingProps) {
    const current = SYNC_MODE_OPTIONS.find(option => option.mode === mode) ?? SYNC_MODE_OPTIONS[0]
    return (
        <SettingsSection title={SYNC_PRIVACY} description={SAVES_AT_ONCE} icon={UserCheck}>
            <div className="space-y-3 p-4">
                <div role="radiogroup" aria-label={SYNC_PRIVACY} className="grid gap-2 @md/panel:grid-cols-2">
                    {SYNC_MODE_OPTIONS.map(option => {
                        const checked = option.mode === mode
                        return (
                            <button
                                key={option.mode}
                                type="button"
                                role="radio"
                                aria-checked={checked}
                                disabled={saving}
                                onClick={() => { if (!checked) onChange(option.mode) }}
                                className={cn(
                                    'flex min-w-0 flex-col items-start gap-0.5 rounded-lg border px-3 py-2.5 touch:min-h-11 text-left transition-colors cursor-pointer disabled:cursor-wait',
                                    checked
                                        ? 'border-accent-500/50 bg-accent-500/15 text-foreground'
                                        : 'border-hairline/10 bg-card/40 text-muted-foreground hover:border-hairline/20 hover:text-foreground',
                                )}
                            >
                                <span className="flex items-center gap-2 text-sm font-semibold">
                                    <span
                                        aria-hidden
                                        className={cn('size-3 shrink-0 rounded-full border', checked ? 'border-accent-300 bg-accent-400' : 'border-hairline/30')}
                                    />
                                    <span data-option-label="true">{option.label}</span>
                                </span>
                                <span className="text-xs text-muted-foreground">{option.line}</span>
                            </button>
                        )
                    })}
                </div>
                <p role="status" data-mode-line={current.label} className="text-sm text-foreground/90">{current.detail}</p>
                {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            </div>
        </SettingsSection>
    )
}

export function blockedCountLine(count: number): string {
    if (count === 0) return "You haven't blocked anyone."
    return count === 1 ? 'You block 1 player.' : `You block ${count} players.`
}

export function BlockedPlayersRow({ count, onManage }: { count: number; onManage: () => void }) {
    return (
        <SettingsSection title="Blocked players" description="A blocked player isn't told." icon={Ban}>
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <p className="text-sm text-foreground" data-blocked-count>{blockedCountLine(count)}</p>
                <Button variant="outline" className="touch:min-h-11" onClick={onManage}>Manage in Friends</Button>
            </div>
        </SettingsSection>
    )
}

export function FriendsSettings({ accessToken, onLeave }: { accessToken: string; onLeave: () => void }) {
    const sync = useSyncMe(accessToken)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const onChange = (mode: SyncMode) => {
        setSaving(true)
        setError(null)
        void sync.write(token => saveSyncMode(token, mode)).then(message => {
            setSaving(false)
            setError(message)
        })
    }

    const manageBlocked = () => {
        onLeave()
        friendsDock.open('blocked')
    }

    return (
        <div className="space-y-6">
            <div className="pl-1">
                <h2 className="text-2xl font-bold tracking-tight">Friends</h2>
                <p className="text-muted-foreground">Set your Sync Privacy: who sees you and joins you in game. Manage who you block.</p>
            </div>
            {sync.data ? (
                <>
                    <SyncPrivacySetting mode={sync.data.mode} saving={saving} error={error} onChange={onChange} />
                    <BlockedPlayersRow count={sync.data.blocked.length} onManage={manageBlocked} />
                </>
            ) : sync.loaded ? (
                <p role="alert" className="text-sm text-red-300">{sync.error}</p>
            ) : (
                <div className="space-y-4 animate-pulse" aria-busy="true">
                    <div className="h-48 rounded-xl border border-hairline/5 bg-card/30" />
                    <div className="h-20 rounded-xl border border-hairline/5 bg-card/30" />
                </div>
            )}
        </div>
    )
}
