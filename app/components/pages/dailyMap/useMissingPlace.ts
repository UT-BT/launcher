import { useCallback, useState } from 'react'
import type { FetchRanking } from '@/app/components/pages/rushRating/useRushRanking'
import { isMissingPlace } from './rankings'

export function useMissingPlace<Row, About>(fetchRanking: FetchRanking<Row, About>, place: string, refreshCount: number) {
    const request = `${place} ${refreshCount}`
    const [missingRequest, setMissingRequest] = useState<string | null>(null)

    const fetchOrReport = useCallback<FetchRanking<Row, About>>(
        (accessToken, params, signal) => fetchRanking(accessToken, params, signal).catch((error: unknown) => {
            if (!signal.aborted && isMissingPlace(error)) setMissingRequest(request)
            throw error
        }),
        [fetchRanking, request],
    )

    return { missing: missingRequest === request, fetchRanking: fetchOrReport }
}
