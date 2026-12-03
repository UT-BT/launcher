import type { RecapAnalytics, SlideKey, ViewSource } from '@/app/utils/api'

type DropOff = RecapAnalytics['drop_off']
type RecentItem = RecapAnalytics['recent']['items'][number]

export const SLIDE_ORDER: readonly SlideKey[] = [
  'intro', 'opening', 'time', 'clock', 'maps', 'runs', 'records', 'nemesis',
  'crew', 'rival', 'cup', 'clan', 'mapper', 'archetype', 'note', 'summary',
]

export const SLIDE_LABELS: Record<SlideKey, string> = {
  intro: 'Intro',
  opening: 'Opening',
  time: 'Time',
  clock: 'Clock',
  maps: 'Top maps',
  runs: 'Runs',
  records: 'World records',
  nemesis: 'Nemesis',
  crew: 'Crew',
  rival: 'Rival',
  cup: 'Cup',
  clan: 'Clan',
  mapper: 'Your maps',
  archetype: 'Player type',
  note: 'Note',
  summary: 'Summary',
}

export const SOURCE_LABELS: Record<ViewSource, string> = {
  popup: 'Popup',
  sidebar: 'Sidebar',
  banner: 'Home banner',
  profile: 'Profile',
  switcher: 'Year switch',
  link: 'Link',
  self: 'Own recap',
}

export function slideLabel(slide: SlideKey | null): string {
  if (!slide) return 'None'
  return SLIDE_LABELS[slide] ?? slide
}

export function sourceLabel(source: ViewSource): string {
  return SOURCE_LABELS[source] ?? source
}

function storyIndex(slide: SlideKey): number {
  const index = SLIDE_ORDER.indexOf(slide)
  return index === -1 ? SLIDE_ORDER.length : index
}

export function dropOffInStoryOrder(dropOff: DropOff): DropOff {
  return [...dropOff].sort((a, b) => storyIndex(a.slide) - storyIndex(b.slide))
}

export function formatShare(share: number): string {
  return `${Math.round(share * 100)}%`
}

export function yearOptions(years: readonly number[] | undefined): number[] {
  return [...(years ?? [])].sort((a, b) => b - a)
}

export function appendRecentPage(shown: RecentItem[], page: RecentItem[]): RecentItem[] {
  const ids = new Set(shown.map((item) => item.id))
  return [...shown, ...page.filter((item) => !ids.has(item.id))]
}

const PLAYER_ID = /^\d{1,20}$/

export type RecomputeBody = { year: number; user_id: string; community: boolean }

export function recomputeRequest(form: { year: number | null; playerId: string; community: boolean }): { body: RecomputeBody } | { error: string } {
  if (form.year == null) return { error: 'Pick a year.' }
  const userId = form.playerId.trim()
  if (!PLAYER_ID.test(userId)) return { error: 'Enter a player id: digits only.' }
  return { body: { year: form.year, user_id: userId, community: form.community } }
}
