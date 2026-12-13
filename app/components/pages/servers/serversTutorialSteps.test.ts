import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { GROUP_RULE, GROUP_STEP, buildSteps, type StepRefs } from './serversTutorialSteps'

const refs: StepRefs = {
    searchRef: createRef(),
    regionRef: createRef(),
    togglesRef: createRef(),
    presetsButtonRef: createRef(),
    firstSectionRef: createRef(),
    firstRowPlayerRef: createRef(),
    firstRowActionsRef: createRef(),
    firstGroupActionsRef: createRef(),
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

    it('explains the rule in one sentence: one player who lets you in is enough, otherwise you ask one player', () => {
        const rule = GROUP_RULE
        expect(String(GROUP_STEP.body).startsWith(`${rule}\n\n`)).toBe(true)
        expect(rule.match(/[.!?](\s|$)/g)).toHaveLength(1)
        expect(rule).toContain('links you with everyone in it')
        expect(rule).toContain('you go straight in')
        expect(rule).toContain('only they are asked')
    })

    it('leaves the step out where nobody can join a game, on the web and phones', () => {
        expect(buildSteps(refs, actions, { canJoin: false }).map(step => step.id)).not.toContain('group')
    })
})
