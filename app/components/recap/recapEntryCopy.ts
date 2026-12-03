import type { RecapStatus, ViewSource } from '@/app/utils/api'

export interface RecapEntryCopy {
    title: string
    line: string
    open: string
}

export function recapEntryCopy(status: RecapStatus | null, year: number): RecapEntryCopy {
    if (status?.me?.years.includes(year)) {
        return {
            title: `Your UTBT Recap ${year} is here`,
            line: `Your ${year} on UTBT in a few slides: your caps, your maps, your records.`,
            open: 'Open your Recap',
        }
    }
    return {
        title: `UTBT Recap ${year} is here`,
        line: `The community's ${year} on UTBT in a few slides: the caps, the maps, the records.`,
        open: 'Open the Recap',
    }
}

export interface RecapEntryTarget {
    view: 'recap-year'
    params: { year: number; source: Extract<ViewSource, 'banner' | 'popup'> }
}

export function recapEntryTarget(year: number, source: RecapEntryTarget['params']['source']): RecapEntryTarget {
    return { view: 'recap-year', params: { year, source } }
}
