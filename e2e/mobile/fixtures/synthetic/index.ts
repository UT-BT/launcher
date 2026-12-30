import type { FixtureSet } from '../types'
import { ADMIN_SET } from './admin'
import { DAILY_MAP_SET } from './dailyMap'
import { EVENT_MANAGER_SET } from './event-manager'
import { MAPS_SIGNED_IN_SET } from './maps-signed-in'
import { PICKBAN_CAPTAIN_SET, PICKBAN_MANAGER_SET } from './pickban'
import { RECAP_SET } from './recap'
import { RUN_COMPARE_SET } from './run-compare'
import { RUSH_RATING_SET } from './rush'
import { SIGNED_IN_SET } from './signed-in'

export const SYNTHETIC_SETS: readonly FixtureSet[] = [
    ADMIN_SET,
    DAILY_MAP_SET,
    EVENT_MANAGER_SET,
    MAPS_SIGNED_IN_SET,
    PICKBAN_CAPTAIN_SET,
    PICKBAN_MANAGER_SET,
    RECAP_SET,
    RUN_COMPARE_SET,
    RUSH_RATING_SET,
    SIGNED_IN_SET,
]
