import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { teamErrorMessage, teamInputClass } from '@/app/components/pages/teams/teamsShared'
import { fetchPlayers, type PlayerListRow } from '@/app/utils/api'
import { addByName, type FriendRelation } from '@/app/utils/friendRelations'
import { FRIEND_BUTTON, FRIEND_BUTTON_ACCENT, FRIEND_BUTTON_QUIET } from './FriendBits'

const MIN_QUERY = 2
const RESULTS = 6
const DEBOUNCE_MS = 300

interface FriendSearchProps {
    accessToken: string
    selfId: string | null
    relationOf: (id: string) => FriendRelation
    busyIds: ReadonlySet<string>
    onAdd: (player: PlayerListRow) => void
}

export function FriendSearch({ accessToken, selfId, relationOf, busyIds, onAdd }: FriendSearchProps) {
    const [query, setQuery] = useState('')
    const [results, setResults] = useState<PlayerListRow[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const term = query.trim()

    useEffect(() => {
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
        <div className="space-y-1.5" data-friend-search>
            <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Add a friend by name…"
                    aria-label="Add a friend by name"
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
                        <ul aria-label="Players found" className="space-y-1">
                            {visible.map(player => {
                                const id = String(player.id)
                                const { label, actionable } = addByName(relationOf(id))
                                return (
                                    <li key={id} className="flex min-w-0 items-center gap-2 rounded-md px-1 py-0.5" data-search-result={id}>
                                        <div className="min-w-0 flex-1">
                                            <PlayerInfo userId={player.id} alias={player.alias} title={player.active_title} size="sm" interactive={false} />
                                        </div>
                                        <button
                                            type="button"
                                            aria-label={`${label} ${player.alias ?? id}`}
                                            disabled={!actionable || busyIds.has(id)}
                                            onClick={() => onAdd(player)}
                                            className={cn(FRIEND_BUTTON, actionable ? FRIEND_BUTTON_ACCENT : FRIEND_BUTTON_QUIET, !actionable && 'disabled:opacity-70')}
                                        >
                                            {label}
                                        </button>
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </div>
            )}
        </div>
    )
}
