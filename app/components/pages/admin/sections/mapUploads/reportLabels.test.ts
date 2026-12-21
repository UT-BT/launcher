import { describe, expect, it } from 'vitest'
import { mapUploadFixture } from '@/app/utils/fixtures/mapUploadFixtures'
import {
  BLOCK_CODES, CODE_CAPABILITIES, CODE_REVIEW_RULES, CODE_REVIEW_SEVERITIES, DRAFT_STATUSES, FILE_DISPOSITIONS, FILE_KINDS, WARNING_CODES, type Draft, type DraftBlock,
} from '@/app/utils/mapUploadTypes'
import {
  BLOCK_TITLE, CAPABILITY_LABEL, CODE_BLIND_SPOTS, CODE_REVIEW_PENDING_LINE, CODE_REVIEW_RULE_LABEL, CODE_REVIEW_SEVERITY_LABEL, DISPOSITION_LABEL, DRAFT_STATUS_LABEL, FILE_KIND_LABEL, FORBIDDEN_CODE_LINE, WARNING_TITLE,
  blockMessage, blockTitle, countLabel, fileReason, warningTitle,
} from './reportLabels'

describe('report labels', () => {
  it('names every status, disposition, kind, block and warning in words', () => {
    const labels = [
      ...DRAFT_STATUSES.map((s) => DRAFT_STATUS_LABEL[s].label),
      ...FILE_DISPOSITIONS.map((d) => DISPOSITION_LABEL[d].label),
      ...FILE_KINDS.map((k) => FILE_KIND_LABEL[k]),
      ...BLOCK_CODES.map((c) => BLOCK_TITLE[c]),
      ...WARNING_CODES.map((c) => WARNING_TITLE[c]),
      ...CODE_CAPABILITIES.map((c) => CAPABILITY_LABEL[c]),
      ...CODE_REVIEW_SEVERITIES.map((s) => CODE_REVIEW_SEVERITY_LABEL[s].label),
      ...CODE_REVIEW_RULES.map((r) => CODE_REVIEW_RULE_LABEL[r]),
    ]
    for (const label of labels) {
      expect(label.trim()).not.toBe('')
      expect(label).not.toMatch(/_/)
    }
  })
})

describe('code titles', () => {
  const draft = mapUploadFixture('draft') as Draft
  const mapCode: Draft = {
    ...draft,
    blocks: [{ code: 'code_package_unacknowledged', message: 'CTF-BT-Foo.unr carries its own scripts and must be acknowledged.', package: 'CTF-BT-Foo', hosts: [], objects: [], capabilities: [] }],
    warnings: [{ code: 'code_package', message: 'CTF-BT-Foo.unr carries its own scripts (1 class), which will run on every server and in every player\'s game.', package: 'CTF-BT-Foo' }],
  }

  it('says a map file carries its own scripts', () => {
    expect(blockTitle(mapCode, mapCode.blocks[0])).toBe("The map's own scripts have not been reviewed yet")
    expect(warningTitle(mapCode, mapCode.warnings[0])).toBe('The map carries its own scripts')
  })

  it('tells a map file from the package the warning names, never from its wording', () => {
    expect(warningTitle(mapCode, { code: 'code_package', message: 'Reworded.', package: 'ctf-bt-foo' })).toBe('The map carries its own scripts')
    expect(warningTitle(mapCode, { code: 'code_package', message: 'CTF-BT-Foo.unr is a code package.', package: null })).toBe(WARNING_TITLE.code_package)
  })

  it('keeps the code package titles for a .u file', () => {
    const embedded = mapUploadFixture('draftScreenshotEmbedded')
    const block = embedded.blocks.find((b) => b.code === 'code_package_unacknowledged') as DraftBlock
    const warning = mapUploadFixture('draftScreenshotPut').warnings.find((w) => w.code === 'code_package')
    expect(blockTitle(embedded, block)).toBe(BLOCK_TITLE.code_package_unacknowledged)
    expect(warning && warningTitle(draft, warning)).toBe(WARNING_TITLE.code_package)
  })

  it('titles dangerous code and hooks', () => {
    const embedded = mapUploadFixture('draftScreenshotEmbedded')
    const block = embedded.blocks.find((b) => b.code === 'dangerous_code') as DraftBlock
    const hooks = embedded.warnings.find((w) => w.code === 'code_hooks')
    expect(blockTitle(embedded, block)).toBe('The code can do something dangerous and needs an Admin to read it')
    expect(hooks && warningTitle(embedded, hooks)).toBe('The code hooks into players and the game')
    expect(warningTitle(embedded, { code: 'dangerous_code', message: 'BarMod.u uses code that can open network connections: IpDrv.TcpLink. An Admin acknowledged it.', package: 'BarMod' }))
      .toBe('An Admin read the dangerous code')
  })

  it('names every capability in words', () => {
    expect(CODE_CAPABILITIES.map((c) => CAPABILITY_LABEL[c])).toEqual([
      'Network', 'Files and programs', 'Loads objects by name', 'Console and clipboard', "UTBT's own packages",
      'Builds commands or names at runtime', 'Native code', "Code that can't be read",
    ])
  })

  it('says the check reads the compiled code and names what it still cannot know', () => {
    expect(CODE_BLIND_SPOTS).toMatch(/reads the compiled code/)
    expect(CODE_BLIND_SPOTS).toMatch(/string built while the game runs/)
    expect(CODE_BLIND_SPOTS).not.toMatch(/called by number/)
  })
})

