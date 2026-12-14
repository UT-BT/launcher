import { useEffect, useState } from 'react'
import { Ban, Search, Undo2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { teamErrorMessage, teamInputClass } from '@/app/components/pages/teams/teamsShared'
import { fetchPlayers, type PlayerListRow } from '@/app/utils/api'
import { addByName, blockByName, type FriendRelation } from '@/app/utils/friendRelations'
import { ConfirmLine, FRIEND_BUTTON, FRIEND_BUTTON_ACCENT, FRIEND_BUTTON_QUIET, blockQuestion } from './FriendBits'

const MIN_QUERY = 2
const RESULTS = 6
const DEBOUNCE_MS = 300

export type FriendSearchPurpose = 'add' | 'block'

export const SEARCH_LABELS: Record<FriendSearchPurpose, { input: string; placeholder: string; results: string }> = {
    add: { input: 'Add a friend by name', placeholder: 'Add a friend by name…', results: 'Players found' },
    block: { input: 'Block a player', placeholder: 'Block a player by name…', results: 'Players to block' },
}

interface FriendSearchProps {
    accessToken: string
    selfId: string | null
    purpose: FriendSearchPurpose
    relationOf: (id: string) => FriendRelation
    busyIds: ReadonlySet<string>
    onAdd?: (player: PlayerListRow) => void
    onBlock: (player: PlayerListRow) => void
    onUnblock: (player: PlayerListRow) => void
}

function nameOf(player: PlayerListRow): string {
    return player.alias ?? String(player.id)
}

interface SearchResultProps {
    player: PlayerListRow
    relation: FriendRelation
    busy: boolean
    confirming: boolean
    onConfirm: (confirming: boolean) => void
    onAdd?: (player: PlayerListRow) => void
    onBlock: (player: PlayerListRow) => void
    onUnblock: (player: PlayerListRow) => void
}

function SearchResult({ player, relation, busy, confirming, onConfirm, onAdd, onBlock, onUnblock }: SearchResultProps) {
    const id = String(player.id)
    const name = nameOf(player)
    const add = addByName(relation)
    const block = blockByName(relation)
    const unblocking = block.action === 'unblock'
    const pressBlock = () => {
        if (unblocking) onUnblock(player)
        else if (block.confirm) onConfirm(true)
        else onBlock(player)
    }
    return (
        <li className="rounded-md px-1 py-0.5" data-search-result={id}>
            <div className="flex min-w-0 items-center gap-1.5">
                <div className="min-w-0 flex-1">
                    <PlayerInfo userId={player.id} alias={player.alias} title={player.active_title} size="sm" interactive={false} />
                </div>
                {onAdd && (
                    <button
                        type="button"
                        aria-label={`${add.label} ${name}`}
                        disabled={!add.actionable || busy}
                        onClick={() => onAdd(player)}
                        data-relation-button
                        className={cn(FRIEND_BUTTON, 'px-2.5', add.actionable ? FRIEND_BUTTON_ACCENT : FRIEND_BUTTON_QUIET, !add.actionable && 'disabled:opacity-70')}
                    >
                        {add.label}
                    </button>
                )}
                <button
                    type="button"
                    aria-label={`${block.label} ${name}`}
                    disabled={busy}
                    onClick={pressBlock}
                    data-block-button
                    className={cn(FRIEND_BUTTON, FRIEND_BUTTON_QUIET, 'px-2.5')}
                >
                    {unblocking ? <Undo2 aria-hidden className="size-3.5" /> : <Ban aria-hidden className="size-3.5" />}
                    {block.label}
                </button>
            </div>
            {confirming && (
                <ConfirmLine
                    text={blockQuestion(name)}
                    confirm="Block"
                    busy={busy}
                    onCancel={() => onConfirm(false)}
                    onConfirm={() => {
                        onConfirm(false)
                        onBlock(player)
                    }}
                />
            )}
        </li>
    )
}

export function FriendSearch({ accessToken, selfId, purpose, relationOf, busyIds, onAdd, onBlock, onUnblock }: FriendSearchProps) {
    const [query, setQuery] = useState('')
    const [results, setResults] = useState<PlayerListRow[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [confirming, setConfirming] = useState<string | null>(null)
    const term = query.trim()
    const labels = SEARCH_LABELS[purpose]

    useEffect(() => {
        setConfirming(null)
        if (term.length < MIN_QUERY) {
            setResults([])
            setLoading(false)
            setError(null)
            return
        }
        let cancelled = false
        setLoading(true)
        setError(null)
        const timer = setTimeout(() => {
            fetchPlayers(accessToken, { search: term, limit: RESULTS + 1, sort: 'alias', order: 'asc' })
                .then(rows => { if (!cancelled) setResults(rows) })
                .catch(e => { if (!cancelled) setError(teamErrorMessage(e)) })
                .finally(() => { if (!cancelled) setLoading(false) })
        }, DEBOUNCE_MS)
        return () => { cancelled = true; clearTimeout(timer) }
    }, [term, accessToken])

    const visible = results.filter(row => String(row.id) !== selfId).slice(0, RESULTS)

    return (
        <div className="space-y-1.5" data-friend-search={purpose}>
            <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder={labels.placeholder}
                    aria-label={labels.input}
                    className={cn(teamInputClass, 'w-full pl-9 pr-10 touch:min-h-11')}
                />
                {query && (
                    <button
                        type="button"
                        aria-label="Clear the search"
                        onClick={() => setQuery('')}
                        className="absolute right-1 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer touch:size-11"
                    >
                        <X className="size-3.5" />
                    </button>
                )}
            </div>
            {term.length >= MIN_QUERY && (
                <div aria-live="polite">
                    {loading ? (
                        <p className="px-1 py-1.5 text-xs text-muted-foreground">Searching…</p>
                    ) : error ? (
                        <p role="alert" className="px-1 py-1.5 text-xs text-red-300">{error}</p>
                    ) : visible.length === 0 ? (
                        <p className="px-1 py-1.5 text-xs text-muted-foreground">No players found.</p>
                    ) : (
                        <ul aria-label={labels.results} className="space-y-1">
                            {visible.map(player => {
                                const id = String(player.id)
                                return (
                                    <SearchResult
                                        key={id}
                                        player={player}
                                        relation={relationOf(id)}
                                        busy={busyIds.has(id)}
                                        confirming={confirming === id}
                                        onConfirm={open => setConfirming(open ? id : null)}
                                        onAdd={onAdd}
                                        onBlock={onBlock}
                                        onUnblock={onUnblock}
                                    />
                                )
                            })}
                        </ul>
                    )}
                </div>
            )}
        </div>
    )
}
