import type { ReactNode } from 'react'
import { AlertTriangle, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatTimeAgo } from '@/app/utils/format'
import { Button } from '@/app/components/ui/button'
import { PaginationBar } from '@/app/components/ui/pagination'
import type { RushListState } from './RushRatingPage.types'
import type { RushListStateChange } from './useRushList'
import type { RushRankingResult } from './useRushRanking'

const WRAPPING_PAGINATION = cn(
    'shrink-0 [&>div>div]:flex-wrap',
    'touch:[&_button]:min-h-11 touch:[&_button]:min-w-11 touch:[&_input]:min-h-11 touch:[&_select]:h-11 touch:[&_select]:appearance-none',
)

export function RushRefreshError({ children }: { children: ReactNode }) {
    return (
        <p role="alert" className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm shrink-0">
            {children}
        </p>
    )
}

export function RushLoadError({ children, onRetry }: { children: ReactNode; onRetry: () => void }) {
    return (
        <div role="alert" className="flex flex-col items-center justify-center gap-3 py-24 text-center">
            <AlertTriangle className="size-10 text-muted-foreground/30" />
            <p className="font-medium text-muted-foreground">{children}</p>
            <Button variant="secondary" onClick={onRetry} className="touch:h-11">Try again</Button>
        </div>
    )
}

interface RushListSearchProps {
    state: RushListState
    onStateChange: RushListStateChange
    className?: string
}

export function RushListSearch({ state: { search }, onStateChange, className }: RushListSearchProps) {
    const setSearch = (search: string) => onStateChange(prev => ({ ...prev, search, currentPage: 1 }))
    return (
        <div className={cn('relative flex-1 min-w-48 max-w-xs', className)}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <input
                type="text"
                placeholder="Search for a rusher..."
                aria-label="Search for a rusher"
                value={search}
                onChange={event => setSearch(event.target.value)}
                className={cn(
                    'w-full pl-9 pr-3 py-2 touch:min-h-11 bg-card/50 border border-hairline/10 rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent-500/50 focus:bg-card/80 transition-colors',
                    search && 'pr-9 touch:pr-12',
                )}
            />
            {search && (
                <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2 touch:right-0 top-1/2 -translate-y-1/2 inline-flex items-center justify-center p-1 touch:size-11 rounded hover:bg-hairline/10 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                    <X className="size-3.5" />
                </button>
            )}
        </div>
    )
}

interface RushListToolbarProps extends RushListSearchProps {
    calculatedAt: string | null
}

export function RushListToolbar({ calculatedAt, ...search }: RushListToolbarProps) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
            <RushListSearch {...search} />
            {calculatedAt && (
                <p className="text-xs text-muted-foreground">
                    Updated <time dateTime={calculatedAt}>{formatTimeAgo(calculatedAt)}</time>
                </p>
            )}
        </div>
    )
}

interface RushListPagingProps {
    ranking: RushRankingResult<unknown, unknown>
    state: RushListState
    onStateChange: RushListStateChange
}

export function RushListPaging({ ranking, state, onStateChange }: RushListPagingProps) {
    if (!ranking.hasPages) return null
    return (
        <div className={WRAPPING_PAGINATION}>
            <PaginationBar
                page={ranking.page}
                totalPages={ranking.totalPages}
                pageSize={ranking.pageSize}
                totalForCount={ranking.cache.total}
                meta={state.search.trim() ? 'search' : undefined}
                pageSizePreference={state.pageSizePreference}
                autoPageSize={ranking.autoPageSize}
                onPageChange={currentPage => onStateChange(prev => ({ ...prev, currentPage }))}
                onPageSizeChange={pageSizePreference => onStateChange(prev => ({ ...prev, pageSizePreference, currentPage: 1 }))}
            />
        </div>
    )
}
