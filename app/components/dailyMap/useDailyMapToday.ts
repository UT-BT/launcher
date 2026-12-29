import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchDailyMapToday, type DailyMapToday } from '@/app/utils/dailyMapApi'
import { clockSample } from '@/app/components/pages/events/pickban/clockOffset'
import { reloadDelay } from './dailyMapClock'
import { useDayOver } from './useServerClock'

export interface DailyMapTodayCache {
    today: DailyMapToday
    clockOffsetMs: number
    viewerId: string | null
}

interface DailyMapTodayOptions {
    accessToken: string
    viewerId: string | null
    cache: DailyMapTodayCache | null
    onCacheChange: (cache: DailyMapTodayCache) => void
    refreshCount: number
}

export interface DailyMapTodayResult {
    today: DailyMapToday | null
    clockOffsetMs: number
    loading: boolean
    failed: boolean
    newDays: number
    reload: () => void
}

export function useDailyMapToday({ accessToken, viewerId, cache, onCacheChange, refreshCount }: DailyMapTodayOptions): DailyMapTodayResult {
    const shown = cache?.viewerId === viewerId ? cache : null
    const endsAt = shown?.today.next_starts_at
    const clockOffsetMs = shown?.clockOffsetMs ?? 0

    const [reloads, setReloads] = useState(0)
    const [newDays, setNewDays] = useState(0)
    const [settled, setSettled] = useState<{ request: string; failed: boolean } | null>(null)
    const lastEnd = useRef(endsAt)
    const tries = useRef(0)

    const request = JSON.stringify([viewerId, refreshCount, reloads])
    const loading = settled?.request !== request
    const reload = useCallback(() => setReloads(count => count + 1), [])

    useEffect(() => {
        const controller = new AbortController()
        const sentAt = Date.now()
        fetchDailyMapToday(accessToken, controller.signal)
            .then(today => {
                if (controller.signal.aborted) return
                onCacheChange({ today, clockOffsetMs: clockSample(today.server_now, sentAt, Date.now()) ?? 0, viewerId })
                if (lastEnd.current !== today.next_starts_at) {
                    tries.current = 0
                    if (lastEnd.current !== undefined) setNewDays(count => count + 1)
                    lastEnd.current = today.next_starts_at
                }
                setSettled({ request, failed: false })
            })
            .catch(() => {
                if (!controller.signal.aborted) setSettled({ request, failed: true })
            })
        return () => controller.abort()
    }, [accessToken, viewerId, request, onCacheChange])

    const dayOver = useDayOver(endsAt, clockOffsetMs)

    useEffect(() => {
        if (!dayOver || loading) return
        const timer = setTimeout(() => {
            tries.current += 1
            reload()
        }, reloadDelay(tries.current, Math.random()))
        return () => clearTimeout(timer)
    }, [dayOver, loading, reload])

    return { today: shown?.today ?? null, clockOffsetMs, loading, failed: !loading && settled.failed, newDays, reload }
}
