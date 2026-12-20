import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapUploadDraftPatch } from '@/app/utils/api'
import type { Draft } from '@/app/utils/mapUploadTypes'
import { mapUploadErrorFixture, mapUploadFixture } from '@/app/utils/fixtures/mapUploadFixtures'
import {
  hasMapTitle,
  DRAFT_CHANGED_MESSAGE, TEXT_DEBOUNCE_MS, codeFiles, createDraftAutosave, dangerousCapabilities, dangerousCodeAcknowledgement, draftPatch,
  forbiddenPackages, formValuesFromDraft, hasAuthor, hasCodePackage, hasDangerousCode, hasForbiddenCode, nameBlocks, publishGate, publishNextStep, publishOutcome, requiredPlayersMismatch, suggestMapName,
  OVERRIDE_REASON_MAX, OVERRIDE_REASON_MIN, codeReviewAcknowledgement, codeReviewOverrideAccess, hasCodeReviewControls, isCodeReviewDenied, isCodeReviewFlagged,
  isCodeReviewPending, overrideReasonProblem, shouldPollDraft,
  type DraftAutosaveState, type DraftFormValues,
} from './draftFormState'

function draftWith(overrides: Partial<Draft> = {}, from: Draft = mapUploadFixture('draftScreenshotPut')): Draft {
  return { ...from, ...overrides }
}

const ready = draftWith()
const readyValues = formValuesFromDraft(ready)

describe('formValuesFromDraft', () => {
  it('reads a free-text author and the metadata', () => {
    expect(readyValues).toEqual({
      authorMode: 'text', authorStr: 'Bob', authorUser: null,
      difficulty: 5, tags: ['Speed', 'Tech'], changelog: '', requiredPlayers: 1,
      versionTarget: null, versionMode: null, codePackageAcknowledged: true, dangerousCodeAcknowledged: false,
      codeReviewAcknowledged: false, codeReviewOverride: null,
    })
  })

  it('reads a linked author with the resolved name, and the version choice', () => {
    const values = formValuesFromDraft(mapUploadFixture('draftPatch'))
    expect(values.authorMode).toBe('player')
    expect(values.authorUser).toEqual({ id: '318273645509182736', alias: 'Bob' })
    expect(values.authorStr).toBe('')
    expect(values.versionTarget).toBe('CTF-BT-Foo-v1')
    expect(values.versionMode).toBe('update')
  })

  it('starts in player mode when no author is stored', () => {
    const values = formValuesFromDraft(draftWith({ metadata: { ...ready.metadata, author_str: null, author_ref: null } }))
    expect(values).toMatchObject({ authorMode: 'player', authorStr: '', authorUser: null })
    expect(hasAuthor(values)).toBe(false)
  })
})

describe('hasAuthor', () => {
  it('needs a picked player in player mode and a non-blank name in name mode', () => {
    expect(hasAuthor({ ...readyValues, authorMode: 'player', authorUser: null })).toBe(false)
    expect(hasAuthor({ ...readyValues, authorMode: 'player', authorUser: { id: '42', alias: 'Dave' } })).toBe(true)
    expect(hasAuthor({ ...readyValues, authorMode: 'text', authorStr: '  ' })).toBe(false)
    expect(hasAuthor(readyValues)).toBe(true)
  })
})

