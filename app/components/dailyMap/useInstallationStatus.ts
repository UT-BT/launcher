import { useEffect, useState } from 'react'
import { installationStatusOf } from '@/app/utils/dailyMapPlay'
import type { InstallationStatus } from '@/app/utils/playTogether'

const SETTLE_MS = 500

export function useInstallationStatus(): InstallationStatus {
    const [status, setStatus] = useState<InstallationStatus>(null)

    useEffect(() => {
        let alive = true
        let timer: ReturnType<typeof setTimeout> | undefined
        const check = () => {
            void window.conveyor.app.validateCurrentInstallation()
                .then(installationStatusOf, () => 'no-install' as const)
                .then(next => {
                    if (alive) setStatus(next)
                })
        }
        const checkSoon = () => {
            clearTimeout(timer)
            timer = setTimeout(check, SETTLE_MS)
        }
        const stopPatches = window.utPatch?.onPatchInstallStatus(({ status: patch }) => {
            if (patch === 'complete') checkSoon()
        })
        const stopPath = window.utPatch?.onInstallationPathUpdated(checkSoon)
        check()
        return () => {
            alive = false
            clearTimeout(timer)
            stopPatches?.()
            stopPath?.()
        }
    }, [])

    return status
}
