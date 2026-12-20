import type {
  BlockCode, CodeCapability, CodeReviewRule, CodeReviewSeverity, Draft, DraftBlock, DraftFile, DraftStatus, DraftWarning, FileDisposition, FileKind, WarningCode,
} from '@/app/utils/mapUploadTypes'
import type { Tone } from '../../types'

export const DRAFT_STATUS_LABEL: Record<DraftStatus, { label: string; tone: Tone }> = {
  analyzing: { label: 'Analysing', tone: 'amber' },
  ready: { label: 'Ready', tone: 'emerald' },
  invalid: { label: 'Blocked', tone: 'red' },
  published: { label: 'Published', tone: 'accent' },
}

export const DISPOSITION_LABEL: Record<FileDisposition, { label: string; summary: string; tone: Tone }> = {
  install: { label: 'Install', summary: 'to install', tone: 'emerald' },
  'skip-identical': { label: 'Already there', summary: 'already there', tone: 'accent' },
  'keep-existing': { label: 'Keep ours', summary: 'kept ours', tone: 'amber' },
  dropped: { label: 'Dropped', summary: 'dropped', tone: 'red' },
}

export const FILE_KIND_LABEL: Record<FileKind, string> = {
  map: 'Map',
  texture: 'Textures',
  sound: 'Sounds',
  music: 'Music',
  code: 'Code package',
  companion: 'Code strings (.int)',
  other: 'Not a UT package',
}

export const BLOCK_TITLE: Record<BlockCode, string> = {
  bad_prefix: 'The map name must start with CTF-BT- or CTF-BT+',
  bad_characters: 'The map name has characters UT cannot use',
  name_too_long: 'The map name is longer than 63 characters',
  name_taken: 'A map with this name already exists',
  missing_package: 'The map needs a package that players cannot get',
  host_only_package: 'The map needs a package that players cannot download',
  reserved_name: 'A package uses a reserved name',
  collision_missing_objects: 'A package clashes with a different copy we already have',
  collision_unverifiable: 'A package clashes with a copy that cannot be checked',
  code_package_unacknowledged: 'The code package has not been reviewed yet',
  version_target_invalid: 'The map this replaces cannot be used',
  version_target_has_successor: 'The map this replaces already has a newer version',
  name_empty: 'The map name is empty after its prefix',
  author_missing: 'The author is not set',
  difficulty_missing: 'The difficulty is not set',
  dangerous_code: 'The code can do something dangerous and needs an Admin to read it',
  forbidden_code: 'Forbidden code',
  code_review_pending: "The AI review is still reading the map's code",
  code_review_flagged: 'The AI review asks an Admin to read the code',
  code_review_denied: "The AI review denied the map's code",
}

export const FORBIDDEN_CODE_LINE = 'This upload contains a native program or loader/anti-cheat code. Remove it to publish.'

export const WARNING_TITLE: Record<WarningCode, string> = {
  required_players_mismatch: 'Required players differs from the map name',
  no_screenshot: 'No screenshot',
  code_package: 'Ships a code package',
  event_pool: 'The old map is in an event that is still running',
  name_normalised: 'The map name prefix was corrected',
  code_hooks: 'The code hooks into players and the game',
  dangerous_code: 'An Admin read the dangerous code',
}

export const CAPABILITY_LABEL: Record<CodeCapability, string> = {
  network: 'Network',
  files: 'Files and programs',
  reflection: 'Loads objects by name',
  console: 'Console and clipboard',
  own_packages: "UTBT's own packages",
  computed_sink: 'Builds commands or names at runtime',
  native_code: 'Native code',
  undecodable: "Code that can't be read",
}

export const CODE_REVIEW_PENDING_LINE = "Reading the map's code, about a minute"

export const CODE_REVIEW_SEVERITY_LABEL: Record<CodeReviewSeverity, { label: string; tone: Tone | 'muted' }> = {
  info: { label: 'Info', tone: 'muted' },
  low: { label: 'Low', tone: 'accent' },
  medium: { label: 'Medium', tone: 'amber' },
  high: { label: 'High', tone: 'red' },
  critical: { label: 'Critical', tone: 'red' },
}

export const CODE_REVIEW_RULE_LABEL: Record<CodeReviewRule, string> = {
  1: "Reads settings that aren't the map's own",
  2: "Runs console commands that aren't gameplay",
  3: 'Writes files or logs',
  4: 'Opens network connections',
  5: 'Uses the clipboard',
  6: "Touches UTBT's own classes or the anti-cheat",
  7: "Reaches the player's PC beyond drawing and sound",
  8: 'Sends player data out of the game',
  obfuscation: 'Hides what it does',
  other: 'Something else',
}

export const CODE_BLIND_SPOTS = "The check reads the compiled code, but it can't know the value of a string built while the game runs, or what a package already on the servers or the game itself does when this code calls it, so read the code itself."

const MAP_CODE_BLOCK_TITLE = "The map's own scripts have not been reviewed yet"
const MAP_CODE_WARNING_TITLE = 'The map carries its own scripts'

function mapFiles(draft: Draft): DraftFile[] {
  return draft.files.filter((file) => file.kind === 'map' && file.disposition !== 'dropped')
}

function packageName(file: string): string {
  return file.replace(/\.[^.]*$/, '').toLowerCase()
}

export function mapFileOf(draft: Draft, name: string | null): DraftFile | null {
  if (name === null) return null
  const lowered = name.toLowerCase()
  return mapFiles(draft).find((file) => packageName(file.file) === lowered) ?? null
}

export function blockTitle(draft: Draft, block: DraftBlock): string {
  if (block.code === 'code_package_unacknowledged' && mapFileOf(draft, block.package)) return MAP_CODE_BLOCK_TITLE
  return BLOCK_TITLE[block.code]
}

export function blockMessage(block: DraftBlock): string {
  return block.code === 'forbidden_code' ? FORBIDDEN_CODE_LINE : block.message
}

export function warningTitle(draft: Draft, warning: DraftWarning): string {
  if (warning.code === 'code_package' && mapFileOf(draft, warning.package)) return MAP_CODE_WARNING_TITLE
  return WARNING_TITLE[warning.code]
}

const DEFAULT_REASON: Record<FileDisposition, string> = {
  install: 'New to the servers, so it will be installed.',
  'skip-identical': 'An identical copy is already on the servers.',
  'keep-existing': 'A different copy is already on the servers and the map works with it.',
  dropped: 'It will not be published.',
}

export function fileReason(file: DraftFile): string {
  return file.reason || DEFAULT_REASON[file.disposition]
}

export function countLabel(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}
