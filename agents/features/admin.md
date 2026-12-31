# Admin dashboard

The staff admin page (`app/components/pages/admin/`): who may open which section, the
server rules behind its slice of `app/utils/api.ts`, and the sections whose contract is
not visible in the code. Admin → Map Uploads has its own doc: [map-uploads.md](map-uploads.md).

## Where the code lives

Paths starting `admin/` are under `app/components/pages/`.

| Path | Holds |
|---|---|
| `admin/AdminPage.tsx` | the page (lazy in `Main.tsx`): resolves the open section, falls back to the first visible one, guards it |
| `admin/registry.tsx`, `admin/types.ts` | `ADMIN_GROUPS`, `ADMIN_SECTIONS`, the `AdminSectionId` union and `AdminSectionProps`; `registry.test.ts` pins groups, order and roles |
| `admin/AdminLayout.tsx`, `admin/AdminGuard.tsx` | the grouped section nav (a `<select>` below `lg`); the Restricted card |
| `admin/components/` | the kit every section is built from: `SectionShell`, `TableControls` + `useAdminTable`, `AdminCardFace`, `controls.tsx`, `useAdminFilterPresets`, `AuthorPicker`, `TagEditor` |
| `admin/sections/` | one `<Name>Section.tsx` per section, its modals, and pure helpers with tests (`streamerRoster.ts`, `mapVideoFile.ts`, `featuredTags.ts`, `dailyMapPlan.ts`) |
| `admin/sections/mapUploads/` | Map Uploads ([map-uploads.md](map-uploads.md)) |
| `admin/sections/serverSettings/` | the Server Settings dialog, its fetchers and its pure state ([Server settings](#server-settings)) |
| `admin/recap/` | the Recap owner page ([Owner pages](#owner-pages)): `RecapAdminPage.tsx` (lazy), pure `recapAdminView.ts` + test, `recapAdminApi.ts` |
| `app/utils/roles.ts` | `ROLE`, `isStaff` and the role allow-lists |
| `app/utils/api.ts`, `app/utils/chartBuckets.ts` | the admin fetchers, each next to its domain; the Overview chart's ranges and buckets |
| `e2e/admin-streamers.spec.ts`, `e2e/admin-maps-video.spec.ts`, `e2e/admin-featured-tags.spec.ts`, `e2e/admin-daily-map.spec.ts`, `e2e/admin-server-operations.spec.ts` | Playwright with a mocked staff session |
| `e2e/mobile/admin-cards.spec.ts` | the phone cards of the tiered admin tables ([Tables on phones](#tables-on-phones)) |
| `e2e/recap-admin.spec.ts` | the Recap owner page on a stubbed API, owner and non-owner |
| `e2e/admin-ban-category.spec.ts` | the ban category in the user dialog, and a system row in the audit log |

## Access

- The server authorises every `/admin/*` route and audit-logs every mutation. The client
  role checks (`isStaff` in `app/utils/roles.ts`, each section's `roles`) only decide what
  to show; never treat them as the security boundary.
- Sections are registered in `app/components/pages/admin/registry.tsx` with `roles` set to
  `ADMIN_DASHBOARD_ROLES` (Moderator, Admin) or `ADMIN_ONLY_ROLES` (Admin).
- Each section is `lazy()` in the registry and renders inside a `Suspense` in `AdminPage.tsx`, so
  opening the dashboard loads only the open section. Register a new one the same way, never with
  a static import: one eager section pulls its whole module graph into every first visit.
- `utbt_role` is not a hierarchy: Cup Admin (3) is a sibling of Moderator and Admin and
  gets no dashboard section. Check set membership (`roles.includes(role)`), never `role >= n`.
- The open section is `activeSection` in the `utbt:adminState:v1` page state. Sections
  switch each other through the `onNavigate(sectionId)` prop, in place, with no new
  history entry. How the Admin nav item and the page itself are gated:
  [navigation.md](../navigation.md).

## Owner pages

An owner page is a page under `/admin` that only the feature owner opens, gated by a flag the
server sends rather than by the staff role. The Recap analytics page is the one owner page
([recap.md](recap.md#the-owner-page)).

- **Registered beside the sections, never among them.** `ADMIN_OWNER_PAGES` in `registry.tsx`
  holds `{id, allowed(status), Component}` (`AdminOwnerPage` in `types.ts`); the Recap page is
  `allowed: status?.owner === true`. `findOwnerPage(id)` looks one up. Owner pages are not in
  `ADMIN_SECTIONS`, so `visibleSections` never lists them, the section nav never shows them (to
  the owner either), and the "every admin section is crawled" contract rule doesn't apply.
- **Route.** `/admin/<id>` is the `admin` view with `params.adminPage` (no contract view of its own,
  so the route contract and the server's route table stay unchanged;
  [navigation.md](../navigation.md#routes-and-url-sync-web-build)). Link to it with
  `navigate('admin', { adminPage: 'recap' })` or a `NavLink`. An unknown `adminPage` opens the hub.
- **Gate.** `AdminPage.tsx` renders a known owner page alone, without the section nav. While the
  status read is in flight it shows "Loading..."; then `AdminGuard` shows the page or the usual
  Restricted card. The owner flag alone decides: an owner who isn't staff gets in, and staff
  without it get Restricted. As with sections, the server authorises every call; the flag only
  decides what to show.
- **The Recap page's tables** (most viewed, recent views) are tiered `DataTable`s with
  `AdminCardFace` phone cards: face viewer, recap of and Open for recent views; player, views and
  Open for most viewed. A tap on a card opens that recap.
- **No mobile manifest entry yet.** The `admin` fixture set serves no owner status, so
  `/admin/recap` is exercised by `recap-admin.spec.ts` on `mobile-chromium` instead of the crawl.

## API slice

- Every admin fetcher is in `app/utils/api.ts` next to its domain (overview, users,
  titles, caps, streamers, maps, map uploads, map authors, patches, game hosts,
  anti-cheat, audit) and takes the staff bearer `userProfile.accessToken`.
- Maps are created only from an uploaded archive ([map-uploads.md](map-uploads.md));
  `updateMap` only edits an existing map.
- The admin form pieces (`AuthorPicker`, `TagEditor`, `ConfirmDialog`, the controls in
  `admin/components/`) are described in [shared-components.md](../shared-components.md).

## Overview activity chart

`fetchAdminActivity(token, { start, end })` (`GET /admin/overview/activity`) takes two
inclusive UTC days (`YYYY-MM-DD`); that is the only shape the Overview section sends.
`RANGE_PRESETS` (`app/utils/chartBuckets.ts`) are shortcuts that fill those two dates.

- **The server picks the bucket** (`hour` / `day` / `week` / `month`) from the span.
  `bucketForSpanDays` mirrors the same ladder only to label the chart before the
  response lands.
- **Edges snap outward** to whole buckets, so the first bucket is never a short one. The
  response carries the effective `start`/`end`, the `requestedStart`/`requestedEnd`, and
  `partialFrom`.
- **`points` covers every bucket** in the effective range, empty ones included, so a zero
  and a missing bucket are never conflated.
- **The last bucket is usually still filling** and carries `partial: true`.
  `splitPartialSeries` moves partial buckets onto a second, dashed series so an
  in-progress period does not read as a crash.
- **`dayResolutionSeries`** names series whose real resolution is coarser than `bucket`
  (`new_users` at hourly granularity); **`unavailableSeries`** names series the range
  cannot answer at all (session history is not kept far enough back for an old hourly
  range). Each chart labels itself from these lists instead of drawing a flat zero.
- **Validate before fetching** with `validateRange`: the server answers 400 for a
  reversed range, a start in the future, an empty `start=`/`end=`, or a span over
  `MAX_RANGE_YEARS`, and that message surfaces through `ApiError`.
- **Format every bucket label with `timeZone: 'UTC'`** (as `formatWeekRange` and the
  Overview formatters do). Bucket timestamps are UTC instants; the viewer's zone shifts
  labels by a day (east of UTC a Monday-start week renders as an 8-day span) and
  contradicts the `UTC` marker on the date inputs.
- The date inputs commit after `DATE_COMMIT_DELAY_MS` or on blur/Enter, because a native
  date input fires `change` on every year-spinner step and each commit is a fresh set of
  aggregate queries. Preset buttons apply at once.
- A single-bucket range (`Today` just after UTC midnight) draws nothing as a line;
  `needsPointMarkers` turns on dots for it.

## Tables on phones

Admin tables are tiered DataTables ([shared-components.md](../shared-components.md#column-tiers-and-phone-cards)):
on a phone they render cards, never a table that scrolls sideways. The card face holds the
table's required columns plus its main action; every other column is in the expand panel.

- **Tiers live with the columns.** An `AdminColumn` must declare `tier` next to its `label` and
  `required` flag. `tbl.responsiveColumns(id => ({ width, priority, sortKey, cell }))` builds
  every `ResponsiveColumn` in the user's order, flags hidden ones `hiddenByUser`, and takes `required`, `tier` and
  `label` from the admin columns (`adminResponsiveColumns`, unit-tested in
  `useAdminTable.test.ts`). Each `cell(row)` is the cell content: the table rows render it
  inside their `DataTableCell`, and the panel renders it beside its label.
- **The face** is `AdminCardFace`: the essential cells in column order, the last one (the
  action) pushed right, plus an optional `lead` (Caps' selection checkbox).
  `adminCardsPlaceholder(loading, empty, message)` is the skeleton or empty card.
- **Card mode.** Pass `tbl.onCompactChange` as the shell's `onCompactChange`; `TableControls`
  then hides the Columns menu while cards show. Sortable tables pass the header's state and
  toggle as `cards.sort`, so the card sort and the header share one sort.
- **Body taps** open the detail page where a row has one: the player (User Management, Usage &
  Health's recent users), the cap (Caps Management, and the Anti-Cheat shared-identifier detail,
  which closes on the way), the article (News), the draft (Map Uploads drafts), the publish
  (Recent publishes), the map (Maps Management). Anti-Cheat cards open what today's row click
  opens: the identifier's detail (Shared HWID / IP) or the cap stats (High Cap Delta, Low FPS
  WRs). The other tables have no body action.
- **Row selection on cards.** Tables with a selection column lead each card face with the row
  checkbox in a 44 px `<label>` hit area, and show a select-all checkbox above the cards while
  they show (Caps Management, High Cap Delta, Low FPS WRs, Difficulty Sync, Map Authors'
  review list). The bulk bar and the selected tint work as on the table. High Cap Delta and
  Low FPS WRs have the selection column in the Flagged view only, on cards as on the table.
- **Tables outside `useAdminTable`** (Difficulty Sync, Map Authors) declare
  `ResponsiveColumn`s with `label`, `tier` and `cell` directly. The ones that had no responsive
  config pass `density: false`, so their desktop rows keep today's padding.

| Table | Card face | Notes |
|---|---|---|
| User Management | player, Manage | sortable |
| Title Management | title, actions | sortable |
| Patch Releases | channel, tag, status, actions | sortable |
| News | title, actions | |
| Caps Management | selection, player, actions | sortable; "Select all on this page" sits above the cards, and the bulk bar works as on the table |
| Usage & Health, recent signed-in users | player | |
| Map Uploads: drafts, recent publishes, drift | [map-uploads.md](map-uploads.md) | |
| Audit Logs | summary | the panel adds the entry's details below time, actor and action |
| Maps Management | map, Edit | sortable |
| Difficulty Sync preview | selection, map, difficulty change | |
| Map Authors: unlinked names, linked players | name, map count, Review / Unlink | |
| Map Authors: review maps, re-credit preview | (selection,) map, status | no panel; they stay tables wherever both columns fit, as on a 390 px phone |
| Anti-Cheat: Shared HWID / IP | type, identifier | |
| Anti-Cheat: shared-identifier detail | player | |
| Anti-Cheat: High Cap Delta | selection, player, actions | sortable (Delta, Added; descending only, as the header) |
| Anti-Cheat: Low FPS WRs | selection, player, actions | |
| Anti-Cheat: cap stats percentiles | percentile, FPS, ping | every column on the face, labelled; no panel |
| Server Operations | server, health, ruleset, actions | inactive servers dimmed; the panel adds the [server details](#server-operations-moderators-and-admins) |
| Game Hosts | host, actions | disabled hosts dimmed |

**Audit Logs details.** On the table a row click opens the details in a `DataTableExpandRow`
(the full-width row under it); on cards they open in the card's panel through
`cards.panel`, which skips the actor and action fields because the panel's grid above it
always lists them. Both render `ExpandedDetail`, with Roll back.

Hidden columns: `tbl.responsiveColumns` returns every column, and marks the ones a user hid
through the Columns menu `hiddenByUser`. The table skips them; the card panel and the card sort
still list them, since the Columns menu is hidden on cards.

## Bans

User Management's user dialog (`sections/UserDetailModal.tsx`) bans a player. Every ban has a
`category`, `cheating` ("Cheating") or `other` ("Other").

- **Issuing.** Neither is preselected, and the Ban button stays disabled until one is picked, next
  to a reason and a length. Picking Cheating warns "The player loses every Rush title and trophy
  they have won, and lifting the ban does not give them back.", in the form and again in the
  confirmation.
- **Changing.** Every active ban is listed with its own category radios (a ban that arrives
  without one reads Other). A change asks first, with the same warning for Cheating, and sends
  `updateBanCategory` (`PATCH /admin/bans/<ban id>`).
- **Removing** lifts all of the player's active bans at once ("Remove all N active bans").
- The dialog shows "Loading…" after it opens or switches player, never the previous player's data.

## Map authors

The map-author fetchers back `MapAuthorsModal`, opened from Maps Management.

- A map credited to a plain name (`author_str`) scores for nobody. Linking the name to a
  player (`author_ref`) is what makes that player's mapper achievements count.
- `Map.author_ref` is a **string**: a Discord id too large for a JS number.
- Author names contain `&`, `/` and `.`. The fetchers send them as query parameters through
  `URLSearchParams` or in the JSON body; never interpolate one into a path.
- `linkMapAuthor` sends `expectedMaps` set to exactly the maps the preview rendered. The
  server answers 409 if that set changed since, so a stale preview never re-credits maps
  the admin did not see. `maps` is the subset the admin ticked in the Review step; only
  those are re-credited, and unticked maps keep their `author_str`.

## Map fly-through videos

- `uploadMapVideo(token, mapName, file, filename)` is `POST /admin/maps/<name>/video`
  (multipart field `file`); `deleteMapVideo` is `DELETE` on the same path. Both answer the
  updated `AdminMapRow` with `has_video` and `video_updated_at`.
- The upload is a plain `fetch` with no timeout, because the files are large; do not move
  it onto `apiGet` and its 20 s default.
- `checkMapVideoFile` (`admin/sections/mapVideoFile.ts`) refuses anything that is not
  `.webm` / `video/webm`, is empty, or is over 150 MiB, before any request is sent.
- `MapVideoControl` sits in the Edit map form under Screenshot; its preview uses
  `mapVideoUrl(name, video_updated_at)` ([api.md](../api.md) has the asset URLs). Remove is
  behind a `ConfirmDialog`.
- A video does not affect the mapvote, so a change reloads the row through `onReload`, not
  `onSaved`, and raises no "regenerate mapvote" banner.

## Featured Tags

The tags the in-game mapvote lists first, in this order, for events and seasons. Section id
`featured-tags` in Game Content, after Map Uploads; Moderators and Admins only.

| Route | Function | Contract |
|---|---|---|
| `GET /admin/mapvote/featured` | `fetchMapvoteFeatured` | `{ tags, available }`. `tags` is the featured list in display order. `available` is every tag an active map carries, sorted case-insensitively; only these can be saved |
| `PUT /admin/mapvote/featured`, body `{ tags }` | `saveMapvoteFeatured(token, tags)` | Replaces the whole list (empty clears it) and answers `{ tags }`, the saved list, trimmed. 400 with a message for a body that is not a list, an empty name, a name over 200 characters, more than `FEATURED_TAGS_MAX` (128) tags, a repeated tag, or a tag no active map carries ("No active map carries these tags: X.") |

- A save reaches players' mapvote within about a minute, and at once when someone opens
  the mapvote. It needs no regenerate, so it raises no "regenerate mapvote" banner.
- `FeaturedTagsSection` (`admin/sections/`) edits a draft of the loaded list: rows reorder
  by a drag on the handle (pointer events on the window, `touch-none` on the handle, as
  Seeding does) or ArrowUp/ArrowDown on the focused handle, and each row has a remove
  button. Save is enabled only while the draft differs from the loaded list, order
  included; Discard goes back to it. A save replaces both with the answer.
- Adding is a type-ahead over `available` minus the featured tags, matched
  case-insensitively, prefix matches first, keeping each tag's exact name. There is no
  "add new tag" row: Enter or Add takes the tag the query names, or the only match.
- A featured tag missing from `available` (its maps were deactivated) gets an amber
  "No active map" chip, since saving the list with it is refused.
- Pure helpers and their tests: `sections/featuredTags.ts`.

## Map of the Day

What runs today, what comes next, and which maps are never picked. Section id `daily-map` in Game
Content, after Featured Tags; Moderators and Admins only. The feature itself:
[map-of-the-day.md](map-of-the-day.md).

| Route | Function | Does |
|---|---|---|
| `GET /admin/daily-map` | `fetchDailyMapStaffOverview` | the whole state: `today`, `next`, `planned`, `plannable`, `exclusions`, `settings` |
| `PUT /admin/daily-map/plan`, body `{ day, map }` | `planDailyMap` | forces a map on a day |
| `DELETE /admin/daily-map/plan`, body `{ day }` | `unplanDailyMap` | takes a forced map back |
| `POST /admin/daily-map/skip`, body `{ day }` | `skipDailyMap` | draws another map for the next day |
| `POST /admin/daily-map/cancel`, body `{ day, reason }` | `cancelDailyMap` | cancels the running day; it can't be undone |
| `POST` / `DELETE /admin/daily-map/exclusions`, body `{ map, reason }` / `{ map }` | `excludeFromDailyMap` / `liftDailyMapExclusion` | never pick a map, or lift that |
| `PATCH /admin/daily-map/settings` | `updateDailyMapSettings` | the two goals and the first month with a bonus; only what changed is sent |

- **The next map is a secret.** It shows only here, under an "Only staff can see this" chip. Never
  pass it to another page or keep it in storage.
- **Every write answers with the whole state,** and the section shows that. Every action except the
  settings asks first in a `ConfirmDialog` (`staffActionText`); a cancel and an exclusion need a
  reason.
- **After a 409, a server error or no answer** the section reads the state again and says so, so
  nobody acts on an old day. Any other refusal keeps the dialog and the typed reason.
- Both map searches offer active solo maps. An excluded map can still be forced, and the dialog says
  that it is on the list.
- No bonus month is set at first, and then days give no points. The running month or a later one can
  be chosen. Every day of that month counts, also the ones that are over. A stored month that has
  started can't be changed (`bonusText` says all of this).
- `ConfirmDialog` takes an `error`, which it shows inside the dialog: a message on the page behind an
  open dialog can't be seen.
- `ConfirmDialog` takes a `cancelLabel`: "Cancel" next to "Cancel this day" would be unclear, so it
  reads "Keep it running".
- Days are named by their Berlin date; start times show in the viewer's own time zone.
- Pure helpers and their tests: `sections/dailyMapPlan.ts`.

## Server operations (Moderators and Admins)

- `fetchAdminServerOperations` returns every registered game server with the host it is
  linked to and a `probe` block (`answering`, `map_name`, `num_players`, `max_players`,
  `updated_at`, `seconds_stale`).
- `answering` is computed by the server. Do not re-derive it from `seconds_stale`.
- A server with no host link is shown as unlinked, never hidden.
- Moderators and Admins both read this section; only Admins also see Game Hosts next to it
  in the Infrastructure group.

- `fetchAdminHostMetrics(token, hostId, window)` returns `{ window, bucket, points[] }`.
  `bucket` is `sample` for 24h and `hour` for longer windows. Hourly points are averages,
  so short spikes are smoothed away; the UI says so instead of implying the spike never
  happened. The chart sits in `HostMetricsModal`, opened from the host's action menu.
- `fetchAdminHealthEvents` is the append-only feed of state changes (`host.unreachable`,
  `host.recovered`, `server.process_down`, `server.process_up`).
- A server carries two independent liveness readings: `probe` (does it answer players) and
  `runtime` (is the process alive on its host). Render both and never reconcile them.
  `runtime.process_up` true with `probe.answering` false is a hung server, and that
  disagreement is the point.
- `runtime.known` false means the server was never polled and `runtime.stale` true means
  the poller has not been round recently. Neither means down; do not draw them as down.
- Game Hosts row actions go through `ActionMenu`
  (`admin/components/`). An action a row cannot take is shown disabled, with the reason
  as its title. Its trigger is 32 px with a mouse and a 44 px tap target on touch
  (`touch:size-11`), on Server Operations and Game Hosts alike; the icon keeps its size.
  `e2e/admin-server-operations.spec.ts` checks both sizes and `e2e/mobile/admin-cards.spec.ts`
  the cards of both sections.

- Each server row carries a `control` block: `managed`, `unit_state` (`active`, `activating`,
  `failed`, `held`, `inactive`, or null), `held`, `restarts`, `started_at`, `actions` (what the
  server offers right now) and `unavailable` (`not_managed`, `agent_unreachable`, or null).
  A row without the block is treated as not managed.
- Server actions sit in the row's `ActionMenu` (table rows and phone cards). Restart is there
  for every staff role; Start and Stop only for Admins, and are not rendered for Moderators.
  `restartServer`, `startServer` and `stopServer` (`POST /admin/servers/<id>/<action>`, empty
  body) answer a `ServerActionOutcome`: the result, or a typed failure (`rate_limited` with
  `retry_after`, `action_not_offered` with the current `unit_state` and `actions`,
  `not_managed`, `agent_error`). Anything else throws an `ApiError`. They live in
  `sections/serverActions.ts`, not `api.ts`, so they load with the admin chunk instead of the
  web entry, which has no room for them.
- The launcher never works the state machine out itself. An item is enabled exactly when its
  action is in `control.actions`; otherwise it is disabled with the reason as its title and
  hint: "Host not managed", "Host agent unreachable", or "Not available while <state>"
  (running, starting, held, crash loop, stopped). `serverActionsFor` in
  `sections/serverControl.ts` holds these rules and is unit-tested.
- Every action asks first. The confirm names the server and shows the probe's player count
  ("3 of 16 players", or "player count unknown" when the probe is stale or missing); Stop's
  confirm says the server stays stopped across restarts until someone starts it. On success the
  section reloads; failures show "Try again in N s", the state, or a generic host agent error.
- Health ranks three states ahead of the probe and process readings: Held (`unit_state` is
  `held`), Crash loop (`failed`), then Hung (watchdog): an unresolved
  `server.watchdog_gave_up` alert for that server, taken from the alerts `AlertsPanel`
  loads. "Problems only" includes all three; the Hung filter and card include Hung
  (watchdog), and the Down card includes Crash loop.

- Each row also carries four blocks, all optional on `AdminOperationsServer` (a row without one
  shows "—"):
  - `ruleset`: `desired`, `in_force` (what the game reports, or null), `pending` and
    `team_run_active`;
  - `config`: `state` (`applied`, `pending`, `drift`, `not_managed`), `version`,
    `cached_version`, `applied_version` and `drift` (the key ids that differ from the saved
    settings);
  - `build`: `utbt_build` and `server_packages`;
  - `players`: the names on the server, or null when it is not managed or never reported.
- The columns that show them:
  - **Ruleset** (`essential`, on the phone card face): "Certified" or "Casual" from `desired`.
    A "pending" marker, titled "Applies at the next map (in force: casual)", shows while
    `pending`, and a certified server running a team run shows a "team run" marker.
  - **Config** (`detail`): "Applied v4", "Pending v4" (titled "Applies when the server is empty
    or restarts"), "Drift (N)" (titled with the drifted settings' labels from `SETTING_SPECS`,
    never the key ids) or "Not managed".
  - **Build** (`detail`, lowest priority after Map): `utbt_build`, "Legacy" when a managed
    server reports none, "—" when the host is not managed.
  - **Group** (`detail`): the server's synced group, read-only, as "#12 · 3 servers" (the
    group id, the same on every member, and its live server count), or "--". The section reads
    it from the public server list ([api.md](../api.md), `sync_group`) next to the operations
    read, matched on the server id (`syncGroupsByServerId` and `syncGroupLabel` in
    `server-utils.ts`). If that list fails, the rows keep their last groups. The expanded
    details repeat it as "Synced group". Ending a group or removing a server stays in game.
- **Details.** A chevron at the start of each table row ("Details for <server>") opens a
  `DataTableExpandRow`; on a phone card the same `ServerDetail` renders through `cards.panel`,
  without the map, which the panel's grid already lists. It shows who is playing (each
  in-game name through `PlayerInfo` with no `userId`, so plain text; "Nobody playing" or
  "Unknown"), the map, the uptime from `runtime.uptime_seconds` ("3 d 4 h", "5 h 7 min"),
  the loaded packages, the pending ruleset or settings with their explanation (pending
  settings also name the running version, "Running v4"), and the drifted settings by label
  with "Changed on the server; will be overwritten at the next start."
- `rulesetCell`, `configStateText`, `configStateHint`, `runningConfigText`, `driftLabels`,
  `buildText`, `packagesText`, `uptimeText` and `playersText` in `sections/serverControl.ts`
  hold these strings and are unit-tested against the operations contract fixture.

- Alerts: `fetchAdminAlerts`, `acknowledgeAdminAlert`, `unacknowledgeAdminAlert`,
  `resolveAdminAlert`, shown in `AlertsPanel` at the top of Server Operations. Hosts raise
  them (map switch failed, anti-cheat did not start, map vote data not serving, hung server
  restarted, hung and the watchdog gave up, crash loop) and so does
  the server's own polling (host unreachable, server process down). The fetchers live in
  `sections/alertsApi.ts`, not `api.ts`, so they load with the admin chunk instead of the web
  entry.
- Alerts are deduplicated by the server: one open alert per target, with `occurrences`
  counting repeats. Never render each occurrence as its own row.
- `status` is `open`, `acknowledged` or `resolved`. Resolving claims it was dealt with; it
  fixes nothing, and a recurrence opens a fresh alert, so resolving early costs nothing.
  Acknowledge and resolve are audited, and resolve takes a reason.

### Server settings

- **Settings** in a row's `ActionMenu` (table rows and phone cards, Moderators and Admins) opens
  `ServerSettingsDialog` (`sections/serverSettings/`). `fetchServerConfig` reads
  `GET /admin/servers/<id>/config`; `saveServerConfig` saves. Both live in `serverConfigApi.ts`, not
  `api.ts`, for the same bundle reason as `serverActions.ts`.
- **One route per role.** Admins save through `PATCH /admin/servers/<id>/config`, Moderators through
  `PATCH /admin/servers/<id>/config/basic` (server name, game password and ruleset only);
  `saveRoute(role)` picks it. The server authorises every key; the client only decides what is
  enabled and which route to call.
- **Keys.** The read lists every key, in the server's order, with its `group`, `editable_by`
  (`staff` or `admin`) and `state`. The dialog groups them Listing, Access, Match, Start map,
  Gameplay, MapVote and Sync, with the ruleset (Casual / Certified) on top. `SETTING_SPECS` (`serverSettings.ts`) holds
  each key's plain-word label, control (text, password, map name, number, switch, colour), limits and
  optional help line (numbers and switches).
- **Sync.** Two Admin-only switches, "Social sync" (`sync_social`: players can team up with players on
  other servers, with shared chat, scores and map votes) and "Player presence" (`sync_presence`: players
  see players from linked servers running the same map). Both are off until an Admin turns them on; a
  server that holds neither value yet shows them off and sends nothing for them. No ruleset locks them.
  Labels and help describe only what players see.
- **States**, worked out by `settingMode`:
  - `editable` and the role may change it: enabled;
  - `editable` but Admin only, for a Moderator: read-only, with one notice at the top naming what
    they can change;
  - `locked`: disabled, "Set by certified" or "Set by casual" (`lockText`). The certified ruleset
    sets max players, boosted caps, player collisions and an endless format: no time limit, no
    score limit and no Time Attack rounds. The casual ruleset sets the casual format: a 30-minute
    time limit (in tournament mode; its hint says so), no score limit and no Time Attack rounds.
    A casual lock shows its fixed value (30, 0, off) in place of the stored one; a certified lock
    shows the stored value. The locks follow the ruleset being edited: switching a certified
    server to Casual in the dialog unlocks max players, boosted caps and player collisions before
    saving and keeps the format locked, and back. A refused save that names a locked key marks it
    "Set by the ruleset";
  - `after_cutover`: greyed in its group under "Available after cutover";
  - `not_managed`: disabled, under the notice "This server is not managed yet; only the ruleset and
    region can change".
- **Values.** The game password is masked with a Show toggle; staff may see it. The client checks
  mirror the server's, so most errors show inline: the length limits, printable ASCII (32 to 126),
  no `=` or `"` in the server name, admin, message lines and game password, no `[ ] = "` in the
  region and board label, and for map names also no spaces, `'`, `\`, `$` or backticks; whole numbers
  in range; colour components 0 to 255. Only changed keys are checked and sent, so a value already on
  the server never blocks another save. A 400 or 409 answer with `keys` marks those fields
  (`serverConfigFieldErrors`) and shows the server's message.
- **Save** stays disabled until something changed, and opens a `ConfirmDialog` with the server name
  and the player count (`playerCountText`):
  - **Apply when the server is empty** (the default) or **Apply now (restarts the server)**, for the
    roles that may restart (`canApplyNow`). A change of only the ruleset or region restarts nothing,
    so the choice is not shown.
  - A ruleset change requires a written reason and says whether a certified team run is in progress:
    "A team run is in progress", "No team run in progress" or "Team run state unknown" (`teamRunText`,
    from the row's `ruleset.team_run_active`). Other changes need no reason.
- **Outcome** (`saveOutcome`, from the answer's `apply` and the change): "Saved. Applies when the
  server is empty", "Saved. Restarting", "Saved. Applies at the next map" (only the ruleset, or the
  ruleset and region, changed), "Saved" (only the region changed) or "Saved, but the restart failed:
  …" (the save stands). The section then reloads its rows.
- Tests: `serverSettings.test.ts`, `serverConfigApi.test.ts` (on the `serverConfig/` fixtures),
  `e2e/admin-server-operations.spec.ts` and the `admin/server-operations/settings` modal in the
  mobile manifest.

## Game hosts (Admin only)

- A host holds exactly one token. `issueAdminHostToken` (`PUT /admin/hosts/<id>/token`)
  replaces an existing one and the server revokes the old token in the same transaction;
  the response says `replaced`.
- The plaintext `token` comes back once and can never be read again: show it, let the
  admin copy it, and keep it out of every store, log and state that outlives the modal.
- Replace and remove are destructive: each sits behind a `ConfirmDialog` that states the
  consequence (players on that host lose their personal bests in the mapvote until the
  host runs with a new token; the map list keeps working).
- Server chips in the section are buttons that open the server's registry entry for
  editing through `updateAdminServer`. The chips show the server name.
- The editor changes only the address, port, state, status and game host. Name, region and
  ruleset belong to Server Settings under Server Operations, and the editor says so. The
  `AdminServerUpdate` body has no `name`, `region` or `certified_records`, and the server
  refuses them on this route. The hosts list still sends `certified_records` and `ruleset`
  on each server.

## Audit log

- The Action filter lists the three server actions. Their descriptions (`auditDescriptions.ts`,
  pinned by `auditDescriptions.test.ts` against the contract fixture) are:
  - `server.ruleset`: "Changed ruleset of <server> from casual to certified", with the reason
    on the row;
  - `server.config`: "Changed <n> settings on <server>", counting the changed keys only;
  - `server.config.seed`: "Seeded settings for <server>", plus ", renamed from <old name>" when
    `details.renamed` is set.
- It also lists the Map of the Day actions (`DAILY_MAP_AUDIT_ACTIONS`): `daily_map.plan`, `.unplan`,
  `.skip`, `.cancel`, `.exclude`, `.lift` and `.settings`. `dailyMapAuditDescription` puts them in
  words, such as "Skipped <map> for <day>, now <other map>", and falls back to the server's summary
  when a detail is missing.
- `<server>` is the row's `target_alias`, else the name in its details, else `server` and the
  first 8 characters of its id. The row's tooltip keeps the server-written summary.
- The game password never shows as a value. The diff shows `game_password` as "Changed" on a
  settings change and "Hidden" on a seed, whatever the row holds.
- A row with no `actor_id`, whose `actor_alias` is null or `System`, was written by the system
  (`isSystemActor`). The row, the card and the expanded detail show "System", with no role badge.
- Roll back shows when the server says `can_rollback`; the server re-checks roles. A
  `server.ruleset` rollback asks for a required reason and sends it as `{reason}`. When the
  answer lists `skipped: ["game_password"]`, the section says "Rolled back. The game password
  was not changed". A `not_reversible` answer (only the password changed) closes the dialog
  and shows the server's message.

## Streamer roster (Admin → Streamers)

The roster is the one global list of people who may stream, for every event. Being on it
is what gives a user the Stream tab ([stream-kit.md](stream-kit.md)) and lets a manager
assign them to matches. Section id `streamers`, Moderators and Admins only. Every answer is
`{ items: [...] }`; the fetchers return the array.

| Route | Function | Contract |
|---|---|---|
| `GET /admin/streamers` | `fetchStreamerRoster` | `RosterStreamer[]`. `twitch_url` is null when the profile has none. `upcoming_assignments` are unfinished matches across all events, scheduled first, unscheduled last |
| `PUT /admin/streamers/<userId>`, body `{ note }` | `putRosterStreamer(token, userId, note)` | Adds the user, or sets their note if already on. The note is trimmed, empty becomes null, and over 200 characters is refused. Answers the roster |
| `DELETE /admin/streamers/<userId>` | `removeRosterStreamer` | Answers the roster. Assignments stay: a removed streamer keeps their matches until a manager reassigns them, loses the Stream tab, and a manager can still operate as them to rescue the broadcast |
| `GET /admin/streamers/suggestions` | `fetchRosterSuggestions` | People who ticked "streaming" on an event sign-up and are not on the roster |

`StreamersSection` (`admin/sections/`):

- Adds through `PlayerSearchInput` with `excludeIds` set to the roster, or with one click
  from the Suggestions list.
- Lists members with `PlayerInfo`, the Twitch link or an amber "No Twitch channel" chip,
  who added them and when, the upcoming-match count, and a note input capped at
  `ROSTER_NOTE_MAX_LENGTH` (200).
- Remove opens a `ConfirmDialog` listing each upcoming assignment through
  `assignmentLine` ("Event · Label · local time", or "Unscheduled").
- Every row, suggestion and the search share one busy state so two writes never race.
  Each write replaces the roster with the one it answers, then re-reads the suggestions.
- Pure helpers and their tests: `sections/streamerRoster.ts`.

## Adding an admin section

Copy Streamers (#261): one section file, one registry row, a pure helper with its test, the
registry test and a Playwright spec. For a section large enough to need its own folder,
per-entry state and its own doc, copy Map Uploads (#283). Game Hosts (#242) is the
Admin-only example.

1. **Id.** Add the kebab-case id to `AdminSectionId` in `admin/types.ts`.
2. **Component.** `admin/sections/<Name>Section.tsx` exports `<Name>Section` taking
   `AdminSectionProps` (`userProfile`, `onNavigate`, `onMapSelect`), built on `SectionShell`
   and the admin kit ([shared-components.md](../shared-components.md)). A table declares its
   tiers and renders phone cards ([Tables on phones](#tables-on-phones)). Several files go in
   `sections/<name>/`, as `mapUploads/` does.
3. **Registry row** in `ADMIN_SECTIONS` (`admin/registry.tsx`):
   `{ id, label, icon, group, roles, Component }`. `icon` is a `lucide-react` icon. `group` is
   an `ADMIN_GROUPS` id; within a group, array order is nav order, and a group with no section
   the role can see is hidden. A new group is an `AdminGroupId` member plus an `ADMIN_GROUPS`
   entry. `roles` is an allow-list, `ADMIN_DASHBOARD_ROLES` or `ADMIN_ONLY_ROLES`
   ([Access](#access)).
4. **Persistence.** None to add. The open section is `activeSection` in `utbt:adminState:v1`
   (`ADMIN_PREF_KEYS` in `Main.tsx`), and `AdminPage` falls back to the role's first visible
   section when the stored id is gone or hidden. Open the section from another one with
   `onNavigate('<id>')`, which adds no history entry (Maps Management's Add Map does this).
5. **Data.** The section owns its reads: fetchers in `app/utils/api.ts` beside their
   domain, called from the section with `userProfile.accessToken`. `AdminPage` renders only
   the open section, so leaving unmounts it and its `useState` data refetches on return.
   State Back/Forward should restore is `useNavState('admin.<section>.<field>')`; columns and
   saved filters go through `useAdminTable` / `useAdminFilterPresets` with
   `utbt:admin:<section>:…` keys ([state-patterns.md](../state-patterns.md)). Server rules
   the code can't show get a heading in this doc, or their own doc when large.
6. **Tests.** In `admin/registry.test.ts`, a `describe` for the section pinning its group (and
   position when it matters) and its visibility: shown to each role in `roles`, hidden from
   the rest (`ROLE.CUP_ADMIN` and `ROLE.USER` always). A `.test.ts` beside each pure helper. A Playwright spec
   copied from `e2e/admin-streamers.spec.ts`: an init script stores
   `{ activeSection: '<id>' }` under `utbt:adminState:v1` and a staff session under
   `utbt:webAuth:v1`, `page.route` answers `/users/me` with the role and the section's
   reads; it covers the role gate and fits 390 px and 1920 px (`horizontalOverflow` ≤ 1).
   A sub-view for the section in the `admin` mobile manifest entry (`e2e/mobile/manifest/admin.ts`),
   with the section's reads in the synthetic `admin` set (`e2e/mobile/fixtures/synthetic/admin.ts`):
   `routes.contract.test.ts` fails until it exists ([testing.md](../testing.md#role-gated-entries)).
7. **Verify.** `npm run typecheck:web`, `npm test` and the new spec pass; `npm run build:web`
   then `npm run check:bundle` passes (every section sits in the one lazy admin chunk).
