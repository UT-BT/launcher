import { lazy, useState, type Ref } from 'react'
import { Eye } from 'lucide-react'
import { LazyModalGate } from '@/app/components/shared/LazyModalGate'
import { playWith } from '@/app/components/friends/playWithState'
import {
    GROUP_LINES, groupPlayOpen, groupServersToWatch, type PlayAnswers, type PlayTarget, type TogetherButton,
} from '@/app/utils/playTogether'
import type { Server, SyncedGroup } from '@/app/utils/server-utils'
import { PlayTogetherButton, RowButton } from './ServerCells'
import { GROUP_WATCH, type GroupPickerKind } from './GroupPickers'

const GroupPickerModal = lazy(() => import('./GroupPickerModal'))

export interface GroupWatch {
    disabledReason: string | null
    onWatch: (server: Server) => void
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

    const spectate = (server: Server) => {
        setPicker(null)
        watch?.onWatch(server)
    }

    return (
        <div ref={actionsRef} className="flex flex-wrap items-center justify-end gap-1" data-group-actions>
            {together && (
                <PlayTogetherButton
                    together={{ label: together.label, tooltip: together.tooltip, disabledReason: together.disabledReason, onOpen: play }}
                />
            )}
            {watch && watchable && (
                <RowButton
                    label={GROUP_WATCH}
                    tooltip={watch.disabledReason ?? GROUP_LINES.watchPick}
                    disabled={watch.disabledReason !== null}
                    onClick={() => setPicker('watch')}
                    icon={<Eye aria-hidden className="size-3" />}
                    accent={false}
                />
            )}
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
