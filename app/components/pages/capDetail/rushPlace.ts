import type { CapDetailRush } from '@/app/utils/api'
import { formatRush } from '@/app/utils/rush'

const ORDINAL_RULES = new Intl.PluralRules('en', { type: 'ordinal' })
const ORDINAL_SUFFIX: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'st', two: 'nd', few: 'rd' }

function ordinal(place: number): string {
    return `${formatRush(place)}${ORDINAL_SUFFIX[ORDINAL_RULES.select(place)] ?? 'th'}`
}

export function rushPlaceText({ place, players, place_points }: CapDetailRush): string {
    const rushers = players === 1 ? 'certified rusher' : 'certified rushers'
    return `${formatRush(place_points)} points, ${ordinal(place)} of ${formatRush(players)} ${rushers}`
}
