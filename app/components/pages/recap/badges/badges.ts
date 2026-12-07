import architect from './architect.svg'
import explorer from './explorer.svg'
import glowUp from './glow_up.svg'
import grinder from './grinder.svg'
import nightOwl from './night_owl.svg'
import recordHunter from './record_hunter.svg'
import socialButterfly from './social_butterfly.svg'
import specialist from './specialist.svg'
import teamPlayer from './team_player.svg'
import weekendWarrior from './weekend_warrior.svg'

type ArchetypeKey =
  | 'grinder'
  | 'record_hunter'
  | 'explorer'
  | 'specialist'
  | 'night_owl'
  | 'social_butterfly'
  | 'team_player'
  | 'architect'
  | 'glow_up'
  | 'weekend_warrior'

const BADGES: Record<ArchetypeKey, string> = {
  grinder,
  record_hunter: recordHunter,
  explorer,
  specialist,
  night_owl: nightOwl,
  social_butterfly: socialButterfly,
  team_player: teamPlayer,
  architect,
  glow_up: glowUp,
  weekend_warrior: weekendWarrior,
}

export const ARCHETYPE_NAMES: Record<ArchetypeKey, string> = {
  grinder: 'The Grinder',
  record_hunter: 'The Record Hunter',
  explorer: 'The Explorer',
  specialist: 'The Specialist',
  night_owl: 'The Night Owl',
  social_butterfly: 'The Social Butterfly',
  team_player: 'The Team Player',
  architect: 'The Architect',
  glow_up: 'The Glow-Up',
  weekend_warrior: 'The Weekend Warrior',
}

export function badgeFor(key: ArchetypeKey): string {
  return BADGES[key]
}
