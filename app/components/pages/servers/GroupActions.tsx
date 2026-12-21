import { lazy, useState, type Ref } from 'react'
import { Eye } from 'lucide-react'
import { LazyModalGate } from '@/app/components/shared/LazyModalGate'
import { playWith } from '@/app/components/friends/playWithState'
import {
    GROUP_LINES, groupPlayOpen, groupServersToWatch, type PlayAnswers, type PlayTarget, type TogetherButton,
} from '@/app/utils/playTogether'
import type { Server, SyncedGroup } from '@/app/utils/server-utils'
import { SplitActionButton, type SplitAction } from '@/app/components/shared/SplitActionButton'
import { togetherAction } from './ServerCells'
import { GROUP_WATCH, type GroupPickerKind } from './GroupPickers'

const GroupPickerModal = lazy(() => import('./GroupPickerModal'))

export const GROUP_MENU = 'Join options for the synced group'

export interface GroupWatch {
    disabledReason: string | null
    onWatch: (server: Server, follow: string | null) => void
}

export function groupActions(together: TogetherButton | null, watch: GroupWatch | null, onPlay: () => void, onWatch: () => void): SplitAction[] {
    const actions: SplitAction[] = []
    if (together) {
        actions.push(togetherAction({ label: together.label, tooltip: together.tooltip, disabledReason: together.disabledReason, onOpen: onPlay }))
    }
    if (watch) {
        actions.push({
            id: 'watch',
            label: GROUP_WATCH,
            hint: GROUP_LINES.watchPick,
            disabledReason: watch.disabledReason,
            icon: <Eye aria-hidden className="size-3" />,
            accent: false,
            onSelect: onWatch,
        })
    }
    return actions
}

export interface GroupActionsProps {
    group: SyncedGroup
    together: TogetherButton | null
    watch: GroupWatch | null
    selfId: string | null
    answers: PlayAnswers
    servers: Server[]
    friendIds: ReadonlySet<string> | null
    actionsRef?: Ref<HTMLDivElement>
}

export function GroupActions({ group, together, watch, selfId, answers, servers, friendIds, actionsRef }: GroupActionsProps) {
    const [picker, setPicker] = useState<GroupPickerKind | null>(null)
    const watchable = watch !== null && groupServersToWatch(group).length > 0
    if (!together && !watchable) return null

    const play = () => {
        const open = together && groupPlayOpen(together)
        if (!open) return
        if (open.kind === 'pick') setPicker('ask')
        else playWith.open(open.target, servers)
    }

    const choose = (target: PlayTarget, ask: boolean) => {
        setPicker(null)
        playWith.open(target, servers, { ask })
    }

    const spectate = (server: Server, follow: string | null) => {
        setPicker(null)
        watch?.onWatch(server, follow)
    }

    const actions = groupActions(together, watchable ? watch : null, play, () => setPicker('watch'))

    return (
        <div ref={actionsRef} className="flex items-center justify-end gap-1" data-group-actions>
            <SplitActionButton actions={actions} menuLabel={GROUP_MENU} />
            <LazyModalGate open={picker !== null}>
                <GroupPickerModal
                    kind={picker}
                    group={group}
                    selfId={selfId}
                    answers={answers}
                    friendIds={friendIds}
                    onChoose={choose}
                    onWatch={spectate}
                    onClose={() => setPicker(null)}
                />
            </LazyModalGate>
        </div>
    )
}
