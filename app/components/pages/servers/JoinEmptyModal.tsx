import { useEffect, useMemo, useRef, useState } from 'react'
import { Modal } from '@/app/components/ui/modal'
import { capabilities } from '@/app/platform'
import { useDeviceEnvironment } from '@/app/device/useDeviceEnvironment'
import { useFreshServers } from '@/app/hooks/useFreshServers'
import { useRegionPicker } from '@/app/hooks/useRegionPicker'
import { desktopGamePort } from '@/app/hooks/useServerJoin'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import {
    JOIN_EMPTY, emptyChoices, firstKind, freeServers, joinEmptyServer, pickEmptyServer, specificChoices, type EmptyKind,
} from '@/app/utils/joinEmpty'
import type { Server } from '@/app/utils/server-utils'
import { saveSyncMode, type SyncMode } from '@/app/utils/syncMe'
import { WATCH_MESSAGES } from '@/app/components/friends/playWithGame'
import { JoinEmptyBody, JoinEmptyFooter } from './JoinEmptyView'

export interface JoinEmptyModalProps {
    seed: Server[]
    accessToken: string | null
    favoriteServerIds: ReadonlySet<string>
    onClose: () => void
    random?: () => number
}

function useSyncPrivacy(accessToken: string | null) {
    const sync = useSyncMe(accessToken)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const write = sync.write
    if (!accessToken || !sync.data) return null
    const onChange = (mode: SyncMode) => {
        setSaving(true)
        setError(null)
        void write(token => saveSyncMode(token, mode)).then(message => {
            setSaving(false)
            setError(message)
        })
    }
    return { mode: sync.data.mode, saving, error, onChange }
}

export function JoinEmptyModal({ seed, accessToken, favoriteServerIds, onClose, random = Math.random }: JoinEmptyModalProps) {
    const [initial] = useState(seed)
    const { servers, loading, listFailed } = useFreshServers(initial)
    const touch = useDeviceEnvironment(env => env.touch)
    const free = useMemo(() => freeServers(servers), [servers])
    const choices = useMemo(() => emptyChoices(free), [free])
    const listed = useMemo(() => specificChoices(free, favoriteServerIds), [free, favoriteServerIds])
    const bothKinds = choices.certified.length > 0 && choices.casual.length > 0
    const [picked, setPicked] = useState<EmptyKind | null>(null)
    const kind = bothKinds && picked ? picked : firstKind(choices)
    const picker = useRegionPicker(choices[kind], undefined, listed)
    const [joining, setJoining] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const privacy = useSyncPrivacy(accessToken)
    const alive = useRef(true)

    useEffect(() => {
        alive.current = true
        return () => {
            alive.current = false
        }
    }, [])

    const chosen = picker.mode === 'server' ? picker.server : null
    const canJoin = picker.mode === 'server' ? chosen !== null : picker.region !== null

    const join = () => {
        const target = chosen ?? (picker.mode === 'region' ? pickEmptyServer(picker.region?.items ?? [], random) : null)
        if (!target || joining) return
        setJoining(true)
        setError(null)
        void joinEmptyServer(desktopGamePort(), target.server).then(message => {
            if (!alive.current) return
            setJoining(false)
            if (message) setError(message)
            else onClose()
        })
    }

    return (
        <Modal
            isOpen
            onClose={onClose}
            title={JOIN_EMPTY}
            className="w-[95%] sm:w-[30rem] max-w-lg"
            offsetSidebar
            closeOnBackdrop={!joining}
            footer={<JoinEmptyFooter canJoin={canJoin} joining={joining} onCancel={onClose} onJoin={join} />}
        >
            <JoinEmptyBody
                loading={loading}
                picker={picker}
                kind={kind}
                bothKinds={bothKinds}
                onKind={setPicked}
                showPing={capabilities.ping}
                touch={touch}
                error={error ?? (listFailed && free.length === 0 ? WATCH_MESSAGES.noList : null)}
                privacy={privacy}
            />
        </Modal>
    )
}

export default JoinEmptyModal
