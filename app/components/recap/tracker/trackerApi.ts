import { apiGet, type RecapViewPatch, type RecapViewStart } from '@/app/utils/api'

export async function startView(accessToken: string, year: number, playerId: string, start: RecapViewStart): Promise<{ id: string } | null> {
    const data = await apiGet<{ view: { id: string } | null }>(`/recap/${year}/${encodeURIComponent(playerId)}/views`, { token: accessToken, method: 'POST', body: start })
    return data.view ?? null
}

export async function patchView(accessToken: string, viewId: string, patch: RecapViewPatch, keepalive: boolean): Promise<void> {
    await apiGet(`/recap/views/${encodeURIComponent(viewId)}`, { token: accessToken, method: 'PATCH', body: patch, keepalive })
}

export async function saveTimeZone(accessToken: string, timeZone: string): Promise<void> {
    await apiGet('/recap/me/preferences', { token: accessToken, method: 'PUT', body: { time_zone: timeZone } })
}
