import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { fetchRecapStatus, type RecapStatus } from '@/app/utils/api'

export interface RecapStatusValue {
    status: RecapStatus | null
    settled: boolean
    setMeHidden: (hidden: boolean) => void
}

const RecapStatusContext = createContext<RecapStatusValue>({ status: null, settled: false, setMeHidden: () => undefined })

let sessionRead: { user: string; read: Promise<RecapStatus | null> } | undefined

export function RecapStatusProvider({ accessToken = '', userId = '', children }: { accessToken?: string; userId?: string; children: ReactNode }) {
    const [loaded, setLoaded] = useState<{ user: string; status: RecapStatus | null }>()
    const token = useRef(accessToken)
    token.current = accessToken

    useEffect(() => {
        let current = true
        if (sessionRead?.user !== userId) sessionRead = { user: userId, read: fetchRecapStatus(token.current).catch(() => null) }
        void sessionRead.read.then(status => {
            if (current) setLoaded({ user: userId, status })
        })
        return () => {
            current = false
        }
    }, [userId])

    const value = useMemo<RecapStatusValue>(() => ({
        status: loaded?.status ?? null,
        settled: loaded?.user === userId,
        setMeHidden: hidden => {
            if (!loaded?.status?.me) return
            const status = { ...loaded.status, me: { ...loaded.status.me, hidden } }
            sessionRead = { user: loaded.user, read: Promise.resolve(status) }
            setLoaded({ user: loaded.user, status })
        },
    }), [loaded, userId])

    return <RecapStatusContext.Provider value={value}>{children}</RecapStatusContext.Provider>
}

export function useRecapStatus(): RecapStatusValue {
    return useContext(RecapStatusContext)
}
