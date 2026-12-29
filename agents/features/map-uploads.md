# Admin → Map Uploads

Staff add a map by uploading the mapper's archive. The server unpacks it, checks every
file, and keeps the result as a **draft** until someone publishes or discards it; a
publish then installs the files on every host and makes the map live. This doc is the
client contract: routes, shapes, error codes, states, polling, the draft form and
publishing. Read it before touching `app/components/pages/admin/sections/mapUploads/` or a
map-upload function in `app/utils/mapUploadsApi.ts`. The rest of the admin dashboard:
[admin.md](admin.md).

## Where the code lives

Paths starting `mapUploads/` are under `app/components/pages/admin/sections/`.

| Path | Holds |
|---|---|
| `mapUploads/MapUploadsSection.tsx`, `handover.ts`, `useMapUploadsNav.ts` | the shell: tabs, the open draft and publish, the props it hands down |
| `mapUploads/*.tsx` | the screens: upload panel, draft list, report, checks, form, screenshot, publishing list and detail, drift |
| `mapUploads/*.ts` (not hooks) | pure rules, each with a `.test.ts`: `uploadState`, `draftFormState`, `reportView`, `reportLabels`, `publishState`, `publishLabels`, `driftView`. New rules go here, not in a component |
| `mapUploads/useArchiveUpload.ts`, `usePollWhile.ts` | the archive upload with abort; every poll ([Polling](#polling)) |
| `app/utils/mapUploadsApi.ts` (re-exported by `app/utils/api.ts`), `app/utils/mapUploadTypes.ts` | the map-upload fetchers (`uploadMapArchive` through `fetchMapUploadDrift`); the shapes and `MAP_UPLOAD_ERROR_CODES` |
| `app/utils/fixtures/mapUploads/`, `app/utils/fixtures/mapUploadFixtures.ts` | API payload fixtures and their loader ([Tests](#tests)) |
| `app/components/modals/MapScreenshotModal.tsx`, `mapScreenshotCrop.ts` | the screenshot crop the draft shares with Maps Management |
| `app/components/pages/admin/components/AuthorPicker.tsx`, `TagEditor.tsx` | form pieces the draft shares with Maps Management |

## Access and wiring

- Moderators and Admins (`ADMIN_DASHBOARD_ROLES`). A Cup Admin does not see the section and
  the API refuses them. Every route takes the staff bearer `userProfile.accessToken`.
- Three things are Admin-only: acknowledging dangerous map code (`acknowledgements.dangerous_code`,
  see [Map code](#map-code)), ticking the AI review (`acknowledgements.code_review`) and overriding
  its decision (`acknowledgements.code_review_override`, see [AI review](#ai-review)). The shell reads `userProfile.utbt_role === ROLE.ADMIN` and hands
  `isAdmin` to the draft form; the API refuses a Moderator's change with a 403 and its own
  message, which `mapUploadErrorMessage` shows as it is.
- Section id `map-uploads` (Game Content group). It is the only way to add a map: **Add
  Map** in Maps Management calls `openDraft(null)` from `useMapUploadsNav`, then
  `onNavigate('map-uploads')`. The Maps form only edits.
- `useMapUploadsNav` keeps the shell's state per navigation entry with `useNavState`
  (keys `admin.mapUploads.tab`, `.draftId`, `.publishId`, `.uploadedIds`), so Back and
  Forward restore the open tab, draft, selected publish and map-pack list. A section switch
  pushes no history entry, which is why Maps Management can write the state the section then
  reads. Per-entry state: [state-patterns.md](../state-patterns.md).
- Tabs: **Drafts**, **Publishing / Recent**, **Drift**. The shell (`MapUploadsSection.tsx`)
  owns the open tab, draft and publish; the props it hands the draft form and the other
  tabs are typed in `handover.ts`. `onPublished` is the shell's `openPublish`: it switches
  to Publishing / Recent with that publish selected.

## Routes

All under `/admin/map-uploads`; functions in `app/utils/mapUploadsApi.ts`.

| Route | Function | Answer |
|---|---|---|
| `POST /admin/map-uploads`, multipart field `archive` | `uploadMapArchive(token, archive, filename, { signal, onProgress })` | 201 `{ draft_ids }`, one id per map in the archive |
| `GET /drafts` | `fetchMapUploadDrafts` | `DraftSummary[]`, newest first, every staff member's drafts |
| `GET /drafts/<id>` | `fetchMapUploadDraft` | `Draft` |
| `DELETE /drafts/<id>` | `discardMapUploadDraft` | `{ deleted: true }` |
| `PATCH /drafts/<id>`, JSON body `MapUploadDraftPatch` | `patchMapUploadDraft` | `Draft` |
| `PUT /drafts/<id>/screenshot`, multipart field `file` | `uploadMapUploadScreenshot` | `Draft` |
| `POST /drafts/<id>/screenshot/embedded` | `selectEmbeddedMapUploadScreenshot` | `Draft` |
| `DELETE /drafts/<id>/screenshot` | `removeMapUploadScreenshot` | `Draft` |
| `GET /drafts/<id>/screenshot?source=staged\|embedded` | `fetchMapUploadScreenshot` | the PNG as a `Blob`; `null` on 404 |
| `POST /drafts/<id>/publish` | `publishMapUploadDraft` | 202 `{ publish_id }` → `{ kind: 'started', publishId }`; 409 `draft_invalid` with the re-checked draft in `data` → `{ kind: 'invalid', draft }` |
| `GET /publishes?limit=20` | `fetchMapUploadPublishes` (`MAP_UPLOAD_PUBLISHES_LIMIT`) | `PublishSummary[]`, newest first |
| `GET /publishes/<id>` | `fetchMapUploadPublish` | `Publish` |
| `POST /publishes/<id>/force-activate`, body `{ confirm_hosts: string[] }` | `forceActivateMapUploadPublish` | the activated `Publish` |
| `GET /drift` | `fetchMapUploadDrift` | `DriftRow[]` |

Answers use the usual `{ success, data }` envelope ([api.md](../api.md)). An empty list
comes back as `{ "success": true }` with no `data`, which `apiGetList` reads as `[]`. Error
bodies are `{ success: false, error, code, data? }`: `code` arrives as `ApiError.reason`.
The archive and screenshot uploads go through `apiUpload` (real byte progress, no timeout).

## Shapes

Types: `app/utils/mapUploadTypes.ts`, with every code list as an `as const` array. One
real response per route sits in `app/utils/fixtures/mapUploads/` (loaded through
`mapUploadFixtures.ts`), plus one draft read per AI review state
(`draft_code_review_pending.json`, `_flagged.json`, `_denied.json`). The fixtures are byte-for-byte
what the API sends and their sha256 is pinned by `mapUploadFixtures.test.ts`: never reformat them.

- Timestamps are ISO 8601 with a `+00:00` offset.
- People (`created_by`, `submitter`, `activated_by`) are `{ alias, id }` with a **string**
  id. Render them with `PlayerInfo`.
- **Draft status**: `analyzing` → `ready` or `invalid`, then `published`. A draft expires 14
  days after creation unless it has a publish (`publish_id` set); that one never expires and
  stays until discarded (`DraftExpiry`).
- **Files** (`DraftFile`): `kind` is `map`, `texture`, `sound`, `music`, `code`, `companion`
  (`.int`) or `other`. `disposition` is `install`, `skip-identical`, `keep-existing` or
  `dropped`. A dropped file has a `reason_code`; `skip-identical` and `keep-existing` have a
  `reason` only; an install usually has neither.
- **Blocks** stop publishing: `{ code, message, package, hosts, objects, capabilities }`.
  `package` is `null` for a block about the map itself; `hosts` are host names as the API
  returns them; `objects` lists missing objects, for `dangerous_code` what the code uses
  (`IpDrv.TcpLink`, `ConsoleCommand`), and for `forbidden_code` each finding with its rule
  (`R5a: native_code in BarMod.BarRelay.Connect`). `capabilities` is empty except on `dangerous_code`,
  where it lists `CODE_CAPABILITIES` values in that order. **Warnings**
  (`{ code, message, package }`) do not stop publishing. `package` names the file a code finding
  (`code_package` on a map file, `code_hooks`, `dangerous_code`) is about, and is `null` otherwise,
  a `.u` file's `code_package` included.
- **Acknowledgements**: `{ code_package, dangerous_code, code_review, code_review_override }`. The
  first three are booleans; `code_review_override` is the Admin's written reason (10 to 1000
  characters, trimmed) or `null`. `forbidden_code` has no acknowledgement: nothing a client sends
  clears it.
- **Report** (`report`): `{ code_review }`, the AI review of the map's code, or `null` when the draft
  has no code to read (or has forbidden code). A review is `{ status, verdict, reason, summary,
  gameplay, findings, model, finished_at, override_reason, cost_usd, input_tokens, output_tokens }`:
  `status` is `pending`, `running`, `done` or `failed`; `verdict` is `allow`, `review`, `deny` or
  `null` while pending; `reason` says why a `failed` review has no answer; `gameplay` is one
  `{ class, description }` per class; each finding is `{ severity, rule, package, class, function,
  evidence, explanation }` with `severity` `info` to `critical` (`CODE_REVIEW_SEVERITIES`), `rule` a
  policy rule `1` to `8`, `obfuscation` or `other` (`CODE_REVIEW_RULES`), and `evidence` the quoted
  listing lines. `model` is the model that answered. Cost and tokens are filled only for an Admin and
  are `null` for a Moderator.
- **Publish state**: `validating` → `storing` → `compressing` → `registering` →
  `distributing` → `active`, or `failed` from any step, with the reason in `error`.
  `activation` is `auto` or `forced`. `version` is `{ old_map, mode }`, both `null` for a
  new map. `force_available_at` may be `null` before the hosts are asked.
- **Publish hosts**: `{ host, state, detail, updated_at }`. `host` is the name the API
  returns; the launcher knows nothing else about a host. `state` is `pending`, `installed`,
  `conflict` (the host holds a different copy of a package) or `error` (it could not install
  a file); `detail` says what is wrong, or is `null`.
- **Drift** (`DriftRow`): `{ file, locations }`. A location's `location` is `redirect` (the
  download server players fetch from) or a host name; its `state` is `present`, `conflict`
  or `error`.

Show the server's `message`, `reason` and `detail` as they are. `reportLabels.ts` and
`publishLabels.ts` add a plain label per status, kind, disposition and code; each table is a
`Record` over the full code list, so a new code fails the typecheck until it has words.

## Errors

`mapUploadErrorMessage(error)` turns any failure into one sentence for staff:

| Error | Message |
|---|---|
| `AbortError` (`isAbortError`) | The upload was cancelled |
| 413 with a JSON `error` (too many entries, expands too far) | The server's message |
| 413 without one (often not JSON) | Over the `MAP_ARCHIVE_MAX_LABEL` (1 GB) upload limit |
| 422 `no_map` / `bad_archive` | No `.unr` in the archive / the archive could not be opened |
| 409 `draft_invalid`, `too_early`, `stragglers_changed`, `not_distributing` | One plain message each (publish and force-activate) |
| 404 | The draft no longer exists (discarded or expired) |
| anything else | The error's message, or a generic retry line |

## Upload

- `archiveProblem` refuses, before sending: a name not ending in `.zip`, `.rar` or `.7z`
  (`ARCHIVE_ACCEPT`), an empty file, or one over `MAP_ARCHIVE_MAX_BYTES` (1 GiB).
- `uploadReducer` states: `idle` → `uploading` (`loaded`, `total`) → `done` (draft ids) or
  `error` (message). `total` is the file size until the browser reports one. Cancel aborts
  the request and returns to `idle`; the `AbortError` that follows is ignored. A new file is
  accepted from `idle`, `done` or `error`, never over a running upload.
- `uploadOutcome`: one draft opens its report; several (a map pack) list as buttons above
  the drafts table until dismissed (`uploadedIds`).
- `useArchiveUpload` lives in the section shell: switching tabs keeps the upload running,
  leaving the section aborts it.

## Drafts and the report

- The list keeps the API's order (newest first) and polls while any draft is `analyzing`.
- On phones the list is DataTable cards ([admin.md](admin.md#tables-on-phones)): map, status
  and Discard / Open on the face; issues, uploader and expiry in the panel. Tapping the card
  opens the draft, as a row click does.
- **Discard** asks first (`DiscardDraftDialog`, shared by the list and the report) and works
  on every draft. Without a publish the draft is deleted with its files. With a publish it
  leaves the list and its files are deleted, but the server keeps it with its publish
  history.
- An open draft that answers 404 (someone else discarded it) is dropped from the report with
  the message, and polling stops.
- The report is a container (`@container/draft`), so its layout follows its own width, not
  the window's. From `@5xl/draft` (64rem) it has two columns with the Publish panel sticky at
  the top right; below that it is one column and the Publish panel is a bar stuck to the
  bottom of the view.
- **Hero**: the staged screenshot, name, status, archive, uploader, expiry, Discard, and View
  publish once published.
- **AI review** (`AiReviewPanel`), above Checks whenever `report.code_review` is set: see
  [AI review](#ai-review).
- **Checks** (`DraftChecks`): blocks, then warnings, titled by `blockTitle` / `warningTitle`.
  Up to 6 missing objects show inline; more collapse into a list grouped by `groupObjects`,
  with Copy all. A block with `capabilities` shows them as "Can reach" chips
  (`CAPABILITY_LABEL`) and its objects as whole paths, not grouped. A `forbidden_code` block shows
  `blockMessage` (`FORBIDDEN_CODE_LINE`) instead of the server's message, and its findings as whole
  paths under "Found". A finding a form field
  fixes gets **Fix** (block) or **Review** (warning), which scrolls to that field through
  `blockField` / `warningField` and `scrollToDraftField`.
- **Files** (`DraftFiles`): ordered by `sortFiles` (the map first, then install, already
  there, keep ours, dropped, then by name), with a count per outcome and the bytes to install.

## Draft form

`DraftWorkspace` (`DraftForm.tsx`) wraps the report's Checks and Files panels. A draft that
is not published gets the **Map details** panel under them and the **Publish** panel beside
them; a published draft gets no form, only a Published card linking to its publish. Each
form section has an id from `draftFieldId(draft.id, field)`, the target of Fix, Review and
the publish checklist.

**Autosave** (`createDraftAutosave` in `draftFormState.ts`):

- Each change sends a `PATCH` with only the fields that changed (`draftPatch`), and the
  report shows the `Draft` that comes back, so blocks and warnings are always the server's.
- Text fields (free-text author, changelog) wait `TEXT_DEBOUNCE_MS` (600 ms) after the last
  key; everything else saves at once. One save runs at a time; edits made meanwhile go in
  the next one.
- `sync(draft)` re-reads the form values from a new `Draft` only while no edit is waiting
  or saving, so server prefills land without overwriting typing.
- `flush()` sends any waiting edit and rejects if that save fails. `dispose()` still sends
  a waiting edit, so leaving the draft never drops typing.

| Field | Rules | Sent as |
|---|---|---|
| Map name | Shown only while a name block (`nameBlocks`) is present, prefilled with `suggestMapName`. **Rename** stays off while `hasMapTitle` is false (no letter after the `CTF-BT-` prefix) | `map_name` in its own `PATCH` after a flush; the server re-runs the checks, so the draft goes back to `analyzing` |
| Author (required) | `AuthorPicker` with its mode toggle in the label row. Player mode is the default; Name mode shows when the draft stores a free-text author (`formValuesFromDraft`). Player mode sends nothing until a player is picked. While no author is set (`hasAuthor`), a re-read keeps the chosen mode unless the server's author changed (a version prefill) | `author_str` with `author_ref: null`, or `author_ref` with `author_str: null` |
| Tags (optional) | `TagEditor`, suggestions from `fetchAdminMapTags` | `tags` |
| Difficulty (required) | 1–10 | `difficulty` |
| Required players (required) | 1–12, prefilled by the server; a value other than `metadata.required_players_suggested` shows a note | `required_players` |
| Changelog (optional) | Text | `changelog` |
| Version | A switch, the old map, the mode. Turning the switch off clears both | `version_target`, `version_mode` |
| Code | "I reviewed the code in this archive", shown when `hasCodePackage` (a `code_package` warning or `code_package_unacknowledged` block), listing `codeFiles`. "I've read this map's code", shown when `hasDangerousCode`; Admin-only (see [Map code](#map-code)). "I've read the AI review" for a flagged review, and the override reason and button for a denied one; Admin-only (see [AI review](#ai-review)) | `acknowledgements: { code_package }`, `{ dangerous_code }`, `{ code_review }`, `{ code_review_override }` |

The server enforces the required fields: no author, no difficulty and an empty name are
the `author_missing`, `difficulty_missing` and `name_empty` blocks.

`draftPatch` sends only the acknowledgement that changed, never both, so a Moderator ticking the
code package never resends the Admin-only one.

### Map code

The server scans every package that carries code, the map file included, and reports:

| Finding | Code | Label | Cleared by |
|---|---|---|---|
| A map file with its own scripts | `code_package` warning, `code_package_unacknowledged` block (`package` is the map's) | "The map carries its own scripts", "The map's own scripts have not been reviewed yet" | the code tick |
| Code that hooks into players and the game (mutators, player classes, game types, HUDs, consoles) | `code_hooks` warning | "The code hooks into players and the game" | the code tick |
| Code that can reach the network, files and programs, objects by name, the console and clipboard, or UTBT's own packages; builds commands or names at runtime; runs native code; or can't be read | `dangerous_code` block with `capabilities` and `objects` | "The code can do something dangerous and needs an Admin to read it" | the Admin-only tick |
| The same, after an Admin's tick | `dangerous_code` warning | "An Admin read the dangerous code" | nothing to do |
| A native program or loader/anti-cheat code | `forbidden_code` block with `objects` | "Forbidden code", with "This upload contains a native program or loader/anti-cheat code. Remove it to publish." | nothing: the uploader removes it and uploads again |

A map-file finding is told apart from a `.u` one by its `package`: the block's or warning's
`package` matches a kept `map` file's name (`mapFileOf`), never the message's wording.
`codeFiles` lists those map files with the kept `code` files.

The dangerous-code tick shows the capabilities (`dangerousCapabilities`, from every
`dangerous_code` block, in contract order): `CAPABILITY_LABEL` names the three the decoder adds
"Builds commands or names at runtime" (`computed_sink`), "Native code" (`native_code`) and "Code
that can't be read" (`undecodable`). The Code section ends with `CODE_BLIND_SPOTS` for any
code: the check reads the compiled code, but can't know a string built while the game runs, or
what a package already on the servers or the game itself does when the code calls it. `dangerousCodeAcknowledgement(isAdmin)`
disables it for a Moderator with "Only an Admin can tick this. Ask an Admin to read the code.",
shown under it and tied to the checkbox with `aria-describedby`. The Code section also shows
when a draft has dangerous code but no code package (a map that places one of our actors).

**Forbidden code** (`hasForbiddenCode`). The Code section opens with a red notice, "Forbidden code"
and `FORBIDDEN_CODE_LINE`, listing `forbiddenPackages`, with no tick box; it shows even when the
draft has no other code finding. `publishGate` stays closed for it before anything else ("Remove
the forbidden code first. No tick clears it."), whatever is ticked, and `readinessItems` adds
"Remove the forbidden code".

### AI review

When a draft has code, the server has an AI read it against the map-code policy and gates the
publish on its verdict. The shape is under [Shapes](#shapes) (`report.code_review`).

| State (`codeReviewState`) | From | Panel | Block | Cleared by |
|---|---|---|---|---|
| `pending` | `status` `pending` or `running` | a spinner with `CODE_REVIEW_PENDING_LINE` ("Reading the map's code, about a minute") | `code_review_pending` | nothing: it clears itself |
| `allow` | `done`, `allow` | "Allowed" | none | - |
| `review` | `done`, `review` | "Needs a review" | `code_review_flagged` | the Admin-only "I've read the AI review" |
| `failed` | `failed` | "Needs a review", with "The AI couldn't finish the review, so an Admin must read the code." and the server's `reason` | `code_review_flagged` | the same tick |
| `deny` | `done`, `deny` | "Denied" | `code_review_denied` | an Admin's written override |
| `overridden` | `done`, `deny` with `override_reason` | "Denied" and "Overridden", with the reason | none | - |

- The panel (`AiReviewPanel`) shows the verdict chip (`codeReviewChip`), the summary, "What each class
  does" (one `gameplay` line per class), the findings grouped by severity, worst first
  (`findingsBySeverity`), and "Read by <model>, <when>" (the exact time on hover). Each finding shows
  its severity, `class.function` (`findingLocation`, the package on hover), the rule in plain words
  (`CODE_REVIEW_RULE_LABEL`), the explanation and the evidence in a monospace `<pre>` that scrolls
  inside itself. Evidence is React text, never HTML. An Admin also sees the cost and tokens.
  "Read by an Admin" shows once a flagged review is ticked. A failed review shows no findings and no
  findings count.
- The open draft polls while `isCodeReviewPending`, so the verdict lands by itself
  (`shouldPollDraft`, [Polling](#polling)).
- `isCodeReviewFlagged` and `isCodeReviewDenied` read the review (and the block, so a block alone also
  counts); `hasCodeReviewControls` opens the Code section for either. "I've read the AI review"
  (`codeReviewAcknowledgement(isAdmin)`) is disabled for a Moderator with "Only an Admin can tick
  this. Ask an Admin to read the AI review.". For a denied review the Code section has "Why the AI's
  decision is wrong", a textarea capped at `OVERRIDE_REASON_MAX`, with a counter, and "Override the
  AI's decision", enabled once `overrideReasonProblem` is `null` (10 to 1000 characters after
  trimming). The trimmed reason goes as `acknowledgements.code_review_override`. Once overridden, the
  section shows the reason and "Withdraw the override", which sends `null`.
  `codeReviewOverrideAccess(isAdmin)` disables the textarea and both buttons for a Moderator with
  "Only an Admin can override the AI's decision. Ask an Admin to read the AI review.", shown under
  them and tied to each with `aria-describedby`. On touch the buttons are 44 px tall.
- An `allow` never clears `dangerous_code`: that tick is still needed. A review tick never clears a
  deny.
- A Moderator who sends either key gets a 403 with the server's message, which
  `mapUploadErrorMessage` shows as it is.

`suggestMapName` normalises the prefix: `ctf-bt-Foo`, `Foo`, `CTF-BTFoo`, `CTF-Foo`,
`BT-Foo` and `ctf_bt_Foo` all become `CTF-BT-Foo`. The field stays editable.

**Screenshot** (`DraftScreenshot.tsx`). The staged image is fetched with the staff bearer
(`fetchMapUploadScreenshot(…, 'staged')`) and shown through an object URL, because an
`<img>` cannot send the token. `useStagedScreenshot` loads it once for the hero and the form;
a change bumps a revision that reloads it. Upload or Replace opens `MapScreenshotModal` in
callback mode and sends the square crop. **Use the map's own** appears when
`screenshot.embedded_available` and another source is staged. With no screenshot the report
carries the `no_screenshot` warning and Publish asks for confirmation.

**New version** (`VersionTargetPicker`). The server's `version.candidates` come first as
one-click suggestions, then `MapSearchInput` searches active maps. The modes:

- `update`: records, team records, playtime, reviews and favourites move to the new map; the
  old map is retired.
- `rework-retire`: the old map is retired with its records; the new one starts clean.
- `rework-keep-both`: both stay votable, each with its own records.

Setting the old map makes the server prefill difficulty, tags, author, required players and
the screenshot; `sync` brings them into the form. The `event_pool` warning and the
`version_target_invalid` / `version_target_has_successor` blocks show with the report's
other findings.

## Publish

- `publishGate(draft)` enables the button only when the draft is `ready` with no blocks and no
  forbidden code, its code package (if any) is acknowledged, an Admin has acknowledged its dangerous code (if
  any), the AI review is not running, an Admin has read a flagged review and overridden a denied one,
  and it has a mode whenever it has an old map.
  `reason` says what is missing: for the AI review, "The AI review is still running.", "An Admin must
  read the AI review." or "An Admin must override the AI's decision.".
- The Publish panel shows a headline and, in the two-column layout, the checklist from
  `readinessItems(draft, values)`: author, difficulty and required players first (from the
  live form values), then the remaining blocks (not counting `author_missing` and
  `difficulty_missing` again), warnings, forbidden code to remove, code review, the Admin's read of dangerous code,
  the AI review (waiting, the Admin's read or the Admin's override, as `code-review`), new
  map or the one it replaces, and
  the optional screenshot. Each item scrolls to its field. As a bottom bar it shows the
  first item still to do, or the gate's reason.
- Pressing Publish first `flush`es, then re-checks the gate on the saved draft
  (`publishNextStep`: `blocked`, `confirm-no-screenshot` or `publish`). A failed flush
  publishes nothing and shows the error.
- 202: `onPublished(publishId)`. 409 `draft_invalid`: the report shows the re-checked `Draft`
  from the response with `DRAFT_CHANGED_MESSAGE` (`publishOutcome`). Anything else: the
  `mapUploadErrorMessage` line.

## Publishing / Recent

- The selected publish (`publishId` from the shell, or a row clicked in the list) shows above
  the recent list, with **Close** and **Open draft**. The list keeps the API's order.
- On phones the recent list is DataTable cards: map and state on the face; hosts, created and
  went live in the panel. Tapping the card selects the publish.
- The publish view (`PublishDetail`, `@container/publish`) shows its state, start time, the
  map it replaces and how, the step tracker (`publishSteps`), the status line, Force live,
  and the Hosts panel (`hostProgress`, one card per host; conflict and error tinted red).
- A failed publish has no step tracker, because the API does not say where it stopped; it
  shows its `error`.
- A publish that answers 404 shows "This publish no longer exists." (`publishErrorMessage`)
  and stops polling.

## Force live

The rules are in `publishState.ts`:

- **Stragglers** (`publishStragglers`): every host not `installed`, in the API's order.
- **Availability** (`forceAvailability(publish, now)`): `closed` unless the publish is
  `distributing` with at least one straggler; `waiting` before `force_available_at` (or while
  it is `null`); `available` from then on. The server sets that time 15 minutes after the
  hosts were asked. The panel re-renders at that moment.
- **Confirmation** (`forceConfirmation`): a snapshot of the stragglers taken when the dialog
  opens. The dialog lists them, and confirming sends exactly those names as `confirm_hosts`,
  even if a poll changes the publish behind the dialog. The dialog hides once a poll shows
  the publish is no longer `distributing`.
- **Success** answers the activated `Publish` (`activation: "forced"`), which replaces the one
  on screen; the list is re-read.
- **Errors** are 409s, handled by `forceActivateFailure`. The launcher re-reads the publish
  after each:

  | Code | Meaning | Launcher |
  |---|---|---|
  | `too_early` | `force_available_at` has not passed on the server | Closes the dialog, shows the message |
  | `stragglers_changed` | `confirm_hosts` is not exactly the current stragglers | If force is still available, asks again with the new list and the message in the dialog; otherwise closes quietly |
  | `not_distributing` | The publish went live or failed meanwhile | Closes the dialog, shows the message |

## Polling

Everything polls through `usePollWhile`, which wraps `createPoller`
([state-patterns.md](../state-patterns.md)) at `ANALYSIS_POLL_MS` (3 s) and pauses while the
page is hidden:

- an open draft while it is `analyzing` or its AI review is pending (`shouldPollDraft`); the drafts
  list while any draft is `analyzing`;
- the selected publish while `shouldPollPublish` holds: until `active` or `failed`, including
  after a failed first read, but never after a 404;
- the publishes list while any listed publish is unsettled.

## Drift

A read-only table of packages whose copies differ between locations: the file, then one row
per location with its state, short sha256 (`shortSha`, full value on hover), size and last
seen. Rows not `present` are tinted red. `filterDriftRows` matches part of the file name,
ignoring case. No actions; the report is read once when the tab opens.

On phones each file is one card: the file and every location with its state on the face, and
sha256, size and last seen in the panel, each listed per location. The table keeps one row per
location, so its cells render per location and the panel cells list them all.

## Tests

API functions against the fixtures: `app/utils/api.mapUploads.test.ts`,
`api.mapUploadDraftForm.test.ts`, `api.mapPublishes.test.ts`. Pure modules: the `*.test.ts`
files in `mapUploads/`. Fixture integrity: `app/utils/fixtures/mapUploadFixtures.test.ts`.
Section visibility: `app/components/pages/admin/registry.test.ts`. Map code in the report,
the Admin-only tick, as a Moderator and as an Admin, and forbidden code with no tick box:
`e2e/admin-map-upload-code.spec.ts`. The AI review panel in every state, evidence as text, the
pending poll, the Admin-only tick and override, as a Moderator and as an Admin, and the panel on a
phone: `e2e/admin-map-upload-ai-review.spec.ts`. Phone cards for the three
lists: `e2e/mobile/admin-cards.spec.ts`; the mobile crawl covers each tab (`admin/map-uploads`,
`admin/map-uploads-publishing`, `admin/map-uploads-drift`).
