import { Play, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/app/components/ui/button'
import { RegionPicker } from '@/app/components/shared/RegionPicker'
import { SYNC_MODE_OPTIONS } from '@/app/components/pages/settings/FriendsSettings'
import type { RegionPickerState } from '@/app/hooks/useRegionPicker'
import { displayMapName } from '@/app/utils/format'
import { EMPTY_KINDS, EMPTY_KIND_LABELS, JOIN_EMPTY_LINES, type EmptyChoice, type EmptyKind } from '@/app/utils/joinEmpty'
import { SYNC_PRIVACY, type SyncMode } from '@/app/utils/syncMe'
import { PasswordLock, TypeLabel } from './ServerCells'

export const FAVORITE_MARK = 'Favorite'

export interface SyncPrivacyRowProps {
    mode: SyncMode
    saving: boolean
    error: string | null
    onChange: (mode: SyncMode) => void
}

export interface JoinEmptyBodyProps {
    loading: boolean
    picker: RegionPickerState<EmptyChoice>
    kind: EmptyKind
    bothKinds: boolean
    onKind: (kind: EmptyKind) => void
    showPing: boolean
    touch: boolean
    error: string | null
    privacy: SyncPrivacyRowProps | null
}

const SEGMENT = 'inline-flex min-h-8 touch:min-h-11 items-center rounded-md border px-3 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-wait'

const segmentClass = (checked: boolean) => cn(
    SEGMENT,
    checked
        ? 'border-accent-500/50 bg-accent-500/15 text-foreground'
        : 'border-hairline/10 bg-card/40 text-muted-foreground hover:border-hairline/20 hover:text-foreground',
)

function KindSwitch({ kind, onKind }: { kind: EmptyKind; onKind: (kind: EmptyKind) => void }) {
    return (
        <div role="radiogroup" aria-label={JOIN_EMPTY_LINES.kind} className="flex flex-wrap gap-1" data-join-empty-kinds>
            {EMPTY_KINDS.map(option => (
                <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={option === kind}
                    onClick={() => onKind(option)}
                    className={segmentClass(option === kind)}
                >
                    {EMPTY_KIND_LABELS[option]}
                </button>
            ))}
        </div>
    )
}

export function SyncPrivacyRow({ mode, saving, error, onChange }: SyncPrivacyRowProps) {
    return (
        <div className="space-y-1.5 border-t border-hairline/10 pt-3" data-join-empty-privacy>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{SYNC_PRIVACY}</span>
                <div role="radiogroup" aria-label={SYNC_PRIVACY} aria-busy={saving} className="flex flex-wrap gap-1">
                    {SYNC_MODE_OPTIONS.map(option => {
                        const checked = option.mode === mode
                        return (
                            <button
                                key={option.mode}
                                type="button"
                                role="radio"
                                aria-checked={checked}
                                title={option.line}
                                disabled={saving}
                                onClick={() => { if (!checked) onChange(option.mode) }}
                                className={segmentClass(checked)}
                            >
                                {option.label}
                            </button>
                        )
                    })}
                </div>
            </div>
            <p className="text-xs text-muted-foreground">{JOIN_EMPTY_LINES.syncPrivacy}</p>
            {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        </div>
    )
}

function Marks({ choice, touch }: { choice: EmptyChoice; touch: boolean }) {
    return (
        <>
            <TypeLabel server={choice.server} />
            <PasswordLock server={choice.server} withText={touch} />
            {choice.favorite && (
                <span role="img" aria-label={FAVORITE_MARK} className="inline-flex shrink-0" data-join-empty-favorite>
                    <Star aria-hidden className="size-3.5 fill-current text-yellow-400" />
                </span>
            )}
        </>
    )
}

export function JoinEmptyBody({ loading, picker, kind, bothKinds, onKind, showPing, touch, error, privacy }: JoinEmptyBodyProps) {
    return (
        <div className="space-y-4" data-join-empty-window>
            {error && <p role="alert" className="rounded-md border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
            {loading && picker.regions.length === 0 ? (
                <div className="space-y-1 animate-pulse" aria-busy="true">
                    <div className="h-11 rounded-lg bg-hairline/5" />
                    <div className="h-11 rounded-lg bg-hairline/5" />
                    <div className="h-11 rounded-lg bg-hairline/5" />
                </div>
            ) : picker.regions.length === 0 ? (
                <p className="text-sm text-muted-foreground" data-join-empty-none>{JOIN_EMPTY_LINES.none}</p>
            ) : (
                <RegionPicker
                    picker={picker}
                    name="join-empty"
                    showPing={showPing}
                    above={bothKinds ? <KindSwitch kind={kind} onKind={onKind} /> : undefined}
                    renderLine={choice => <span className="text-muted-foreground">{displayMapName(choice.server.map_name)}</span>}
                    renderMarks={choice => <Marks choice={choice} touch={touch} />}
                />
            )}
            {privacy && <SyncPrivacyRow {...privacy} />}
        </div>
    )
}

export function JoinEmptyFooter({ canJoin, joining, onCancel, onJoin }: {
    canJoin: boolean
    joining: boolean
    onCancel: () => void
    onJoin: () => void
}) {
    return (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-muted/50 p-4">
            <Button variant="ghost" onClick={onCancel} className="touch:min-h-11">Cancel</Button>
            <Button onClick={onJoin} disabled={!canJoin || joining} className="touch:min-h-11">
                <Play aria-hidden className="fill-current" />
                {joining ? JOIN_EMPTY_LINES.joining : JOIN_EMPTY_LINES.join}
            </Button>
        </div>
    )
}
