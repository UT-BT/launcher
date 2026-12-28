import { useCallback, useMemo, useState } from 'react'
import { useRegisterPageRefresh } from '@/app/components/navigation/PageRefreshContext'
import { useRefreshCooldown } from '@/app/hooks/useRefreshCooldown'
import type { RushRatingPageCaches, RushRefresh } from './RushRatingPage.types'

export function useRushRefresh(): RushRefresh {
    const cooldown = useRefreshCooldown()
    const [count, setCount] = useState(0)
    const [loading, setLoading] = useState<Partial<Record<keyof RushRatingPageCaches, boolean>>>({})

    const onLoadingChange = useCallback<RushRefresh['onLoadingChange']>((list, isLoading) => {
        setLoading(prev => prev[list] === isLoading ? prev : { ...prev, [list]: isLoading })
    }, [])

    useRegisterPageRefresh({
        onRefresh: () => { cooldown.trigger(() => setCount(prev => prev + 1)) },
        refreshing: Object.values(loading).some(Boolean),
        disabled: !cooldown.canRefresh,
        tooltip: cooldown.canRefresh ? 'Refresh Data' : `Wait ${cooldown.remainingSeconds}s`,
    })

    return useMemo(() => ({ count, onLoadingChange }), [count, onLoadingChange])
}
