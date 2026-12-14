import {
    DEFAULT_FILTERS,
    type FilterState,
    type Server,
} from '@/app/utils/server-utils'

export type ServerColumnId =
    | 'thumbnail' | 'map' | 'server' | 'player' | 'watching' | 'ping' | 'actions'

export interface ServerBrowserState {
    filters: FilterState
}

export interface ServerBrowserCaches {
    servers: Server[]
    lastRefreshIso: string | null
}

export const DEFAULT_SERVERS_STATE: ServerBrowserState = {
    filters: DEFAULT_FILTERS,
}

export const DEFAULT_SERVERS_CACHES: ServerBrowserCaches = {
    servers: [],
    lastRefreshIso: null,
}
