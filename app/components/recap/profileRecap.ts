import { apiGet, type RecapPreferences } from '@/app/utils/api'

export function profileRecapYears(years: unknown): number[] {
    const valid = Array.isArray(years) ? years.filter((year): year is number => Number.isInteger(year) && year > 0) : []
    return [...new Set(valid)].sort((a, b) => b - a)
}

export async function readProfileRecapYears(accessToken: string, userId: string, signal: AbortSignal): Promise<number[]> {
    const data = await apiGet<{ years: unknown }>(`/recap/users/${encodeURIComponent(userId)}`, { token: accessToken, signal })
    return profileRecapYears(data.years)
}

export async function writeRecapHidden(accessToken: string, hidden: boolean): Promise<boolean> {
    const data = await apiGet<{ preferences: RecapPreferences }>('/recap/me/preferences', { token: accessToken, method: 'PUT', body: { hidden } })
    return data.preferences.hidden
}
