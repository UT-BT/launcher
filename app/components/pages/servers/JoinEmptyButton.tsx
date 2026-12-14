import type { ReactNode, Ref } from 'react'
import { Play } from 'lucide-react'
import { Button } from '@/app/components/ui/button'
import { Tooltip } from '@/app/components/ui/tooltip'
import { JOIN_EMPTY, JOIN_EMPTY_LINES, freeNowLine } from '@/app/utils/joinEmpty'

export const JOIN_EMPTY_BUTTON_CLASS = 'h-10 rounded-lg border border-accent-500/40 bg-accent-500/15 px-4 font-semibold text-accent-200 hover:border-accent-500/60 hover:bg-accent-500/25 hover:text-foreground hover:shadow-[0_0_20px_rgb(var(--accent-glow-rgb)/0.25)] transition touch:min-h-11'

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
        <div ref={buttonRef} className="inline-flex shrink-0" data-join-empty>
            <Tooltip content={reason ?? JOIN_EMPTY_LINES.tooltip} side="bottom">
                <span className="inline-flex">
                    <Button variant="ghost" onClick={onOpen} disabled={reason !== null} className={JOIN_EMPTY_BUTTON_CLASS}>
                        <Play aria-hidden className="fill-current" />
                        {JOIN_EMPTY}
                    </Button>
                </span>
            </Tooltip>
        </div>
    )
}

export function FreeNowLine({ count }: { count: number }) {
    return <p className="text-sm text-muted-foreground" data-free-now>{freeNowLine(count)}</p>
}

export function JoinEmptyBar({ count, join }: { count: number | null; join: ReactNode }) {
    if (count === null && !join) return null
    return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 shrink-0" data-join-empty-bar>
            {join}
            {count !== null && <FreeNowLine count={count} />}
        </div>
    )
}
