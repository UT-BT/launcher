export const DRAFT_STATUSES = ['analyzing', 'ready', 'invalid', 'published'] as const
export type DraftStatus = (typeof DRAFT_STATUSES)[number]

export const PUBLISH_STATES = [
    'validating',
    'storing',
    'compressing',
    'registering',
    'distributing',
    'active',
    'failed',
] as const
export type PublishState = (typeof PUBLISH_STATES)[number]

export const PUBLISH_HOST_STATES = ['pending', 'installed', 'conflict', 'error'] as const
export type PublishHostState = (typeof PUBLISH_HOST_STATES)[number]

export const ACTIVATION_KINDS = ['auto', 'forced'] as const
export type ActivationKind = (typeof ACTIVATION_KINDS)[number]

export const VERSION_MODES = ['update', 'rework-retire', 'rework-keep-both'] as const
export type VersionMode = (typeof VERSION_MODES)[number]

export const FILE_DISPOSITIONS = ['install', 'skip-identical', 'keep-existing', 'dropped'] as const
export type FileDisposition = (typeof FILE_DISPOSITIONS)[number]

export const FILE_KINDS = ['map', 'texture', 'sound', 'music', 'code', 'companion', 'other'] as const
export type FileKind = (typeof FILE_KINDS)[number]

export const SCREENSHOT_SOURCES = ['embedded', 'upload', 'previous', 'none'] as const
export type ScreenshotSource = (typeof SCREENSHOT_SOURCES)[number]

export const DRIFT_LOCATION_STATES = ['present', 'conflict', 'error'] as const
export type DriftLocationState = (typeof DRIFT_LOCATION_STATES)[number]

export const BLOCK_CODES = [
    'bad_prefix',
    'bad_characters',
    'name_too_long',
    'name_taken',
    'missing_package',
    'host_only_package',
    'reserved_name',
    'collision_missing_objects',
    'collision_unverifiable',
    'code_package_unacknowledged',
    'version_target_invalid',
    'version_target_has_successor',
    'name_empty',
    'author_missing',
    'difficulty_missing',
    'dangerous_code',
    'forbidden_code',
    'code_review_pending',
    'code_review_flagged',
    'code_review_denied',
] as const
export type BlockCode = (typeof BLOCK_CODES)[number]

export const WARNING_CODES = [
    'required_players_mismatch',
    'no_screenshot',
    'code_package',
    'event_pool',
    'name_normalised',
    'code_hooks',
    'dangerous_code',
] as const
export type WarningCode = (typeof WARNING_CODES)[number]

export const CODE_CAPABILITIES = [
    'network', 'files', 'reflection', 'console', 'own_packages', 'computed_sink', 'native_code', 'undecodable',
] as const
export type CodeCapability = (typeof CODE_CAPABILITIES)[number]

export const CODE_REVIEW_STATUSES = ['pending', 'running', 'done', 'failed'] as const
export type CodeReviewStatus = (typeof CODE_REVIEW_STATUSES)[number]

export const CODE_REVIEW_VERDICTS = ['allow', 'review', 'deny'] as const
export type CodeReviewVerdict = (typeof CODE_REVIEW_VERDICTS)[number]

export const CODE_REVIEW_SEVERITIES = ['info', 'low', 'medium', 'high', 'critical'] as const
export type CodeReviewSeverity = (typeof CODE_REVIEW_SEVERITIES)[number]

export const CODE_REVIEW_RULES = ['1', '2', '3', '4', '5', '6', '7', '8', 'obfuscation', 'other'] as const
export type CodeReviewRule = (typeof CODE_REVIEW_RULES)[number]

export const ACKNOWLEDGEMENT_KEYS = ['code_package', 'dangerous_code', 'code_review', 'code_review_override'] as const

export const DROPPED_REASON_CODES = ['not_unreal', 'unreferenced', 'orphan_companion', 'companion_not_text'] as const
export type DroppedReasonCode = (typeof DROPPED_REASON_CODES)[number]

