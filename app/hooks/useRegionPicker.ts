import { useMemo, useState } from 'react'
import {
    pickerMode, regionGroups, regionServers, selectedIn, selectedRegion, type Region, type RegionChoice, type RegionMode,
} from '@/app/utils/regionPicker'

export type { RegionMode }

export interface RegionPickerState<T extends RegionChoice> {
    regions: Region<T>[]
    region: Region<T> | null
    servers: T[]
    server: T | null
    mode: RegionMode
    setRegion: (key: string) => void
    setServer: (serverId: string) => void
    setMode: (mode: RegionMode) => void
}

export function useRegionPicker<T extends RegionChoice>(
    choices: readonly T[],
    failed?: ReadonlySet<string>,
    listed?: readonly T[],
): RegionPickerState<T> {
    const [regionKey, setRegion] = useState<string | null>(null)
    const [serverId, setServer] = useState<string | null>(null)
    const [specificIn, setSpecificIn] = useState<string | null>(null)
    const regions = useMemo(() => regionGroups(choices, failed), [choices, failed])
    const region = selectedRegion(regions, regionKey)
    const servers = regionServers(region, listed)
    const server = selectedIn(servers, serverId)
    const setMode = (next: RegionMode) => {
        const pinned = next === 'server' ? region?.key ?? null : null
        if (pinned) setRegion(pinned)
        setSpecificIn(pinned)
    }
    return { regions, region, servers, server, mode: pickerMode(region, specificIn), setRegion, setServer, setMode }
}
