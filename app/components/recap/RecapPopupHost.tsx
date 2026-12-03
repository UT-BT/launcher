import { useEffect, useRef, useState } from 'react'
import type { NavParams } from '@/app/components/navigation/NavigationContext'
import { isAutomatedBrowser } from '@/app/components/celebration/celebrationSeen'
import { userStateSettled } from '@/app/utils/userState'
import { useRecapStatus } from './RecapStatusProvider'
import { hasSeenRecapPopup, markRecapPopupSeen } from './recapSeen'
import { RecapPopup } from './RecapPopup'
import { recapEntryTarget } from './recapEntryCopy'

const SYNC_WAIT_MS = 4000

function atMost(work: Promise<unknown>, ms: number): Promise<unknown> {
    return Promise.race([work, new Promise(resolve => window.setTimeout(resolve, ms))])
}

function isStoryView(view: string): boolean {
    return view.startsWith('recap')
}

interface RecapPopupHostProps {
    view: string
    navigate: (view: string, params?: NavParams) => void
}

export function RecapPopupHost({ view, navigate }: RecapPopupHostProps) {
    const { status, settled } = useRecapStatus()
    const [shownYear, setShownYear] = useState<number | null>(null)
    const year = settled ? status?.featured?.year ?? null : null
    const onStory = useRef(isStoryView(view))

    useEffect(() => {
        onStory.current = isStoryView(view)
    }, [view])

    useEffect(() => {
        if (year === null || isAutomatedBrowser()) return
        let current = true
        void atMost(userStateSettled().catch(() => undefined), SYNC_WAIT_MS).then(() => {
            if (!current || hasSeenRecapPopup(year)) return
            markRecapPopupSeen(year)
            if (!onStory.current) setShownYear(year)
        })
        return () => {
            current = false
        }
    }, [year])

    if (shownYear === null) return null

    return (
        <RecapPopup
            year={shownYear}
            status={status}
            onClose={() => setShownYear(null)}
            onOpen={() => {
                const target = recapEntryTarget(shownYear, 'popup')
                navigate(target.view, target.params)
                setShownYear(null)
            }}
        />
    )
}
