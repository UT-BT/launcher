import { formatCount } from '../storyFormat'
import type { Chapter } from '../storyTypes'

export type Cup = Chapter<'cup'>

export function plural(count: number, one: string, many: string): string {
    return `${formatCount(count)} ${count === 1 ? one : many}`
}

export function matchesCovered(cup: Cup): number {
    return (cup.crew_roles ?? []).reduce((sum, role) => sum + role.matches, 0)
}
