import { useMemo, useState } from 'react'
import {
    pickerMode, regionGroups, selectedRegion, selectedServer, type Region, type RegionChoice, type RegionMode,
} from '@/app/utils/regionPicker'

export type { RegionMode }

export interface RegionPickerState<T extends RegionChoice> {
    regions: Region<T>[]
    region: Region<T> | null
    server: T | null
    mode: RegionMode
    setRegion: (key: string) => void
    setServer: (serverId: string) => void
    setMode: (mode: RegionMode) => void
}

export function useRegionPicker<T extends RegionChoice>(choices: readonly T[], failed?: ReadonlySet<string>): RegionPickerState<T> {
    const [regionKey, setRegion] = useState<string | null>(null)
    const [serverId, setServer] = useState<string | null>(null)
    const [specificIn, setSpecificIn] = useState<string | null>(null)
    const regions = useMemo(() => regionGroups(choices, failed), [choices, failed])
    const region = selectedRegion(regions, regionKey)
    const server = selectedServer(region, serverId)
    const setMode = (next: RegionMode) => {
        const pinned = next === 'server' ? region?.key ?? null : null
        if (pinned) setRegion(pinned)
        setSpecificIn(pinned)
    }
    return { regions, region, server, mode: pickerMode(region, specificIn), setRegion, setServer, setMode }
}
