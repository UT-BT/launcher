import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { GROUP_RULE, GROUP_STEP, GROUP_WATCH_RULE, JOIN_EMPTY_STEP, buildSteps, type StepRefs } from './serversTutorialSteps'

const refs: StepRefs = {
    searchRef: createRef(),
    regionRef: createRef(),
    togglesRef: createRef(),
    presetsButtonRef: createRef(),
    firstSectionRef: createRef(),
    firstRowPlayerRef: createRef(),
    firstRowActionsRef: createRef(),
    firstGroupActionsRef: createRef(),
    joinEmptyRef: createRef(),
}

const actions = { setPresetsMenuOpen: () => undefined }

describe('the Servers page tutorial', () => {
    it('has a step for the synced group button after the row actions, pointing at the first group header', () => {
        const steps = buildSteps(refs, actions, { canJoin: true })
        const ids = steps.map(step => step.id)
        expect(ids.indexOf('group')).toBe(ids.indexOf('actions') + 1)
        const step = steps.find(entry => entry.id === 'group')!
        expect(step.targetRef).toBe(refs.firstGroupActionsRef)
        expect(step.title).toBe('One Play and one Watch per synced group')
    })

    it('explains the group button, then Watch, in plain words', () => {
        expect(GROUP_STEP.body).toBe(
            'Joining a synced group links you with everyone in it. If someone in the group lets you join, Play together takes you straight in. If not, Ask to play lets you pick a player to ask.'
            + "\n\nWatch lets you pick one of the group's servers. From there you can follow every player in the group.",
        )
        expect(String(GROUP_STEP.body).startsWith(`${GROUP_RULE}\n\n${GROUP_WATCH_RULE}`)).toBe(true)
    })

    it('has no semicolons in any step, on the desktop app or the web', () => {
        for (const canJoin of [true, false]) {
            for (const step of buildSteps(refs, actions, { canJoin })) {
                expect(step.title).not.toContain(';')
                expect(String(step.body)).not.toContain(';')
            }
        }
    })

    it('leaves the step out where nobody can join a game, on the web and phones', () => {
        expect(buildSteps(refs, actions, { canJoin: false }).map(step => step.id)).not.toContain('group')
    })

    it('has a step for Join empty server where the Free table step was, pointing at the button, in plain words', () => {
        const steps = buildSteps(refs, actions, { canJoin: true })
        const ids = steps.map(step => step.id)
        expect(ids).toEqual(['welcome', 'search', 'region', 'toggles', 'presets', 'join-empty', 'sections', 'player', 'actions', 'group', 'done'])
        const step = steps.find(entry => entry.id === 'join-empty')!
        expect(step.targetRef).toBe(refs.joinEmptyRef)
        expect(step.title).toBe('Join empty server')
        expect(JOIN_EMPTY_STEP.body).toBe(
            'Want to play on your own? Join empty server picks a free server in the region you choose and starts your game on it. The count beside it says how many servers are free.'
            + '\n\nChoose a specific server in the window to pick one yourself.',
        )
    })

    it('no longer names the Free table, and leaves the Join empty server step out on the web and phones', () => {
        for (const canJoin of [true, false]) {
            for (const step of buildSteps(refs, actions, { canJoin })) {
                expect(step.title).not.toMatch(/\bFree\b/)
                expect(String(step.body)).not.toMatch(/Free (lists|table)|two tables/i)
            }
        }
        expect(buildSteps(refs, actions, { canJoin: false }).map(step => step.id)).not.toContain('join-empty')
        expect(buildSteps(refs, actions, { canJoin: true }).find(step => step.id === 'sections')?.title).toBe('Playing now')
    })
})
