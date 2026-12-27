import {
    ApiError,
    apiErrorFor,
    apiErrorFromBody,
    apiGet,
    apiGetList,
    apiRequest,
    apiUpload,
    isAbortError,
    type UploadProgress,
} from './api'
import { MAP_UPLOAD_ERROR_CODES, type Draft, type DraftAcknowledgements, type DraftDeleted, type DraftSummary, type DraftUploadResult, type MapUploadErrorCode, type PublishStarted, type VersionMode } from '@/app/utils/mapUploadTypes'
import type { DriftRow, Publish, PublishSummary } from '@/app/utils/mapUploadTypes'

export const MAP_ARCHIVE_MAX_LABEL = '1 GB'
export const MAP_ARCHIVE_MAX_BYTES = 1024 * 1024 * 1024

export interface MapArchiveUploadOptions {
    signal?: AbortSignal
    onProgress?: (progress: UploadProgress) => void
}

export function uploadMapArchive(token: string, archive: Blob, filename: string, opts: MapArchiveUploadOptions = {}): Promise<DraftUploadResult> {
    const form = new FormData()
    form.append('archive', archive, filename)
    return apiUpload<DraftUploadResult>('/admin/map-uploads', form, { token, signal: opts.signal, onProgress: opts.onProgress })
}

export async function fetchMapUploadDrafts(token: string, signal?: AbortSignal): Promise<DraftSummary[]> {
    return apiGetList<DraftSummary>('/admin/map-uploads/drafts', { token, signal })
}

export async function fetchMapUploadDraft(token: string, draftId: number, signal?: AbortSignal): Promise<Draft> {
    return apiGet<Draft>(`/admin/map-uploads/drafts/${draftId}`, { token, signal })
}

export async function discardMapUploadDraft(token: string, draftId: number): Promise<DraftDeleted> {
    return apiGet<DraftDeleted>(`/admin/map-uploads/drafts/${draftId}`, { token, method: 'DELETE' })
}

export interface MapUploadDraftPatch {
    map_name?: string
    author_str?: string | null
    author_ref?: string | null
    difficulty?: number | null
    tags?: string[]
    changelog?: string
    required_players?: number | null
    version_target?: string | null
    version_mode?: VersionMode | null
    acknowledgements?: Partial<DraftAcknowledgements>
}

export async function patchMapUploadDraft(token: string, draftId: number, patch: MapUploadDraftPatch): Promise<Draft> {
    return apiGet<Draft>(`/admin/map-uploads/drafts/${draftId}`, { token, method: 'PATCH', body: patch })
}

export function uploadMapUploadScreenshot(token: string, draftId: number, image: Blob, filename: string): Promise<Draft> {
    const form = new FormData()
    form.append('file', image, filename)
    return apiUpload<Draft>(`/admin/map-uploads/drafts/${draftId}/screenshot`, form, { token, method: 'PUT' })
}

export async function selectEmbeddedMapUploadScreenshot(token: string, draftId: number): Promise<Draft> {
    return apiGet<Draft>(`/admin/map-uploads/drafts/${draftId}/screenshot/embedded`, { token, method: 'POST' })
}

export async function removeMapUploadScreenshot(token: string, draftId: number): Promise<Draft> {
    return apiGet<Draft>(`/admin/map-uploads/drafts/${draftId}/screenshot`, { token, method: 'DELETE' })
}

export async function fetchMapUploadScreenshot(token: string, draftId: number, source: 'staged' | 'embedded', signal?: AbortSignal): Promise<Blob | null> {
    const res = await apiRequest(`/admin/map-uploads/drafts/${draftId}/screenshot?source=${source}`, { token, signal })
    if (res.status === 404) return null
    if (!res.ok) throw await apiErrorFor(res)
    return res.blob()
}

export type PublishDraftResult =
    | { kind: 'started'; publishId: number }
    | { kind: 'invalid'; draft: Draft }

export async function publishMapUploadDraft(token: string, draftId: number): Promise<PublishDraftResult> {
    const res = await apiRequest(`/admin/map-uploads/drafts/${draftId}/publish`, { token, method: 'POST' })
    const body = await res.json().catch(() => undefined) as { success?: boolean; code?: string; data?: unknown } | undefined
    if (res.status === 409 && body?.code === 'draft_invalid' && body.data && typeof body.data === 'object') {
        return { kind: 'invalid', draft: body.data as Draft }
    }
    if (!res.ok) throw apiErrorFromBody(res.status, body)
    const started = body?.success ? body.data as PublishStarted | undefined : undefined
    if (typeof started?.publish_id !== 'number') throw new Error('Invalid response format from server')
    return { kind: 'started', publishId: started.publish_id }
}

const MAP_UPLOAD_ERROR_MESSAGES: { [K in MapUploadErrorCode]: string } = {
    no_map: 'This archive has no map in it. It needs at least one .unr file.',
    bad_archive: 'This archive could not be opened. Check that it is a working zip, rar or 7z file.',
    draft_invalid: 'The draft no longer passes its checks. Fix the blocks in the report and try again.',
    too_early: 'It is too early to force this map live. Wait until the force option opens.',
    stragglers_changed: 'The hosts still missing the map have changed. Check the list and confirm again.',
    not_distributing: 'This publish is no longer waiting on hosts, so it cannot be forced live.',
}

function isMapUploadErrorCode(code: string | undefined): code is MapUploadErrorCode {
    return !!code && (MAP_UPLOAD_ERROR_CODES as readonly string[]).includes(code)
}

export function mapUploadErrorMessage(e: unknown): string {
    if (isAbortError(e)) return 'The upload was cancelled.'
    if (e instanceof ApiError) {
        if (e.status === 413) return e.serverMessage ?? `This archive is over the ${MAP_ARCHIVE_MAX_LABEL} upload limit.`
        if (isMapUploadErrorCode(e.reason)) return MAP_UPLOAD_ERROR_MESSAGES[e.reason]
        if (e.status === 404) return 'This draft no longer exists. It may have been discarded or have expired.'
    }
    if (e instanceof Error && e.message) return e.message
    return 'Something went wrong. Please try again.'
}

export const MAP_UPLOAD_PUBLISHES_LIMIT = 20

export async function fetchMapUploadPublishes(token: string, signal?: AbortSignal, limit = MAP_UPLOAD_PUBLISHES_LIMIT): Promise<PublishSummary[]> {
    return apiGetList<PublishSummary>(`/admin/map-uploads/publishes?limit=${limit}`, { token, signal })
}

export async function fetchMapUploadPublish(token: string, publishId: number, signal?: AbortSignal): Promise<Publish> {
    return apiGet<Publish>(`/admin/map-uploads/publishes/${publishId}`, { token, signal })
}

export interface ForceActivateInput {
    confirm_hosts: string[]
}

export async function forceActivateMapUploadPublish(token: string, publishId: number, input: ForceActivateInput): Promise<Publish> {
    return apiGet<Publish>(`/admin/map-uploads/publishes/${publishId}/force-activate`, { token, method: 'POST', body: input })
}

export async function fetchMapUploadDrift(token: string, signal?: AbortSignal): Promise<DriftRow[]> {
    return apiGetList<DriftRow>('/admin/map-uploads/drift', { token, signal })
}