describe('draftPatch', () => {
  const edit = (change: Partial<DraftFormValues>) => draftPatch(readyValues, { ...readyValues, ...change })

  it('is empty when nothing changed', () => {
    expect(draftPatch(readyValues, { ...readyValues, tags: [...readyValues.tags] })).toEqual({})
  })

  it('sends only the changed fields', () => {
    expect(edit({ difficulty: 7 })).toEqual({ difficulty: 7 })
    expect(edit({ changelog: 'New jump', requiredPlayers: 2 })).toEqual({ changelog: 'New jump', required_players: 2 })
    expect(edit({ tags: ['Speed'] })).toEqual({ tags: ['Speed'] })
    expect(edit({ codePackageAcknowledged: false })).toEqual({ acknowledgements: { code_package: false } })
  })

  it('sends only the acknowledgement that changed, so a Moderator never resends the Admin one', () => {
    expect(edit({ dangerousCodeAcknowledged: true })).toEqual({ acknowledgements: { dangerous_code: true } })
    expect(edit({ codePackageAcknowledged: false, dangerousCodeAcknowledged: true }))
      .toEqual({ acknowledgements: { code_package: false, dangerous_code: true } })
  })

  it('sends a free-text author trimmed, and clears the linked one', () => {
    expect(edit({ authorStr: '  Carol ' })).toEqual({ author_str: 'Carol', author_ref: null })
    expect(edit({ authorStr: 'Bob  ' })).toEqual({})
    expect(edit({ authorStr: ' ' })).toEqual({ author_str: null, author_ref: null })
  })

  it('sends a linked author only once a player is picked', () => {
    expect(edit({ authorMode: 'player', authorUser: null })).toEqual({})
    expect(edit({ authorMode: 'player', authorUser: { id: '42', alias: 'Dave' } })).toEqual({ author_ref: '42', author_str: null })
  })

  it('sends the version target and mode, and clears both together', () => {
    expect(edit({ versionTarget: 'CTF-BT-Foo-v1' })).toEqual({ version_target: 'CTF-BT-Foo-v1' })
    expect(edit({ versionTarget: 'CTF-BT-Foo-v1', versionMode: 'rework-retire' })).toEqual({ version_target: 'CTF-BT-Foo-v1', version_mode: 'rework-retire' })
    const versioned = formValuesFromDraft(mapUploadFixture('draftPatch'))
    expect(draftPatch(versioned, { ...versioned, versionTarget: null, versionMode: null })).toEqual({ version_target: null, version_mode: null })
  })
})

describe('suggestMapName', () => {
  it.each([
    ['ctf-bt-Foo', 'CTF-BT-Foo'],
    ['ctf-bt+Foo', 'CTF-BT+Foo'],
    ['Foo', 'CTF-BT-Foo'],
    ['CTF-BTFoo', 'CTF-BT-Foo'],
    ['CTFBT-Foo', 'CTF-BT-Foo'],
    ['ctf_bt_Foo', 'CTF-BT-Foo'],
    ['CTF-Foo', 'CTF-BT-Foo'],
    ['BT-Foo', 'CTF-BT-Foo'],
    ['CTF-BT-Foo', 'CTF-BT-Foo'],
  ])('suggests a corrected name for %s', (name, expected) => {
    expect(suggestMapName(name)).toBe(expected)
  })
})

describe('hasMapTitle', () => {
  it('needs a letter after the prefix', () => {
    for (const name of ['CTF-BT-', 'CTF-BT+', 'ctf-bt-', 'CTF-BT-123', 'CTF-BT-II-', 'CTF-BT-IV-42']) {
      expect(hasMapTitle(name)).toBe(false)
    }
  })

  it('accepts any name with a letter after the prefix or the team marker', () => {
    for (const name of ['CTF-BT-Foo', 'CTF-BT+a', 'CTF-BT-1v1', 'CTF-BT-X-Scape', 'CTF-BT-II-Duo']) {
      expect(hasMapTitle(name)).toBe(true)
    }
  })

  it('leaves a name without the prefix to the prefix check', () => {
    expect(hasMapTitle('Foo')).toBe(true)
  })
})

describe('nameBlocks', () => {
  it('keeps only the blocks about the map name', () => {
    const blocks = nameBlocks(mapUploadFixture('draftScreenshotEmbedded'))
    expect(blocks.map((b) => b.code)).toEqual(['name_taken'])
  })

  it('is empty for a draft whose name is fine', () => {
    expect(nameBlocks(ready)).toEqual([])
  })
})

describe('requiredPlayersMismatch', () => {
  it('flags a value that differs from the suggestion', () => {
    expect(requiredPlayersMismatch({ ...readyValues, requiredPlayers: 1 }, ready)).toBe(true)
    expect(requiredPlayersMismatch({ ...readyValues, requiredPlayers: 2 }, ready)).toBe(false)
    expect(requiredPlayersMismatch({ ...readyValues, requiredPlayers: null }, ready)).toBe(false)
  })
})

describe('hasCodePackage', () => {
  it('is true when the report warns about a code package or blocks on its review', () => {
    expect(hasCodePackage(ready)).toBe(true)
    expect(hasCodePackage(mapUploadFixture('draftScreenshotEmbedded'))).toBe(true)
    expect(hasCodePackage(draftWith({ warnings: [], blocks: [] }))).toBe(false)
  })
})

