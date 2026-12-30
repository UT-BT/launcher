import { describe, expect, it } from 'vitest'
import { ROLE } from '@/app/utils/roles'
import { ADMIN_OWNER_PAGES, ADMIN_SECTIONS, findOwnerPage, findSection, visibleSections } from './registry'

describe('the Streamers section', () => {
  it('sits in the Events group', () => {
    expect(findSection('streamers')?.group).toBe('events')
  })

  it.each([ROLE.MODERATOR, ROLE.ADMIN])('is visible to staff role %i', (role) => {
    expect(visibleSections(role).map((section) => section.id)).toContain('streamers')
  })

  it.each([ROLE.CUP_ADMIN, ROLE.USER])('is hidden from role %i', (role) => {
    expect(visibleSections(role).map((section) => section.id)).not.toContain('streamers')
  })
})

describe('the Map Uploads section', () => {
  it('sits in the Game Content group, right after Maps Management', () => {
    const ids = ADMIN_SECTIONS.map((section) => section.id)
    expect(findSection('map-uploads')?.group).toBe('game-content')
    expect(ids.indexOf('map-uploads')).toBe(ids.indexOf('maps-management') + 1)
  })

  it.each([ROLE.MODERATOR, ROLE.ADMIN])('is visible to staff role %i', (role) => {
    expect(visibleSections(role).map((section) => section.id)).toContain('map-uploads')
  })

  it.each([ROLE.CUP_ADMIN, ROLE.USER])('is hidden from role %i', (role) => {
    expect(visibleSections(role).map((section) => section.id)).not.toContain('map-uploads')
  })
})

describe('the Featured Tags section', () => {
  it('sits in the Game Content group, right after Map Uploads', () => {
    const ids = ADMIN_SECTIONS.map((section) => section.id)
    expect(findSection('featured-tags')?.group).toBe('game-content')
    expect(ids.indexOf('featured-tags')).toBe(ids.indexOf('map-uploads') + 1)
  })

  it.each([ROLE.MODERATOR, ROLE.ADMIN])('is visible to staff role %i', (role) => {
    expect(visibleSections(role).map((section) => section.id)).toContain('featured-tags')
  })

  it.each([ROLE.CUP_ADMIN, ROLE.USER])('is hidden from role %i', (role) => {
    expect(visibleSections(role).map((section) => section.id)).not.toContain('featured-tags')
  })
})

describe('the Map of the Day section', () => {
  it('sits in the Game Content group, right after Featured Tags', () => {
    const ids = ADMIN_SECTIONS.map((section) => section.id)
    expect(findSection('daily-map')).toMatchObject({ group: 'game-content', label: 'Map of the Day' })
    expect(ids.indexOf('daily-map')).toBe(ids.indexOf('featured-tags') + 1)
  })

  it.each([ROLE.MODERATOR, ROLE.ADMIN])('is visible to staff role %i', (role) => {
    expect(visibleSections(role).map((section) => section.id)).toContain('daily-map')
  })

  it.each([ROLE.CUP_ADMIN, ROLE.USER])('is hidden from role %i', (role) => {
    expect(visibleSections(role).map((section) => section.id)).not.toContain('daily-map')
  })
})

describe('the owner pages', () => {
  const OWNER = { live: true, years: [2026], featured: null, owner: true, me: null }

  it('opens the Recap page at /admin/recap only while the status says owner', () => {
    const page = findOwnerPage('recap')
    expect(page?.allowed(OWNER)).toBe(true)
    expect(page?.allowed({ ...OWNER, owner: false })).toBe(false)
    expect(page?.allowed(null)).toBe(false)
  })

  it('finds no page for another path or none', () => {
    expect(findOwnerPage('overview')).toBeUndefined()
    expect(findOwnerPage(undefined)).toBeUndefined()
  })

  it.each([ROLE.USER, ROLE.MODERATOR, ROLE.ADMIN, ROLE.CUP_ADMIN])('never puts an owner page in the section nav of role %i', (role) => {
    const ids: string[] = visibleSections(role).map((section) => section.id)
    for (const page of ADMIN_OWNER_PAGES) expect(ids).not.toContain(page.id)
  })
})
