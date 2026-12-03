import { useEffect, useState } from 'react'
import { Gift } from 'lucide-react'
import { MetaPill } from '@/app/components/shared/MetaPill'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { platformAuth } from '@/app/platform'
import { useRecapStatus } from './RecapStatusProvider'
import { readProfileRecapYears } from './profileRecap'

export function RecapProfileChip({ userId }: { userId: string | number }) {
    const { status, settled } = useRecapStatus()
    const { navigate } = useNavigation()
    const live = settled && !!status?.live
    const playerId = String(userId)
    const [found, setFound] = useState<{ playerId: string; years: number[] }>()

    useEffect(() => {
        if (!live) return
        const controller = new AbortController()
        void platformAuth.getProfile()
            .then(profile => readProfileRecapYears(profile?.accessToken ?? '', playerId, controller.signal))
            .then(years => {
                if (!controller.signal.aborted) setFound({ playerId, years })
            })
            .catch(() => undefined)
        return () => controller.abort()
    }, [live, playerId])

    const years = live && found?.playerId === playerId ? found.years : []
    if (years.length === 0) return null

    return (
        <MetaPill
            icon={Gift}
            label="Recap"
            value={years.join(' · ')}
            tone="accent"
            onClick={() => navigate('recap-player', { year: years[0], playerId, source: 'profile' })}
        />
    )
}
