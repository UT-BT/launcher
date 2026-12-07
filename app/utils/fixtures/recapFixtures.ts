import capsOnly2023 from './recap/caps-only-2023.json'
import community2022 from './recap/community-2022.json'
import community2026 from './recap/community-2026.json'
import cupCrew from './recap/cup-crew.json'
import cupPredictor from './recap/cup-predictor.json'
import cupUnplaced from './recap/cup-unplaced.json'
import fullPct from './recap/full-pct.json'
import full from './recap/full.json'
import hiddenSelf from './recap/hidden-self.json'
import mapper from './recap/mapper.json'
import noArchetype from './recap/no-archetype.json'
import short from './recap/short.json'
import statusFeatured from './recap/status-featured.json'
import statusLive from './recap/status-live.json'
import statusOwner from './recap/status-owner.json'
import type { CommunityRecap, PlayerRecap, RecapStatus } from '@/app/utils/api'

export type Loose<T> = T extends string ? string
    : T extends number ? number
    : T extends boolean ? boolean
    : T extends null ? null
    : T extends readonly (infer U)[] ? Loose<U>[]
    : T extends object ? { [K in keyof T]: Loose<T[K]> }
    : T

function player(json: Loose<PlayerRecap>): PlayerRecap {
    return json as PlayerRecap
}

function community(json: Loose<CommunityRecap>): CommunityRecap {
    return json as CommunityRecap
}

function status(json: Loose<RecapStatus>): RecapStatus {
    return json as RecapStatus
}

export const PLAYER_RECAP_FIXTURES = {
    'full': player(full),
    'full-pct': player(fullPct),
    'short': player(short),
    'mapper': player(mapper),
    'caps-only-2023': player(capsOnly2023),
    'cup-crew': player(cupCrew),
    'cup-predictor': player(cupPredictor),
    'cup-unplaced': player(cupUnplaced),
    'hidden-self': player(hiddenSelf),
    'no-archetype': player(noArchetype),
} satisfies Record<string, PlayerRecap>

export const COMMUNITY_RECAP_FIXTURES = {
    'community-2026': community(community2026),
    'community-2022': community(community2022),
} satisfies Record<string, CommunityRecap>

export const RECAP_STATUS_FIXTURES = {
    'status-live': status(statusLive),
    'status-featured': status(statusFeatured),
    'status-owner': status(statusOwner),
} satisfies Record<string, RecapStatus>

export type PlayerRecapFixtureName = keyof typeof PLAYER_RECAP_FIXTURES
export type CommunityRecapFixtureName = keyof typeof COMMUNITY_RECAP_FIXTURES
export type RecapStatusFixtureName = keyof typeof RECAP_STATUS_FIXTURES

export const RECAP_FIXTURE_NAMES: readonly string[] = [
    ...Object.keys(PLAYER_RECAP_FIXTURES),
    ...Object.keys(COMMUNITY_RECAP_FIXTURES),
    ...Object.keys(RECAP_STATUS_FIXTURES),
]

export function recapFixture(name: PlayerRecapFixtureName): PlayerRecap {
    return structuredClone(PLAYER_RECAP_FIXTURES[name])
}

export function communityRecapFixture(name: CommunityRecapFixtureName): CommunityRecap {
    return structuredClone(COMMUNITY_RECAP_FIXTURES[name])
}

export function recapStatusFixture(name: RecapStatusFixtureName): RecapStatus {
    return structuredClone(RECAP_STATUS_FIXTURES[name])
}
