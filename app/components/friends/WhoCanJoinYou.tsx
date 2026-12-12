import { cn } from '@/lib/utils'
import { SectionCard, ErrorBanner } from '@/app/components/pages/teams/teamsShared'
import { SYNC_MODES, type SyncMode } from '@/app/utils/syncMe'

export const MODE_APPLIES_LINE = 'Saves at once and applies in game right away.'

interface WhoCanJoinYouProps {
    mode: SyncMode
    saving: boolean
    error: string | null
    onChange: (mode: SyncMode) => void
}

export function WhoCanJoinYou({ mode, saving, error, onChange }: WhoCanJoinYouProps) {
    return (
        <SectionCard title="Who can join you" subtitle={MODE_APPLIES_LINE}>
            <div role="radiogroup" aria-label="Who can join you" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {SYNC_MODES.map(option => {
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
                                    className={cn(
                                        'size-3 shrink-0 rounded-full border',
                                        checked ? 'border-accent-300 bg-accent-400' : 'border-hairline/30',
                                    )}
                                />
                                {option.label}
                            </span>
                            <span className="text-xs text-muted-foreground">{option.line}</span>
                        </button>
                    )
                })}
            </div>
            <ErrorBanner message={error} />
        </SectionCard>
    )
}