describe('map code', () => {
  const embedded = mapUploadFixture('draftScreenshotEmbedded')

  it('finds dangerous code in a block or, once acknowledged, in a warning', () => {
    expect(hasDangerousCode(embedded)).toBe(true)
    expect(hasDangerousCode(ready)).toBe(false)
    expect(hasDangerousCode(draftWith({ warnings: [{ code: 'dangerous_code', message: 'BarMod.u uses code that can open network connections: IpDrv.TcpLink. An Admin acknowledged it.', package: 'BarMod' }] })))
      .toBe(true)
  })

  it('lists the dangerous capabilities once each, in the contract order', () => {
    const dangerous = embedded.blocks.find((b) => b.code === 'dangerous_code') as Draft['blocks'][number]
    const blocks = [...embedded.blocks, { ...dangerous, package: 'Other', capabilities: ['reflection', 'network'] as const }]
    expect(dangerousCapabilities({ ...embedded, blocks: blocks.map((b) => ({ ...b, capabilities: [...b.capabilities] })) }))
      .toEqual(['network', 'reflection', 'console', 'computed_sink'])
    expect(dangerousCapabilities(ready)).toEqual([])
  })

  it('lists the code files, and a map file that carries its own scripts', () => {
    expect(codeFiles(ready)).toEqual(['FooMod.u'])
    const mapCode = draftWith({
      warnings: [
        ...ready.warnings,
        { code: 'code_package', message: 'CTF-BT-Foo.unr carries its own scripts (2 classes), which will run on every server and in every player\'s game.', package: 'CTF-BT-Foo' },
      ],
    })
    expect(codeFiles(mapCode)).toEqual(['CTF-BT-Foo.unr', 'FooMod.u'])
    expect(hasCodePackage(mapCode)).toBe(true)
  })

  it('finds forbidden code and the packages that carry it', () => {
    expect(hasForbiddenCode(embedded)).toBe(true)
    expect(forbiddenPackages(embedded)).toEqual(['BarMod'])
    expect(hasForbiddenCode(ready)).toBe(false)
    expect(forbiddenPackages(ready)).toEqual([])
  })

  it('has no acknowledgement for forbidden code, so nothing can tick it', () => {
    expect(Object.keys(embedded.acknowledgements).sort()).toEqual(['code_package', 'code_review', 'code_review_override', 'dangerous_code'])
    const values = formValuesFromDraft(embedded)
    const ticked = { ...values, codePackageAcknowledged: true, dangerousCodeAcknowledged: true }
    expect(draftPatch(values, ticked)).toEqual({ acknowledgements: { code_package: true, dangerous_code: true } })
  })

  it('lets only an Admin acknowledge dangerous code', () => {
    expect(dangerousCodeAcknowledgement(true)).toEqual({ enabled: true, reason: null })
    expect(dangerousCodeAcknowledgement(false)).toEqual({ enabled: false, reason: 'Only an Admin can tick this. Ask an Admin to read the code.' })
  })
})

