import { Modal } from '@/app/components/ui/modal'
import { groupPlayers, groupServersToWatch, type PlayAnswers, type PlayTarget } from '@/app/utils/playTogether'
import type { Server, SyncedGroup } from '@/app/utils/server-utils'
import { GROUP_PICKER_TITLES, GroupAskList, GroupPickerLine, GroupWatchList, type GroupPickerKind } from './GroupPickers'

export interface GroupPickerModalProps {
    kind: GroupPickerKind | null
    group: SyncedGroup
    selfId: string | null
    answers: PlayAnswers
    friendIds: ReadonlySet<string> | null
    onChoose: (target: PlayTarget, ask: boolean) => void
    onWatch: (server: Server, follow: string | null) => void
    onClose: () => void
}

export function GroupPickerModal({ kind, group, selfId, answers, friendIds, onChoose, onWatch, onClose }: GroupPickerModalProps) {
    if (!kind) return null
    return (
        <Modal
            isOpen
            onClose={onClose}
            title={GROUP_PICKER_TITLES[kind]}
            className="w-[95%] sm:w-[30rem] max-w-lg"
            offsetSidebar
        >
            <div className="space-y-3" data-group-picker={kind}>
                <GroupPickerLine kind={kind} />
                {kind === 'ask'
                    ? <GroupAskList players={groupPlayers(group, selfId, answers)} onChoose={onChoose} friendIds={friendIds} />
                    : <GroupWatchList servers={groupServersToWatch(group)} onWatch={onWatch} friendIds={friendIds} />}
            </div>
        </Modal>
    )
}

export default GroupPickerModal
