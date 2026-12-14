import { Check, Circle, Eye, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/app/components/ui/button'
import { Spinner } from '@/app/components/ui/spinner'
import { MapThumbnail } from '@/app/components/shared/MapThumbnail'
import { PingCell } from '@/app/components/pages/servers/ServerCells'
import { displayMapName } from '@/app/utils/format'
import { askLines } from '@/app/utils/askToPlayFlow'
import {
    PLAY_LINES, choiceLine, relationLine, showAllLabel, shownChoices, stepText,
    type PlayChoice, type PlayLink, type PlayStep, type PlayTarget,
} from '@/app/utils/playTogether'
import { serverLabel } from '@/app/utils/server-utils'

export type AskPhase = 'sending' | 'asking' | 'cannot' | 'askFailed'

export type PlayWithPhase = AskPhase | 'pick' | 'running' | 'linking' | 'linked' | 'started'

const ASK_PHASES: readonly PlayWithPhase[] = ['sending', 'asking', 'cannot', 'askFailed']

const isAskPhase = (phase: PlayWithPhase): phase is AskPhase => ASK_PHASES.includes(phase)

const CLOSE_PHASES: readonly PlayWithPhase[] = ['linking', 'linked', 'started', 'cannot', 'askFailed']

const ACTIVE_PHASES: readonly PlayWithPhase[] = ['running', 'linking']

export interface PlayWithBodyProps {
    target: PlayTarget
    mapName: string
    link: PlayLink
    loading: boolean
    choices: PlayChoice[]
    showAll: boolean
    selectedId: string | null
    phase: PlayWithPhase
    steps: PlayStep[]
    done: number
    error: string | null
    showPing: boolean
    onSelect: (serverId: string) => void
    onShowAll: () => void
}

function Header({ mapName, line }: { mapName: string; line: string }) {
    return (
        <div className="flex items-center gap-3">
            <MapThumbnail mapName={mapName} alt="" className="size-16 shrink-0 rounded-lg" />
            <div className="min-w-0 space-y-0.5">
                <p className="truncate text-base font-bold text-foreground" title={mapName} data-play-with-map>{displayMapName(mapName)}</p>
                <p className="text-sm text-muted-foreground" data-play-with-relation>{line}</p>
            </div>
        </div>
    )
}

function Pick({ choices, showAll, selectedId, showPing, mapName, onSelect, onShowAll }: Pick<
    PlayWithBodyProps, 'choices' | 'showAll' | 'selectedId' | 'showPing' | 'mapName' | 'onSelect' | 'onShowAll'
>) {
    const shown = shownChoices(choices, showAll, selectedId)
    return (
        <fieldset className="space-y-1.5">
            <legend className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">Pick a free server</legend>
            <div role="radiogroup" aria-label="Free servers" className="space-y-1">
                {shown.map(choice => {
                    const checked = choice.server.id === selectedId
                    return (
                        <label
                            key={choice.server.id}
                            data-play-choice={choice.server.id}
                            className={cn(
                                'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors',
                                checked ? 'border-accent-500/50 bg-accent-500/10' : 'border-hairline/10 hover:bg-hairline/5',
                            )}
                        >
                            <input
                                type="radio"
                                name="play-with-server"
                                value={choice.server.id}
                                checked={checked}
                                onChange={() => onSelect(choice.server.id)}
                                className="size-4 shrink-0 accent-accent-500"
                            />
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold tabular-nums text-foreground">{serverLabel(choice.server)}</span>
                                <span className={cn('block truncate text-xs', choice.mark === 'ready' ? 'text-emerald-400' : 'text-muted-foreground')}>
                                    {choiceLine(choice, mapName)}
                                </span>
                            </span>
                            {showPing && <PingCell server={choice.server} />}
                        </label>
                    )
                })}
            </div>
            {shown.length < choices.length && (
                <button
                    type="button"
                    onClick={onShowAll}
                    className="min-h-11 px-1 text-xs font-semibold text-accent-300 hover:text-accent-200 cursor-pointer"
                >
                    {showAllLabel(choices.length)}
                </button>
            )}
        </fieldset>
    )
}

function stepState(index: number, done: number, active: boolean): 'done' | 'current' | 'waiting' {
    if (index < done) return 'done'
    return index === done && active ? 'current' : 'waiting'
}

function Steps({ steps, done, phase }: { steps: PlayStep[]; done: number; phase: PlayWithPhase }) {
    const active = ACTIVE_PHASES.includes(phase)
    return (
        <div className="space-y-2">
            <ol aria-label="Steps" className="space-y-1.5">
                {steps.map((step, index) => {
                    const state = stepState(index, done, active)
                    return (
                        <li
                            key={index}
                            data-step-state={state}
                            aria-current={state === 'current' ? 'step' : undefined}
                            className={cn(
                                'flex items-center gap-2 text-sm',
                                state === 'done' ? 'text-foreground' : state === 'current' ? 'font-semibold text-foreground' : 'text-muted-foreground',
                            )}
                        >
                            {state === 'done' ? (
                                <Check aria-hidden className="size-4 shrink-0 text-emerald-400" />
                            ) : (
                                <Circle aria-hidden className={cn('size-4 shrink-0', state === 'current' ? 'fill-accent-500/40 text-accent-300' : 'text-muted-foreground/50')} />
                            )}
                            <span>{stepText(step, state === 'current')}</span>
                            {state === 'done' && <span className="sr-only">, done</span>}
                        </li>
                    )
                })}
            </ol>
            {phase === 'linked' && <p className="text-sm font-semibold text-emerald-300" data-play-with-linked>{PLAY_LINES.linked}</p>}
            {phase === 'started' && <p className="text-xs text-muted-foreground" data-play-with-in-game>{PLAY_LINES.inGame}</p>}
        </div>
    )
}

function ErrorLine({ error }: { error: string }) {
    return <p role="alert" className="rounded-md border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>
}

function askStatus(phase: AskPhase, name: string): string | null {
    if (phase === 'sending') return askLines.asking(name)
    if (phase === 'asking') return askLines.asked
    if (phase === 'cannot') return askLines.cannot(name)
    return null
}

function Asking({ target, mapName, phase, error }: { target: PlayTarget; mapName: string; phase: AskPhase; error: string | null }) {
    const status = askStatus(phase, target.name)
    const waiting = phase === 'sending' || phase === 'asking'
    return (
        <div className="space-y-4" data-play-with data-play-with-ask={phase}>
            <Header mapName={mapName} line={PLAY_LINES.ownServer} />
            {error && <ErrorLine error={error} />}
            {status && (
                <p role="status" className="flex items-start gap-2 text-sm font-semibold text-foreground">
                    {waiting && <Spinner aria-hidden data-play-with-spinner className="mt-0.5 size-4 shrink-0 text-accent-300" />}
                    <span>{status}</span>
                </p>
            )}
        </div>
    )
}

export function PlayWithBody(props: PlayWithBodyProps) {
    const { target, mapName, link, loading, choices, phase, steps, done, error } = props
    if (isAskPhase(phase)) return <Asking target={target} mapName={mapName} phase={phase} error={error} />
    return (
        <div className="space-y-4" data-play-with>
            <Header mapName={mapName} line={relationLine(target.name, link)} />
            {error && <ErrorLine error={error} />}
            {phase !== 'pick' ? (
                <Steps steps={steps} done={done} phase={phase} />
            ) : loading && choices.length === 0 ? (
                <div className="space-y-1 animate-pulse" aria-busy="true">
                    <div className="h-11 rounded-lg bg-hairline/5" />
                    <div className="h-11 rounded-lg bg-hairline/5" />
                    <div className="h-11 rounded-lg bg-hairline/5" />
                </div>
            ) : choices.length === 0 ? (
                <p className="text-sm text-muted-foreground" data-play-with-none>{PLAY_LINES.noFreeServer}</p>
            ) : (
                <Pick {...props} />
            )}
        </div>
    )
}

export interface PlayWithFooterProps {
    name: string
    phase: PlayWithPhase
    canPlay: boolean
    canWatch: boolean
    onWatch: () => void
    onCancel: () => void
    onPlay: () => void
}

export function PlayWithFooter({ name, phase, canPlay, canWatch, onWatch, onCancel, onPlay }: PlayWithFooterProps) {
    return (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-muted/50 p-4">
            {phase === 'pick' && (
                <Button variant="ghost" onClick={onWatch} disabled={!canWatch} className="mr-auto touch:min-h-11">
                    <Eye aria-hidden />
                    Watch {name} instead
                </Button>
            )}
            {CLOSE_PHASES.includes(phase) ? (
                <Button onClick={onCancel} className="touch:min-h-11">Close</Button>
            ) : (
                <Button variant="ghost" onClick={onCancel} className="touch:min-h-11">Cancel</Button>
            )}
            {phase === 'pick' && (
                <Button onClick={onPlay} disabled={!canPlay} className="touch:min-h-11">
                    <Users aria-hidden />
                    Play together
                </Button>
            )}
        </div>
    )
}
