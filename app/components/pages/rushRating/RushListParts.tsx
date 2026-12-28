import type { ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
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