describe('AI review labels', () => {
  it('titles the three AI review blocks', () => {
    expect(BLOCK_TITLE.code_review_pending).toBe("The AI review is still reading the map's code")
    expect(BLOCK_TITLE.code_review_flagged).toBe('The AI review asks an Admin to read the code')
    expect(BLOCK_TITLE.code_review_denied).toBe("The AI review denied the map's code")
  })

  it('says each policy rule in plain words, never as a number', () => {
    for (const rule of CODE_REVIEW_RULES) expect(CODE_REVIEW_RULE_LABEL[rule]).not.toMatch(/^\d|rule/i)
    expect(CODE_REVIEW_RULE_LABEL['4']).toBe('Opens network connections')
    expect(new Set(Object.values(CODE_REVIEW_RULE_LABEL)).size).toBe(CODE_REVIEW_RULES.length)
  })

  it('tones the severities from red to muted', () => {
    expect(CODE_REVIEW_SEVERITIES.map((s) => CODE_REVIEW_SEVERITY_LABEL[s].tone)).toEqual(['muted', 'accent', 'amber', 'red', 'red'])
  })

  it('says how long the review takes', () => {
    expect(CODE_REVIEW_PENDING_LINE).toBe("Reading the map's code, about a minute")
  })
})

describe('forbidden code', () => {
  const embedded = mapUploadFixture('draftScreenshotEmbedded')
  const forbidden = embedded.blocks.find((b) => b.code === 'forbidden_code') as DraftBlock

  it('titles the block and replaces its message with the line that says to remove it', () => {
    expect(blockTitle(embedded, forbidden)).toBe('Forbidden code')
    expect(blockMessage(forbidden)).toBe('This upload contains a native program or loader/anti-cheat code. Remove it to publish.')
    expect(FORBIDDEN_CODE_LINE).toBe(blockMessage(forbidden))
  })

  it('keeps the message of every other block', () => {
    for (const block of embedded.blocks.filter((b) => b.code !== 'forbidden_code')) expect(blockMessage(block)).toBe(block.message)
  })
})

describe('fileReason', () => {
  const files = mapUploadFixture('draft').files

  it('uses the reason the report gives', () => {
    const readme = files.find((f) => f.file === 'readme.txt')
    expect(readme && fileReason(readme)).toBe('Not an Unreal package.')
  })

  it('explains an install that carries no reason', () => {
    const map = files.find((f) => f.file === 'CTF-BT-Foo.unr')
    expect(map && fileReason(map)).toBe('New to the servers, so it will be installed.')
  })
})

describe('countLabel', () => {
  it('pluralises', () => {
    expect(countLabel(1, 'block')).toBe('1 block')
    expect(countLabel(2, 'warning')).toBe('2 warnings')
    expect(countLabel(0, 'block')).toBe('0 blocks')
  })
})
