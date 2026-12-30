import type { NavParams } from './NavigationContext'

export interface RouteTarget {
    view: string
    params: NavParams
}

export function viewToPath(view: string, params: NavParams): string {
    switch (view) {
        case 'home': return '/'
        case 'servers': return '/servers'
        case 'maps': return params.mapsNewOnly ? '/maps?new=1' : '/maps'
        case 'maps-detail': return `/maps/${encodeURIComponent(params.mapName ?? '')}`
        case 'players': return '/players'
        case 'player-detail': return `/players/${encodeURIComponent(String(params.playerId ?? ''))}`
        case 'teams': return '/teams'
        case 'team-detail': return `/teams/${encodeURIComponent(params.teamId ?? '')}`
        case 'events': return '/events'
        case 'event-detail': {
            const base = `/events/${encodeURIComponent(params.eventSlug ?? '')}`
            return params.eventTab ? `${base}?tab=${encodeURIComponent(params.eventTab)}` : base
        }
        case 'match-pickban':
            return `/events/${encodeURIComponent(params.eventSlug ?? '')}/matches/${encodeURIComponent(params.matchId ?? '')}`
        case 'event-team':
            return `/events/${encodeURIComponent(params.eventSlug ?? '')}/teams/${encodeURIComponent(params.eventTeamId ?? '')}`
        case 'world-records': return '/world-records'
        case 'cap-it-all': return '/cap-it-all'
        case 'rush-rating': {
            if (!params.rushTab) return '/rush-rating'
            const base = `/rush-rating?tab=${encodeURIComponent(params.rushTab)}`
            return params.rushPeriod ? `${base}&period=${encodeURIComponent(params.rushPeriod)}` : base
        }
        case 'map-of-the-day': {
            const query = Object.entries({ tab: params.dailyTab, board: params.dailyBoard, month: params.dailyMonth, day: params.dailyDay })
                .flatMap(([key, value]) => value ? `${key}=${encodeURIComponent(value)}` : [])
            return `/map-of-the-day${query.length > 0 ? `?${query.join('&')}` : ''}`
        }
        case 'cap-detail': return `/caps/${encodeURIComponent(params.capId ?? '')}`
        case 'team-cap-detail': return `/team-caps/${encodeURIComponent(params.teamCapId ?? '')}`
        case 'achievements': return '/achievements'
        case 'news': return '/news'
        case 'news-detail': return `/news/${encodeURIComponent(String(params.newsId ?? ''))}`
        case 'admin': return params.adminPage ? `/admin/${params.adminPage}` : '/admin'
        case 'run-compare': return params.compare ? `/compare?${params.compare}` : '/compare'
        case 'recap': return '/recap'
        case 'recap-year': return `/recap/${encodeURIComponent(String(params.year ?? ''))}`
        case 'recap-player':
            return `/recap/${encodeURIComponent(String(params.year ?? ''))}/${encodeURIComponent(String(params.playerId ?? ''))}`
        default: return '/'
    }
}

export function canonicalPath(view: string, params: NavParams): string {
    if (view !== 'run-compare') return viewToPath(view, params)
    const runs = (new URLSearchParams(params.compare ?? '').get('runs') ?? '').split(',').filter(Boolean)
    const sorted = [...new Set(runs)].sort()
    return sorted.length > 0 ? `/compare?runs=${sorted.join(',')}` : '/compare'
}

const RECAP_YEAR = /^\d{4}$/
const RUSH_PERIOD_TABS = ['month', 'year']

function decodeSegment(segment: string): string {
    try {
        return decodeURIComponent(segment)
    } catch {
        return segment
    }
}

function dailyMapParams(query: URLSearchParams): NavParams {
    const tab = query.get('tab')
    if (tab === 'past') {
        const day = query.get('day')
        return { dailyTab: tab, ...(day ? { dailyDay: day } : {}) }
    }
    if (tab !== 'leaderboards') return {}
    const board = query.get('board')
    if (board === 'total') return { dailyTab: tab, dailyBoard: board }
    if (board !== 'month') return { dailyTab: tab }
    const month = query.get('month')
    return { dailyTab: tab, dailyBoard: board, ...(month ? { dailyMonth: month } : {}) }
}

export function pathToNav(pathname: string, search: string): RouteTarget {
    const segments = pathname.split('/').filter(Boolean).map(decodeSegment)
    const query = new URLSearchParams(search)

    if (segments.length === 0) return { view: 'home', params: {} }

    const [head, second, third, fourth] = segments
    switch (head) {
        case 'servers': return { view: 'servers', params: {} }
        case 'maps':
            if (second) return { view: 'maps-detail', params: { mapName: second } }
            return { view: 'maps', params: query.get('new') === '1' ? { mapsNewOnly: true } : {} }
        case 'players':
            if (second) return { view: 'player-detail', params: { playerId: second } }
            return { view: 'players', params: {} }
        case 'teams':
            if (second) return { view: 'team-detail', params: { teamId: second } }
            return { view: 'teams', params: {} }
        case 'events': {
            if (second) {
                if (third === 'matches' && fourth && segments.length === 4) {
                    return { view: 'match-pickban', params: { eventSlug: second, matchId: fourth } }
                }
                if (third === 'teams' && fourth && segments.length === 4) {
                    return { view: 'event-team', params: { eventSlug: second, eventTeamId: fourth } }
                }
                const tab = query.get('tab')
                return { view: 'event-detail', params: { eventSlug: second, ...(tab ? { eventTab: tab } : {}) } }
            }
            return { view: 'events', params: {} }
        }
        case 'world-records': return { view: 'world-records', params: {} }
        case 'cap-it-all': return { view: 'cap-it-all', params: {} }
        case 'rush-rating': {
            const tab = query.get('tab')
            if (!tab || tab === 'overall') return { view: 'rush-rating', params: {} }
            const period = RUSH_PERIOD_TABS.includes(tab) ? query.get('period') : null
            return { view: 'rush-rating', params: { rushTab: tab, ...(period ? { rushPeriod: period } : {}) } }
        }
        case 'map-of-the-day': return { view: 'map-of-the-day', params: dailyMapParams(query) }
        case 'caps':
            if (second) return { view: 'cap-detail', params: { capId: second } }
            return { view: 'home', params: {} }
        case 'team-caps':
            if (second) return { view: 'team-cap-detail', params: { teamCapId: second } }
            return { view: 'home', params: {} }
        case 'achievements': return { view: 'achievements', params: {} }
        case 'friends': return { view: 'home', params: { friendsDock: true } }
        case 'news': {
            if (second) {
                const newsId = Number(second)
                if (Number.isFinite(newsId)) return { view: 'news-detail', params: { newsId } }
            }
            return { view: 'news', params: {} }
        }
        case 'admin': return { view: 'admin', params: { adminPage: second } }
        case 'compare': {
            if (segments.length !== 1) return { view: 'home', params: {} }
            const compare = search.replace(/^\?/, '')
            return { view: 'run-compare', params: compare ? { compare } : {} }
        }
        case 'recap': {
            if (!second || !RECAP_YEAR.test(second)) return { view: 'recap', params: {} }
            const year = Number(second)
            if (third && segments.length === 3) return { view: 'recap-player', params: { year, playerId: third } }
            return { view: 'recap-year', params: { year } }
        }
        default: return { view: 'home', params: {} }
    }
}
