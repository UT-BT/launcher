import { useEffect, useState } from 'react'
import { isDayOver } from './dailyMapClock'

const TICK_MS = 1000

export function useServerClock(clockOffsetMs: number): number {
    const [now, setNow] = useState(Date.now)

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), TICK_MS)
        return () => clearInterval(timer)
    }, [])

    return now + clockOffsetMs
}

export function useDayOver(endsAt: string | undefined, clockOffsetMs: number): boolean {
    const watched = `${endsAt} ${clockOffsetMs}`
    const [over, setOver] = useState<string | null>(null)

    useEffect(() => {
        const check = () => {
            if (!isDayOver(endsAt, Date.now() + clockOffsetMs)) return
            setOver(watched)
            clearInterval(timer)
        }
        const timer = setInterval(check, TICK_MS)
        check()
        return () => clearInterval(timer)
    }, [endsAt, clockOffsetMs, watched])

    return over === watched
}
