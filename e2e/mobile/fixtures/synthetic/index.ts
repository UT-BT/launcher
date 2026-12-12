import type { FixtureSet } from '../types'
import { ADMIN_SET } from './admin'
import { EVENT_MANAGER_SET } from './event-manager'
import { FRIENDS_SIGNED_IN_SET } from './friends'
import { MAPS_SIGNED_IN_SET } from './maps-signed-in'
import { PICKBAN_CAPTAIN_SET, PICKBAN_MANAGER_SET } from './pickban'
import { RECAP_SET } from './recap'
import { RUN_COMPARE_SET } from './run-compare'
import { SIGNED_IN_SET } from './signed-in'

export const SYNTHETIC_SETS: readonly FixtureSet[] = [
    ADMIN_SET,
    EVENT_MANAGER_SET,
    FRIENDS_SIGNED_IN_SET,
    MAPS_SIGNED_IN_SET,
    PICKBAN_CAPTAIN_SET,
    PICKBAN_MANAGER_SET,
    RECAP_SET,
    RUN_COMPARE_SET,
    SIGNED_IN_SET,
]
