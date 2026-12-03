import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { ARCHETYPE_NAMES, badgeFor } from './badges'

const dir = fileURLToPath(new URL('.', import.meta.url))

const EXPECTED_NAMES = {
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
} as const

const KEYS = Object.keys(EXPECTED_NAMES) as (keyof typeof EXPECTED_NAMES)[]

describe('archetype badges', () => {
  it('names every archetype', () => {
    expect(ARCHETYPE_NAMES).toEqual(EXPECTED_NAMES)
  })

  it('gives every archetype its own badge asset', () => {
    const urls = KEYS.map(badgeFor)
    expect(urls.every(url => typeof url === 'string' && url.length > 0)).toBe(true)
    expect(new Set(urls).size).toBe(KEYS.length)
  })

  it.each(KEYS)('draws %s in the shared hexagon frame with ids of its own', key => {
    const svg = readFileSync(join(dir, `${key}.svg`), 'utf8')
    expect(svg).toContain('viewBox="0 0 100 100"')
    expect(svg).toContain('d="M50 4 L90 27 V73 L50 96 L10 73 V27 Z"')
    expect(svg).toContain('d="M50 12 L83 31 V69 L50 88 L17 69 V31 Z"')
    for (const color of ['#f5d0fe', '#c084fc', '#ec4899']) expect(svg).toContain(color)
    expect(svg).not.toMatch(/<text|<image|<foreignObject/)
    const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
    expect(ids.length).toBeGreaterThan(0)
    expect(ids.every(id => id.startsWith(`badge-${key}-`))).toBe(true)
    const refs = [...svg.matchAll(/url\(#([^)]+)\)/g)].map(match => match[1])
    expect(refs.every(ref => ids.includes(ref))).toBe(true)
  })
})
