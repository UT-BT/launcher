import { useEffect, useState } from 'react'
import { isDayOver, SECOND_MS, untilNextSecond } from './dailyMapClock'

export function useServerClock(clockOffsetMs: number): number {
    const [now, setNow] = useState(Date.now)

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>
        const waitForNextSecond = () => {
            timer = setTimeout(() => {
                setNow(Date.now())
                waitForNextSecond()
            }, untilNextSecond(Date.now() + clockOffsetMs))
        }
        waitForNextSecond()
        return () => clearTimeout(timer)
    }, [clockOffsetMs])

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
        const timer = setInterval(check, SECOND_MS)
        check()
        return () => clearInterval(timer)
    }, [endsAt, clockOffsetMs, watched])

    return over === watched
}
