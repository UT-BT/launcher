import type { ReactNode, Ref } from 'react'
import { Play } from 'lucide-react'
import { Button } from '@/app/components/ui/button'
import { Tooltip } from '@/app/components/ui/tooltip'
import { freeCount } from '@/app/utils/regionPicker'
import { JOIN_EMPTY, JOIN_EMPTY_LINES, freeNowLine } from '@/app/utils/joinEmpty'

export const joinEmptyReason = (count: number | null, gameReason: string | null): string | null =>
    gameReason ?? (count === 0 ? JOIN_EMPTY_LINES.none : null)

export function JoinEmptyButton({ count, gameReason, onOpen, buttonRef }: {
    count: number | null
    gameReason: string | null
    onOpen: () => void
    buttonRef?: Ref<HTMLDivElement>
}) {
    const reason = joinEmptyReason(count, gameReason)
    return (
        <div ref={buttonRef} className="inline-flex shrink-0 items-center gap-2.5" data-join-empty>
            <Tooltip content={reason ?? JOIN_EMPTY_LINES.tooltip} side="bottom">
                <span className="inline-flex">
                    <Button onClick={onOpen} disabled={reason !== null} className="touch:min-h-11">
                        <Play aria-hidden className="fill-current" />
                        {JOIN_EMPTY}
                    </Button>
                </span>
            </Tooltip>
            {count !== null && (
                <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-emerald-400" data-join-empty-count>
                    {freeCount(count)}
                </span>
            )}
        </div>
    )
}

export function FreeNowLine({ count }: { count: number }) {
    return <p className="mt-0.5 text-xs text-muted-foreground" data-free-now>{freeNowLine(count)}</p>
}

export function PlayingEmptyState({ line, join }: { line: string; join: ReactNode }) {
    return (
        <div className="flex flex-col items-center gap-3" data-server-empty>
            <span>{line}</span>
            {join}
        </div>
    )
}