describe('the AI review', () => {
  const pending = mapUploadFixture('draftCodeReviewPending')
  const flagged = mapUploadFixture('draftCodeReviewFlagged')
  const denied = mapUploadFixture('draftCodeReviewDenied')
  const overridden = mapUploadFixture('draftPatch')
  const failed = mapUploadFixture('draftScreenshotDelete')
  const noReview = mapUploadFixture('draftScreenshotEmbedded')

  it('is pending while the review is waiting or running, from the report or the block', () => {
    expect(isCodeReviewPending(pending)).toBe(true)
    const queued = pending.report.code_review
    expect(isCodeReviewPending(draftWith({ blocks: [], report: { code_review: queued && { ...queued, status: 'pending' } } }))).toBe(true)
    expect(isCodeReviewPending(draftWith({ blocks: pending.blocks, report: { code_review: null } }))).toBe(true)
    expect(isCodeReviewPending(ready)).toBe(false)
    expect(isCodeReviewPending(noReview)).toBe(false)
  })

  it('is flagged for a review verdict and for a review that failed', () => {
    expect(isCodeReviewFlagged(flagged)).toBe(true)
    expect(isCodeReviewFlagged(failed)).toBe(true)
    expect(isCodeReviewFlagged(ready)).toBe(false)
    expect(isCodeReviewFlagged(denied)).toBe(false)
    expect(isCodeReviewFlagged(pending)).toBe(false)
  })

  it('is denied for a deny verdict, overridden or not', () => {
    expect(isCodeReviewDenied(denied)).toBe(true)
    expect(isCodeReviewDenied(overridden)).toBe(true)
    expect(isCodeReviewDenied(flagged)).toBe(false)
    expect(isCodeReviewDenied(ready)).toBe(false)
  })

  it('shows the Code controls only for a flagged or denied review', () => {
    expect(hasCodeReviewControls(flagged)).toBe(true)
    expect(hasCodeReviewControls(denied)).toBe(true)
    expect(hasCodeReviewControls(failed)).toBe(true)
    expect(hasCodeReviewControls(pending)).toBe(false)
    expect(hasCodeReviewControls(ready)).toBe(false)
    expect(hasCodeReviewControls(noReview)).toBe(false)
  })

  it('reads the review acknowledgements into the form, and sends only the one that changed', () => {
    const values = formValuesFromDraft(overridden)
    expect(values.codeReviewOverride).toBe('The broadcast is the map\'s own end-of-run scoreboard. I read the code with the author.')
    expect(formValuesFromDraft(failed).codeReviewAcknowledged).toBe(true)
    const base = formValuesFromDraft(denied)
    expect(draftPatch(base, { ...base, codeReviewAcknowledged: true })).toEqual({ acknowledgements: { code_review: true } })
    expect(draftPatch(base, { ...base, codeReviewOverride: 'I read the code with the author.' }))
      .toEqual({ acknowledgements: { code_review_override: 'I read the code with the author.' } })
    expect(draftPatch(values, { ...values, codeReviewOverride: null })).toEqual({ acknowledgements: { code_review_override: null } })
    expect(draftPatch(base, { ...base, dangerousCodeAcknowledged: true })).toEqual({ acknowledgements: { dangerous_code: true } })
  })

  it('lets only an Admin tick the review or override it, and tells a Moderator why', () => {
    expect(codeReviewAcknowledgement(true)).toEqual({ enabled: true, reason: null })
    expect(codeReviewAcknowledgement(false)).toEqual({ enabled: false, reason: 'Only an Admin can tick this. Ask an Admin to read the AI review.' })
    expect(codeReviewOverrideAccess(true)).toEqual({ enabled: true, reason: null })
    expect(codeReviewOverrideAccess(false)).toEqual({ enabled: false, reason: "Only an Admin can override the AI's decision. Ask an Admin to read the AI review." })
  })

  it('needs an override reason of 10 to 1000 characters, trimmed', () => {
    expect([OVERRIDE_REASON_MIN, OVERRIDE_REASON_MAX]).toEqual([10, 1000])
    expect(overrideReasonProblem('')).toBe("Write why you're overriding the AI's decision.")
    expect(overrideReasonProblem('   ')).toBe("Write why you're overriding the AI's decision.")
    expect(overrideReasonProblem(' too short ')).toBe('Write at least 10 characters.')
    expect(overrideReasonProblem('  0123456789  ')).toBeNull()
    expect(overrideReasonProblem('x'.repeat(1000))).toBeNull()
    expect(overrideReasonProblem('x'.repeat(1001))).toBe('Keep it to 1000 characters.')
  })

  it('polls the draft while it is analysed or its review is pending', () => {
    expect(shouldPollDraft(null)).toBe(false)
    expect(shouldPollDraft(draftWith({ status: 'analyzing' }))).toBe(true)
    expect(shouldPollDraft(pending)).toBe(true)
    expect(shouldPollDraft(flagged)).toBe(false)
    expect(shouldPollDraft(ready)).toBe(false)
  })
})