export const MAP_UPLOAD_ERROR_CODES = [
    'no_map',
    'bad_archive',
    'draft_invalid',
    'too_early',
    'stragglers_changed',
    'not_distributing',
] as const
export type MapUploadErrorCode = (typeof MAP_UPLOAD_ERROR_CODES)[number]

export interface MapUploadUser {
    id: string
    alias: string
}

export interface DraftFile {
    file: string
    kind: FileKind
    sha256: string
    size: number
    disposition: FileDisposition
    reason_code: DroppedReasonCode | null
    reason: string | null
}

export interface DraftBlock {
    code: BlockCode
    message: string
    package: string | null
    hosts: string[]
    objects: string[]
    capabilities: CodeCapability[]
}

export interface DraftWarning {
    code: WarningCode
    message: string
    package: string | null
}

export interface DraftMetadata {
    author_str: string | null
    author_ref: string | null
    author: string
    difficulty: number | null
    tags: string[]
    changelog: string
    required_players: number | null
    required_players_suggested: number
}

export interface DraftScreenshot {
    source: ScreenshotSource
    embedded_available: boolean
}

export interface DraftVersion {
    target: string | null
    mode: VersionMode | null
    candidates: string[]
}

export interface DraftAcknowledgements {
    code_package: boolean
    dangerous_code: boolean
    code_review: boolean
    code_review_override: string | null
}

export interface CodeReviewFinding {
    severity: CodeReviewSeverity
    rule: CodeReviewRule
    package: string
    class: string
    function: string
    evidence: string[]
    explanation: string
}

export interface CodeReviewGameplay {
    class: string
    description: string
}

export interface CodeReview {
    status: CodeReviewStatus
    verdict: CodeReviewVerdict | null
    reason: string | null
    summary: string
    gameplay: CodeReviewGameplay[]
    findings: CodeReviewFinding[]
    model: string | null
    finished_at: string | null
    override_reason: string | null
    cost_usd: number | null
    input_tokens: number | null
    output_tokens: number | null
}

export interface DraftReportData {
    code_review: CodeReview | null
}

export interface Draft {
    id: number
    status: DraftStatus
    map_name: string
    source_archive: string
    submitter: MapUploadUser
    created_by: MapUploadUser
    created_at: string
    updated_at: string
    expires_at: string
    files: DraftFile[]
    blocks: DraftBlock[]
    warnings: DraftWarning[]
    metadata: DraftMetadata
    screenshot: DraftScreenshot
    version: DraftVersion
    acknowledgements: DraftAcknowledgements
    report: DraftReportData
    publish_id: number | null
}

export interface DraftSummary {
    id: number
    status: DraftStatus
    map_name: string
    source_archive: string
    created_by: MapUploadUser
    created_at: string
    expires_at: string
    blocks_count: number
    warnings_count: number
    publish_id: number | null
}

export interface DraftUploadResult {
    draft_ids: number[]
}

export interface DraftDeleted {
    deleted: boolean
}

export interface PublishStarted {
    publish_id: number
}

export interface PublishHost {
    host: string
    state: PublishHostState
    detail: string | null
    updated_at: string
}

export interface PublishVersion {
    old_map: string | null
    mode: VersionMode | null
}

export interface Publish {
    id: number
    draft_id: number
    map_name: string
    state: PublishState
    error: string | null
    created_at: string
    updated_at: string
    activated_at: string | null
    activation: ActivationKind | null
    activated_by: MapUploadUser | null
    version: PublishVersion
    force_available_at: string | null
    hosts: PublishHost[]
}

export interface PublishSummary {
    id: number
    draft_id: number
    map_name: string
    state: PublishState
    error: string | null
    created_at: string
    activated_at: string | null
    activation: ActivationKind | null
    hosts_confirmed: number
    hosts_total: number
}

export interface DriftLocation {
    location: string
    sha256: string
    size: number
    state: DriftLocationState
    last_seen: string
}

export interface DriftRow {
    file: string
    locations: DriftLocation[]
}

export interface MapUploadErrorBody {
    success: false
    error: string
    code: MapUploadErrorCode
    data?: Draft
}
