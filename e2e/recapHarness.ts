import { expect, type BrowserContext, type Page, type Route } from '@playwright/test'
import type { CommunityRecap, PlayerRecap, RecapAnalytics, RecapPreferences, RecapStatus, RecapViewProgress } from '../app/utils/api'
import { signedInStorage, sessionRoutes } from './mobile/fixtures/synthetic/session'
import type { Person } from './mobile/fixtures/synthetic/people'

const CORS = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
}

const NOT_FOUND = 'The requested URL was not found on the server. If you entered the URL manually please check your spelling and try again.'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')

export interface RecapApiSetup {
    status: RecapStatus | null
    players?: PlayerRecap[]
    community?: CommunityRecap[]
    years?: { [userId: string]: number[] }
    analytics?: RecapAnalytics
    viewer?: Person
}

export interface RecapApiCall {
    method: string
    path: string
    body: unknown
}

export interface RecapFakeApi {
    calls: () => RecapApiCall[]
    callsTo: (method: string, path: string | RegExp) => RecapApiCall[]
    setStatus: (status: RecapStatus | null) => void
}

type Reply = { status?: number; json?: unknown; png?: true }

function ok(data: unknown): Reply {
    return { json: { success: true, data } }
}

function notFound(): Reply {
    return { status: 404, json: { success: false, error: NOT_FOUND } }
}

function bodyOf(route: Route): unknown {
    const raw = route.request().postData()
    if (!raw) return undefined
    try {
        return JSON.parse(raw)
    } catch {
        return raw
    }
}

function fallback(path: string): Reply {
    if (path === '/v2/summary') return ok({ global: { newMaps: 0, newRecords: 0 }, achievements: [], recentWorldRecords: [], newMaps: [], latestPatch: null })
    if (path.endsWith('/count')) return ok({ count: 0 })
    return ok([])
}

export async function serveRecapApi(target: BrowserContext | Page, setup: RecapApiSetup): Promise<RecapFakeApi> {
    let status = setup.status
    const players = new Map((setup.players ?? []).map(recap => [`${recap.year}/${recap.player.id}`, recap]))
    const community = new Map((setup.community ?? []).map(recap => [String(recap.year), recap]))
    const preferences: RecapPreferences = { hidden: status?.me?.hidden ?? false, time_zone: status?.me?.time_zone ?? null }
    const views = new Map<string, RecapViewProgress>()
    const calls: RecapApiCall[] = []
    const session = setup.viewer ? sessionRoutes(0, setup.viewer) : []

    await target.addInitScript(storage => {
        localStorage.setItem('utbt:analyticsConsent:v1', 'denied')
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value)
    }, setup.viewer ? signedInStorage(setup.viewer) : {})

    const recapReply = (method: string, path: string, body: unknown): Reply => {
        if (method === 'GET' && path === '/recap/status') return status ? ok({ status }) : notFound()
        if (!status) return notFound()
        if (method === 'PUT' && path === '/recap/me/preferences') {
            Object.assign(preferences, body)
            return ok({ preferences })
        }
        if (method === 'GET' && path === '/recap/admin/views') return setup.analytics ? ok({ analytics: setup.analytics }) : notFound()
        if (method === 'POST' && path === '/recap/admin/recompute') {
            const request = body as { year: number; user_id: string; community?: boolean }
            const recap = players.get(`${request.year}/${request.user_id}`)
            return ok({ recompute: { year: request.year, user_id: request.user_id, tier: recap?.tier ?? null, computed_at: recap?.computed_at ?? null, community: !!request.community } })
        }
        const viewPatch = /^\/recap\/views\/([^/]+)$/.exec(path)
        if (method === 'PATCH' && viewPatch) {
            const view = views.get(viewPatch[1])
            if (!view) return notFound()
            const patch = body as { furthest_slide?: RecapViewProgress['furthest_slide']; finished?: true; card_download?: true; link_copy?: true }
            if (patch.furthest_slide) view.furthest_slide = patch.furthest_slide
            if (patch.finished) view.finished = true
            if (patch.card_download) view.card_downloads += 1
            if (patch.link_copy) view.link_copies += 1
            return ok({ view })
        }
        const userYears = /^\/recap\/users\/([^/]+)$/.exec(path)
        if (method === 'GET' && userYears) return ok({ years: setup.years?.[userYears[1]] ?? [] })
        const nested = /^\/recap\/(\d{4})(?:\/([^/]+))?(\/card\.png|\/views)?$/.exec(path)
        if (!nested) return notFound()
        const [, year, userId, tail] = nested
        if (!userId) return method === 'GET' && community.has(year) ? ok({ recap: community.get(year) }) : notFound()
        const recap = players.get(`${year}/${userId}`)
        if (!recap) return notFound()
        if (method === 'GET' && !tail) return ok({ recap })
        if (method === 'GET' && tail === '/card.png') return { png: true }
        if (method === 'POST' && tail === '/views') {
            const id = `00000000-0000-4000-8000-${String(views.size + 1).padStart(12, '0')}`
            views.set(id, { id, furthest_slide: null, finished: false, card_downloads: 0, link_copies: 0 })
            return ok({ view: { id } })
        }
        return notFound()
    }

    const fulfil = (route: Route, reply: Reply) => {
        if (reply.png) {
            return route.fulfill({ status: 200, headers: { ...CORS, 'content-disposition': 'attachment' }, contentType: 'image/png', body: PNG })
        }
        return route.fulfill({ status: reply.status ?? 200, headers: CORS, json: reply.json })
    }

    await target.route(/https:\/\/(api|gateway)\.utbt\.net\/.*/, async route => {
        const request = route.request()
        const method = request.method()
        if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
        const url = new URL(request.url())
        if (url.hostname === 'gateway.utbt.net') {
            if (url.pathname.endsWith('/avatar')) return route.fulfill({ status: 404, headers: CORS, body: '' })
            return route.fulfill({ headers: CORS, json: [] })
        }
        const path = decodeURIComponent(url.pathname).replace(/\/$/, '')
        if (path.startsWith('/recap/') || path === '/recap') {
            const body = bodyOf(route)
            calls.push({ method, path, body })
            return fulfil(route, recapReply(method, path, body))
        }
        const signedIn = session.find(candidate => candidate.path === path)
        if (signedIn && typeof signedIn.reply !== 'function') return fulfil(route, { status: signedIn.reply.status, json: signedIn.reply.json })
        return fulfil(route, fallback(path))
    })

    return {
        calls: () => [...calls],
        callsTo: (method, path) => calls.filter(call => call.method === method && (typeof path === 'string' ? call.path === path : path.test(call.path))),
        setStatus: next => {
            status = next
        },
    }
}

export async function stepToSlide(page: Page, key: string, timeout = 90_000): Promise<void> {
    const slide = page.locator('[data-recap-story] [data-story-slide]')
    await expect(slide).toHaveAttribute('data-story-slide', /.+/, { timeout: 20_000 })
    const deadline = Date.now() + timeout
    while (Date.now() < deadline) {
        if (await slide.getAttribute('data-story-slide') === key) return
        const index = await slide.getAttribute('data-story-index')
        await page.keyboard.press('ArrowRight')
        await expect(slide).not.toHaveAttribute('data-story-index', index ?? '', { timeout: 5_000 })
    }
    throw new Error(`the story never reached the ${key} slide`)
}

export function chooser(page: Page) {
    return page.locator('[data-recap-story] [data-recap-chooser]')
}
