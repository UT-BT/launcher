import { viewToPath } from '@/app/components/navigation/routes'
import { SITE_ORIGIN } from '@/app/utils/siteOrigin'
import { serializeCompareQuery, type CompareUrlState } from './compareUrl'

export function compareShareLink(state: CompareUrlState, seconds: number | null): string {
    const t = seconds === null ? null : Math.round(seconds * 1000) / 1000
    return SITE_ORIGIN + viewToPath('run-compare', { compare: serializeCompareQuery({ ...state, t }) })
}
