import { useEffect, useState } from 'react'
import { platformAuth } from '@/app/platform'
import { ApiError, apiRequest } from '@/app/utils/api'

const KEPT_CARDS = 6

const cards = new Map<string, Promise<Blob>>()

async function signedInViewer(): Promise<{ token: string; id: string }> {
    try {
        const profile = await platformAuth.getProfile()
        return { token: profile?.accessToken ?? '', id: profile?.discordId ?? '' }
    } catch {
        return { token: '', id: '' }
    }
}

async function requestCard(url: string, token: string): Promise<Blob> {
    const response = await apiRequest(url, { token })
    if (!response.ok) throw new ApiError(response.status, undefined, `Card download failed (${response.status})`)
    return response.blob()
}

function remember(key: string, card: Promise<Blob>) {
    cards.set(key, card)
    card.catch(() => {
        if (cards.get(key) === card) cards.delete(key)
    })
    while (cards.size > KEPT_CARDS) cards.delete(cards.keys().next().value as string)
}

export async function loadSummaryCard(url: string): Promise<Blob> {
    const viewer = await signedInViewer()
    const key = `${viewer.id}|${url}`
    const known = cards.get(key)
    if (known) return known
    const card = requestCard(url, viewer.token)
    remember(key, card)
    return card
}

export function usePreloadedSummaryCard(url: string | null) {
    useEffect(() => {
        if (url) void loadSummaryCard(url).catch(() => undefined)
    }, [url])
}

export type SummaryCardImage = { src: string | null; failed: boolean }

export function useSummaryCardImage(url: string): SummaryCardImage {
    const [shown, setShown] = useState<SummaryCardImage & { url: string }>({ url: '', src: null, failed: false })

    useEffect(() => {
        let live = true
        let objectUrl: string | null = null
        loadSummaryCard(url).then(
            blob => {
                if (!live) return
                objectUrl = URL.createObjectURL(blob)
                setShown({ url, src: objectUrl, failed: false })
            },
            () => {
                if (live) setShown({ url, src: null, failed: true })
            },
        )
        return () => {
            live = false
            if (objectUrl) URL.revokeObjectURL(objectUrl)
        }
    }, [url])

    return shown.url === url ? { src: shown.src, failed: shown.failed } : { src: null, failed: false }
}