describe('publishGate', () => {
  it('is open for a ready draft with no blocks', () => {
    expect(publishGate(ready)).toEqual({ enabled: true, reason: null })
  })

  it('is closed while a draft has blocks', () => {
    const gate = publishGate(mapUploadFixture('draftScreenshotEmbedded'))
    expect(gate.enabled).toBe(false)
    expect(gate.reason).toMatch(/forbidden code/i)
    expect(publishGate(draftWith({ blocks: mapUploadFixture('draftScreenshotEmbedded').blocks.slice(0, 1) })).enabled).toBe(false)
  })

  it('is closed for an unacknowledged code package even without a block', () => {
    const gate = publishGate(draftWith({ acknowledgements: { ...ready.acknowledgements, code_package: false } }))
    expect(gate).toEqual({ enabled: false, reason: expect.stringMatching(/code package/i) })
  })

  it('stays closed for dangerous code until an Admin acknowledges it', () => {
    const dangerous = draftWith({ warnings: [...ready.warnings, { code: 'dangerous_code', message: 'FooMod.u uses code that can open network connections: IpDrv.TcpLink.', package: 'FooMod' }] })
    expect(publishGate(dangerous)).toEqual({ enabled: false, reason: "An Admin must read the map's code first." })
    expect(publishGate({ ...dangerous, acknowledgements: { ...ready.acknowledgements, code_package: true, dangerous_code: true } })).toEqual({ enabled: true, reason: null })
  })

  it('stays closed for forbidden code whatever is ticked', () => {
    const embedded = mapUploadFixture('draftScreenshotEmbedded')
    const forbidden = embedded.blocks.filter((b) => b.code === 'forbidden_code')
    const ticked = draftWith({ status: 'ready', blocks: forbidden, acknowledgements: { ...ready.acknowledgements, code_package: true, dangerous_code: true } })
    expect(publishGate(ticked)).toEqual({ enabled: false, reason: 'Remove the forbidden code first. No tick clears it.' })
    expect(publishNextStep(ticked)).toBe('blocked')
  })

  it('stays closed while the AI review is running', () => {
    expect(publishGate(mapUploadFixture('draftCodeReviewPending'))).toEqual({ enabled: false, reason: 'The AI review is still running.' })
  })

  it('stays closed for a flagged review until an Admin reads it', () => {
    const flagged = mapUploadFixture('draftCodeReviewFlagged')
    const read = { ...flagged, acknowledgements: { ...flagged.acknowledgements, dangerous_code: true } }
    expect(publishGate(read)).toEqual({ enabled: false, reason: 'An Admin must read the AI review.' })
    const cleared = { ...read, status: 'ready' as const, blocks: [], acknowledgements: { ...read.acknowledgements, code_review: true } }
    expect(publishGate(cleared)).toEqual({ enabled: true, reason: null })
    const failed = mapUploadFixture('draftScreenshotDelete')
    expect(publishGate(failed)).toEqual({ enabled: true, reason: null })
    expect(publishGate({ ...failed, acknowledgements: { ...failed.acknowledgements, code_review: false } }))
      .toEqual({ enabled: false, reason: 'An Admin must read the AI review.' })
  })

  it("stays closed for a denied review until an Admin overrides it, and a review tick doesn't clear it", () => {
    const denied = mapUploadFixture('draftCodeReviewDenied')
    const read = { ...denied, acknowledgements: { ...denied.acknowledgements, dangerous_code: true, code_review: true } }
    expect(publishGate(read)).toEqual({ enabled: false, reason: "An Admin must override the AI's decision." })
    expect(publishGate(mapUploadFixture('draftPatch'))).toEqual({ enabled: true, reason: null })
  })

  it("keeps the map code tick needed when the AI allows the code", () => {
    const allowed = draftWith({ warnings: [...ready.warnings, { code: 'dangerous_code', message: 'FooMod.u uses code that can open network connections: IpDrv.TcpLink.', package: 'FooMod' }] })
    expect(allowed.report.code_review?.verdict).toBe('allow')
    expect(publishGate(allowed)).toEqual({ enabled: false, reason: "An Admin must read the map's code first." })
  })

  it.each(['analyzing', 'invalid', 'published'] as const)('is closed for a %s draft', (status) => {
    expect(publishGate(draftWith({ status })).enabled).toBe(false)
  })

  it('is closed when a version target has no mode', () => {
    const gate = publishGate(draftWith({ version: { target: 'CTF-BT-Foo-v1', mode: null, candidates: [] } }))
    expect(gate).toEqual({ enabled: false, reason: expect.stringMatching(/old map/i) })
  })
})

