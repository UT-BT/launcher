import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { fetchCelebration, type Celebration } from '@/app/utils/api'
import { fetchRushWinners } from '@/app/utils/rushApi'
import { userStateSettled } from '@/app/utils/userState'
import { BROADCAST_FONTS } from '@/app/components/broadcast/broadcastFonts'
import { celebrationTurn, holdTitlePrompt } from '@/app/components/rushTitles/dialogTurn'
import { hasSeenCelebration, isAutomatedBrowser, markCelebrationSeen } from './celebrationSeen'
import { ChampionsCelebration } from './ChampionsCelebration'
import { rushYearToCelebrate, type RushYearResult } from './rushYear'

const loadRushYearCelebration = () => import('./RushYearCelebration')
const RushYearCelebration = lazy(() => loadRushYearCelebration().then(m => ({ default: m.RushYearCelebration })))

const FONT_WAIT_MS = 1500

const SYNC_WAIT_MS = 4000

const RECENT_PERIODS = 26

function atMost(work: Promise<unknown>, ms: number): Promise<unknown> {
    return Promise.race([work, new Promise(resolve => window.setTimeout(resolve, ms))])
}

function accountSynced(): Promise<unknown> {
    return atMost(userStateSettled().catch(() => undefined), SYNC_WAIT_MS)
}

function fontsReady(): Promise<unknown> {
    const fonts = typeof document === 'undefined' ? undefined : document.fonts
    if (!fonts) return Promise.resolve()
    return atMost(Promise.all(BROADCAST_FONTS.map(font => fonts.load(font).catch(() => []))), FONT_WAIT_MS)
}

async function championsToCelebrate(signal: AbortSignal): Promise<Celebration | null> {
    const synced = accountSynced()
    const found = await fetchCelebration(signal)
    if (!found?.podium.some(({ place }) => place === 1)) return null
    await synced
    if (signal.aborted || hasSeenCelebration(found.slug)) return null
    await fontsReady()
    return found
}

async function unseenRushYear(signal: AbortSignal): Promise<RushYearResult | null> {
    const synced = accountSynced()
    const result = rushYearToCelebrate(await fetchRushWinners('', { limit: RECENT_PERIODS }, signal), Date.now())
    if (!result) return null
    await synced
    return hasSeenCelebration(result.id) ? null : result
}

function useDueRushYear(championsDone: boolean) {
    const [due, setDue] = useState<RushYearResult | null>(null)
    const [shown, setShown] = useState(false)

    useEffect(() => {
        if (isAutomatedBrowser()) return
        const controller = new AbortController()
        unseenRushYear(controller.signal)
            .then(result => { if (!controller.signal.aborted) setDue(result) })
            .catch(() => undefined)
        return () => controller.abort()
    }, [])

    useEffect(() => {
        if (!due) return
        return holdTitlePrompt()
    }, [due])

    useEffect(() => {
        if (!due || !championsDone) return
        const controller = new AbortController()
        const { signal } = controller
        Promise.all([loadRushYearCelebration(), fontsReady()])
            .then(() => celebrationTurn(signal))
            .then(() => {
                if (signal.aborted) return
                if (hasSeenCelebration(due.id)) return setDue(null)
                markCelebrationSeen(due.id)
                setShown(true)
            })
            .catch(() => { if (!signal.aborted) setDue(null) })
        return () => controller.abort()
    }, [due, championsDone])

    const close = useCallback(() => setDue(null), [])
    return { result: shown ? due : null, close }
}

interface CelebrationHostProps {
    onOpenStats: (slug: string) => void
    onOpenPastWinners: () => void
}

export function CelebrationHost({ onOpenStats, onOpenPastWinners }: CelebrationHostProps) {
    const [celebration, setCelebration] = useState<Celebration | null>(null)
    const [championsDone, setChampionsDone] = useState(false)
    const rushYear = useDueRushYear(championsDone)

    useEffect(() => {
        if (isAutomatedBrowser()) return
        const controller = new AbortController()
        const { signal } = controller
        championsToCelebrate(signal)
            .catch(() => null)
            .then(found => {
                if (signal.aborted) return
                if (!found) return setChampionsDone(true)
                markCelebrationSeen(found.slug)
                setCelebration(found)
            })
        return () => controller.abort()
    }, [])

    if (celebration) {
        return (
            <ChampionsCelebration
                celebration={celebration}
                onClose={() => {
                    setCelebration(null)
                    setChampionsDone(true)
                }}
                onOpenStats={() => onOpenStats(celebration.slug)}
            />
        )
    }

    if (!rushYear.result) return null

    return (
        <Suspense fallback={null}>
            <RushYearCelebration result={rushYear.result} onClose={rushYear.close} onOpenPastWinners={onOpenPastWinners} />
        </Suspense>
    )
}
