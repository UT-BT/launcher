const DEFAULT_SITE_ORIGIN = 'https://utbt.net'

export function siteOrigin(configured: string | undefined): string {
    return (configured || DEFAULT_SITE_ORIGIN).replace(/\/$/, '')
}

export const SITE_ORIGIN = siteOrigin(import.meta.env.VITE_SITE_ORIGIN)