describe('publishNextStep', () => {
  it('publishes a ready draft with a screenshot', () => {
    expect(publishNextStep(ready)).toBe('publish')
  })

  it('asks first when there is no screenshot', () => {
    expect(publishNextStep(mapUploadFixture('draftScreenshotDelete'))).toBe('confirm-no-screenshot')
  })

  it('stops when the gate is closed', () => {
    expect(publishNextStep(draftWith({ status: 'invalid' }))).toBe('blocked')
  })
})

describe('publishOutcome', () => {
  it('opens the new publish on 202', () => {
    expect(publishOutcome({ kind: 'started', publishId: 3 })).toEqual({ kind: 'open', publishId: 3 })
  })

  it('keeps the re-checked report on 409', () => {
    const fresh = mapUploadErrorFixture('errorDraftInvalid').data as Draft
    const outcome = publishOutcome({ kind: 'invalid', draft: fresh })
    expect(outcome).toEqual({ kind: 'stale', draft: fresh, message: DRAFT_CHANGED_MESSAGE })
    expect(outcome.kind === 'stale' && outcome.draft.blocks.map((b) => b.code)).toEqual(['name_taken', 'code_review_pending'])
  })
})

describe('createDraftAutosave', () => {
  let saves: MapUploadDraftPatch[]
  let resolvers: ((draft: Draft) => void)[]
  let rejecters: ((error: unknown) => void)[]
  let saved: Draft[]
  let errors: unknown[]
  let states: DraftAutosaveState[]

  function setup(initial: Draft = ready) {
    return createDraftAutosave({
      initial: formValuesFromDraft(initial),
      save: (patch) => {
        saves.push(patch)
        return new Promise<Draft>((resolve, reject) => { resolvers.push(resolve); rejecters.push(reject) })
      },
      onSaved: (draft) => saved.push(draft),
      onError: (error) => errors.push(error),
      onState: (state) => states.push(state),
    })
  }

  async function settle() {
    await vi.advanceTimersByTimeAsync(0)
  }

  beforeEach(() => {
    vi.useFakeTimers()
    saves = []; resolvers = []; rejecters = []; saved = []; errors = []; states = []
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('saves a non-text change at once, with only that field', async () => {
    const autosave = setup()
    autosave.edit({ difficulty: 8 })
    expect(autosave.state()).toMatchObject({ saving: true, values: { difficulty: 8 } })
    await settle()
    expect(saves).toEqual([{ difficulty: 8 }])
    resolvers[0](draftWith({ metadata: { ...ready.metadata, difficulty: 8 } }))
    await settle()
    expect(saved).toHaveLength(1)
    expect(autosave.state().saving).toBe(false)
  })

  it('debounces text edits into one save', async () => {
    const autosave = setup()
    autosave.edit({ changelog: 'F' }, { debounce: true })
    autosave.edit({ changelog: 'Fi' }, { debounce: true })
    autosave.edit({ changelog: 'Fix' }, { debounce: true })
    expect(saves).toEqual([])
    expect(autosave.state().saving).toBe(true)
    await vi.advanceTimersByTimeAsync(TEXT_DEBOUNCE_MS - 1)
    expect(saves).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(saves).toEqual([{ changelog: 'Fix' }])
    expect(autosave.state().saving).toBe(true)
  })

  it('does not save when a text edit ends where it started', async () => {
    const autosave = setup()
    autosave.edit({ changelog: 'x' }, { debounce: true })
    autosave.edit({ changelog: '' }, { debounce: true })
    await vi.advanceTimersByTimeAsync(TEXT_DEBOUNCE_MS)
    expect(saves).toEqual([])
    expect(autosave.state().saving).toBe(false)
  })

  it('sends edits made during a save afterwards, diffed against what was sent', async () => {
    const autosave = setup()
    autosave.edit({ difficulty: 8 })
    await settle()
    autosave.edit({ requiredPlayers: 2 })
    await settle()
    expect(saves).toHaveLength(1)
    resolvers[0](ready)
    await settle()
    expect(saves).toEqual([{ difficulty: 8 }, { required_players: 2 }])
  })

  it('re-reads the values from a draft only when nothing is waiting to be saved', async () => {
    const autosave = setup()
    const prefilled = mapUploadFixture('draftPatch')
    autosave.edit({ changelog: 'typing' }, { debounce: true })
    autosave.sync(prefilled)
    expect(autosave.state().values.changelog).toBe('typing')
    await vi.advanceTimersByTimeAsync(TEXT_DEBOUNCE_MS)
    resolvers[0](ready)
    await settle()
    autosave.sync(prefilled)
    expect(autosave.state().values).toEqual(formValuesFromDraft(prefilled))
    autosave.edit({ difficulty: 6 })
    expect(saves).toHaveLength(1)
  })

  it('keeps name mode chosen with no name typed yet when a draft without an author is re-read', async () => {
    const unset = draftWith({ metadata: { ...ready.metadata, author_str: null, author_ref: null } })
    const autosave = setup(unset)
    autosave.edit({ authorMode: 'text' })
    await settle()
    expect(saves).toEqual([{ author_str: null, author_ref: null }])
    resolvers[0](unset)
    await settle()
    autosave.sync({ ...unset, updated_at: '2026-10-06T20:09:00+00:00' })
    expect(autosave.state().values).toMatchObject({ authorMode: 'text', authorStr: '' })
  })

  it('shows an author the server prefilled even while player mode waits for a pick', async () => {
    const autosave = setup(draftWith({ metadata: { ...ready.metadata, author_str: null, author_ref: null } }))
    autosave.sync(draftWith({ updated_at: '2026-10-06T20:09:00+00:00' }))
    expect(autosave.state().values).toMatchObject({ authorMode: 'text', authorStr: 'Bob' })
  })

  it('keeps player mode chosen with nobody picked yet when a draft is re-read', async () => {
    const autosave = setup()
    autosave.edit({ authorMode: 'player' })
    await settle()
    expect(saves).toEqual([])
    autosave.sync(draftWith({ updated_at: '2026-10-06T20:09:00+00:00' }))
    expect(autosave.state().values).toMatchObject({ authorMode: 'player', authorUser: null })
    autosave.edit({ difficulty: 6 })
    await settle()
    expect(saves).toEqual([{ difficulty: 6 }])
  })

  it('flush sends a waiting text edit at once and answers the saved draft', async () => {
    const autosave = setup()
    autosave.edit({ authorStr: 'Carol' }, { debounce: true })
    const flushed = autosave.flush()
    expect(autosave.state().saving).toBe(true)
    await settle()
    expect(saves).toEqual([{ author_str: 'Carol', author_ref: null }])
    const answer = draftWith({ updated_at: '2026-10-06T20:09:00+00:00' })
    resolvers[0](answer)
    await expect(flushed).resolves.toBe(answer)
  })

  it('flush answers null when nothing was waiting', async () => {
    await expect(setup().flush()).resolves.toBeNull()
  })

  it('flush rejects when the save it waits for fails, so publish does not go ahead', async () => {
    const autosave = setup()
    autosave.edit({ changelog: 'unsaved' }, { debounce: true })
    const flushed = autosave.flush()
    await settle()
    rejecters[0](new Error('offline'))
    await expect(flushed).rejects.toThrow('offline')
    expect(errors).toEqual([new Error('offline')])
  })

  it('flush sends a failed change again and answers the draft once it saves', async () => {
    const autosave = setup()
    autosave.edit({ difficulty: 8 })
    await settle()
    rejecters[0](new Error('offline'))
    await settle()
    const flushed = autosave.flush()
    await settle()
    expect(saves).toEqual([{ difficulty: 8 }, { difficulty: 8 }])
    resolvers[1](ready)
    await expect(flushed).resolves.toBe(ready)
  })

  it('reports a failed save and sends the change again with the next edit', async () => {
    const autosave = setup()
    autosave.edit({ difficulty: 8 })
    await settle()
    rejecters[0](new Error('offline'))
    await settle()
    expect(errors).toEqual([new Error('offline')])
    expect(autosave.state().saving).toBe(false)
    autosave.edit({ tags: ['Tech'] })
    await settle()
    expect(saves.at(-1)).toEqual({ difficulty: 8, tags: ['Tech'] })
  })

  it('sends a waiting edit when disposed, without calling back', async () => {
    const autosave = setup()
    autosave.edit({ changelog: 'last words' }, { debounce: true })
    const before = states.length
    autosave.dispose()
    await settle()
    expect(saves).toEqual([{ changelog: 'last words' }])
    resolvers[0](ready)
    await settle()
    expect(saved).toEqual([])
    expect(states).toHaveLength(before)
  })
})
