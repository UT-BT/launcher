import { useRef, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/app/components/ui/tooltip'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/app/components/ui/dropdown-menu'

export interface SplitAction {
    id: string
    label: string
    name?: string
    hint: string | null
    disabledReason: string | null
    busy?: boolean
    icon: ReactNode
    accent: boolean
    onSelect: () => void
}

const SEGMENT =
    'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap py-1 touch:min-h-11 text-xs font-medium border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'

const ACCENT =
    'border-accent-500/30 bg-accent-500/10 text-accent-300 hover:bg-accent-500/25 hover:text-accent-100 hover:border-accent-500/50 data-[state=open]:bg-accent-500/25'

const QUIET =
    'border-hairline/10 bg-hairline/5 text-muted-foreground hover:bg-hairline/10 hover:text-foreground hover:border-hairline/20 data-[state=open]:bg-hairline/10'

export const usableAction = (action: SplitAction) => action.disabledReason === null && !action.busy

export function primaryAction(actions: readonly SplitAction[]): SplitAction | null {
    return actions.find(usableAction) ?? actions[0] ?? null
}

function Hinted({ hint, children }: { hint: string | null; children: ReactNode }) {
    if (!hint) return <>{children}</>
    return (
        <Tooltip content={hint} side="top">
            <span className="inline-flex">{children}</span>
        </Tooltip>
    )
}

export function SplitActionButton({ actions, menuLabel }: { actions: readonly SplitAction[]; menuLabel: string }) {
    const chose = useRef(false)
    const primary = primaryAction(actions)
    if (!primary) return null
    const tone = primary.accent ? ACCENT : QUIET
    const single = actions.length === 1
    return (
        <div className="inline-flex shrink-0 items-stretch" data-split-action={primary.id}>
            <Hinted hint={primary.disabledReason ?? primary.hint}>
                <button
                    type="button"
                    aria-label={primary.name}
                    disabled={!usableAction(primary)}
                    onClick={primary.onSelect}
                    className={cn(SEGMENT, tone, 'px-2', single ? 'rounded-md' : 'rounded-l-md')}
                >
                    {primary.icon}
                    {primary.label}
                </button>
            </Hinted>
            {!single && (
                <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            aria-label={menuLabel}
                            disabled={!actions.some(usableAction)}
                            className={cn(SEGMENT, tone, 'justify-center rounded-r-md border-l-0 px-1 touch:min-w-11')}
                            data-split-menu
                        >
                            <ChevronDown aria-hidden className="size-3.5" />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        align="end"
                        className="min-w-[11rem] max-w-[18rem]"
                        onCloseAutoFocus={event => {
                            if (!chose.current) return
                            chose.current = false
                            event.preventDefault()
                        }}
                    >
                        {actions.map(action => (
                            <DropdownMenuItem
                                key={action.id}
                                disabled={!usableAction(action)}
                                onSelect={() => {
                                    chose.current = true
                                    action.onSelect()
                                }}
                                className="items-start text-muted-foreground focus:bg-hairline/10 focus:text-foreground cursor-pointer touch:min-h-11 [&_svg]:size-3.5"
                                data-split-item={action.id}
                            >
                                <span className="mt-0.5 inline-flex">{action.icon}</span>
                                <span className="flex min-w-0 flex-col">
                                    <span>{action.name ?? action.label}</span>
                                    {action.disabledReason && <span className="text-xs text-muted-foreground" data-split-reason>{action.disabledReason}</span>}
                                </span>
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
        </div>
    )
}
