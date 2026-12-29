# API contract

The client-side contract the launcher consumes: hosts, the response envelope, the request
and normalisation helpers, errors, tokens, and the core read endpoints (caps, world
records, team runs, medal hunt), asset URLs, map download, favorites and Patreon tiers.
Read it before adding or changing a fetcher; the
[`consume-api-data` skill](../.claude/skills/consume-api-data/SKILL.md) walks the full
loop. Feature-specific endpoints live in the feature docs (table below).

## Hosts

| Constant (`app/utils/api.ts`) | Default | Override | Serves |
|---|---|---|---|
| `API_BASE_URL` | `https://api.utbt.net`, `http://localhost` in dev | `VITE_API_BASE_URL` | everything below unless noted |
| `GATEWAY_BASE_URL` | `https://gateway.utbt.net` | `VITE_GATEWAY_BASE_URL` | player avatars, `/patreon`, `/server-info`, `/replays/<capId>` |

Gateway replies are plain JSON, not the `{ success, data }` envelope.

`/server-info` is a bare list of server rows (`Server` in `app/utils/server-utils.ts`). Next to
the address, map, scores and players, each row carries the server's listing fields
(`ServerListingFields` in `api.ts`):

- `ruleset`: `casual` or `certified`;
- `region`: the server's region, or `null`;
- `tournament`: whether tournament mode is on, `null` when the server has not reported lately;
- `password_protected`: whether joining needs a password, `null` when the server has not
  reported lately. The password itself is never public;
- `sync_ready`: whether the server can take a Play together hold right now. Only `true` counts:
  a missing field or any other value reads as `false`, and Play together never offers a server
  that isn't ready ([friends.md](features/friends.md#the-play-with--dialog)).

`certified_records` stays on the row for older readers; the server browser reads `ruleset`.
The normaliser coerces the five fields ([web-target.md](web-target.md)).

Each row also carries `sync_group` (on `Server`, not a listing field): `null`, or
`{ id, map_name, member_count }` when the server is linked with others in a synced group.
Every listed member of one group carries the same `id`; `map_name` is the group's map, and
`member_count` counts the group's live servers, including ones the list doesn't show. The field
is optional on `Server`, so a row without it reads as no group, and `serverSyncGroup` in
`server-utils.ts` also reads a malformed value or a group of one as no group.

Remote hosts are pinned in the desktop renderer CSP in `lib/main/app.ts` (`connect-src`,
`img-src`, `media-src`). A new remote host does not load on desktop until it is added
there.

## Where fetchers live

Every HTTP fetcher lives in `app/utils/api.ts`, roughly grouped by domain with each
domain's types beside its fetchers; grep the endpoint path or the type name. The
exceptions: the map-upload and rush fetchers sit in `app/utils/mapUploadsApi.ts` and
`app/utils/rushApi.ts`, which load lazily and which `api.ts` re-exports (the rush ones are there
to stay out of the first download), the Map of the Day fetchers sit in `app/utils/dailyMapApi.ts`,
which only lazy code imports and `api.ts` does not re-export, stream-kit reads and writes sit beside their UI on the shared
`apiRequest`, the Recap's lazy-only calls sit in their lazy chunks on `apiGet` / `apiRequest` ([Recap](#recap)),
the gateway server list and Patreon list go through `app/platform/gateway.ts` (IPC on
desktop, direct fetch on web, same shape), and the Server Operations calls
(`sections/serverActions.ts`, `sections/serverSettings/serverConfigApi.ts`) load with the
admin chunk ([admin.md](features/admin.md#server-operations-moderators-and-admins)), and the
signed-in player's sync data (`/sync/me`) sits in `app/utils/syncMe.ts` beside its store, because
its bodies are plain JSON with `{ message }` errors rather than the envelope
([friends.md](features/friends.md#the-data-syncme)).
Anything that needs the main process goes over IPC: see
[lib/conveyor/README.md](../lib/conveyor/README.md).

| Area | Contract in |
|---|---|
| Event brackets, formats, cap linking, event stats, predictions, limited-time achievements | [events.md](features/events.md) |
| Event scheduling, streamer and match-admin assignment | [event-scheduling.md](features/event-scheduling.md) |
| Pick/ban sessions, setup, public Maps tab pools, sides, hard-map veto | [pick-ban-api.md](features/pick-ban-api.md) |
| Stream kit desk and scene data | [stream-kit.md](features/stream-kit.md) |
| Admin dashboard slice, streamer roster, map video uploads, mapvote featured tags | [admin.md](features/admin.md) |
| Admin → Map Uploads | [map-uploads.md](features/map-uploads.md) |
| Recap status, stories, preferences, view tracking, owner analytics | [Recap](#recap) below, [recap.md](features/recap.md) |
| Rush Rating: rankings, periods, winners, a player's results, map points (`/v2/rush/…`) | [rush-rating.md](features/rush-rating.md#reads) |
| Map of the Day: today, past days, leaderboards, a player's results, a map's days (`/v2/daily-map/…`; `today` carries `server_now` for the countdown), the staff calls (`/admin/daily-map`) | [map-of-the-day.md](features/map-of-the-day.md#reads), [admin.md](features/admin.md#map-of-the-day) |
| Account state blob (`fetchUserState` / `mergeUserState`, used only by `app/utils/userState.ts`) | [state-patterns.md](state-patterns.md) |
| Sidebar "new" badges (`fetchNavBadges` / `markSectionSeen`) | [navigation.md](navigation.md) |
| Web sign-in (`/auth/discord/token`, `/auth/discord/refresh`) | [web-target.md](web-target.md) |
| Your Friends, blocks and Sync Privacy (`/sync/me`) | [friends.md](features/friends.md) |

`fetchAuditLog` / `fetchAuditLogCount` take `actors` (`staff` / `players` / `all`);
`staff`, the default, keeps player-written rows, such as a mapper replacing their own
screenshot, out of the staff feed.

## Requests and the envelope

Build new fetchers on the helpers, not on raw `fetch` (many older fetchers still use raw
`fetch`; do not copy them):

| Helper | Use |
|---|---|
| `apiRequest(path, { token, method, body, headers, signal, timeoutMs, keepalive })` | raw `Response`; JSON-encodes `body`, adds auth headers, 20 s default timeout (rejects with a `TimeoutError`), chains your `signal` |
| `apiGet<T>(path, opts)` | unwraps `data`; throws `ApiError` on non-2xx and `Invalid response format from server` when `data` is null or missing |
| `apiGetOr<T>(path, fallback, opts)` | same, but returns `fallback` when `data` is absent |
| `apiGetList<T>(path, opts)` | returns `[]` when `data` is not an array |
| `apiUpload<T>(path, form, opts)` | `FormData` upload with progress (see [Uploads](#uploads-with-progress)) |
| `bearerHeaders(token)` | auth headers for the raw-`fetch` cases; in dev it also adds the impersonation header, so always build headers through it |

Responses use `{ success, data }`. The server may omit `data` on empty results, send
absent numerics as `""`, and send `{}` for absent nested objects. Normalise at the fetch
layer, never in components: write a `normaliseX(raw)` beside the fetcher using `asNum`,
`asStr`, `asArray`, `asStringArray` and `asNonEmptyObj` (pattern: `normaliseCapDetail` +
`fetchCapDetail`). Dates arrive in several formats; parse them with `parseApiDate` from
`app/utils/format.ts`. A title that arrives as a raw row (plain-number `rarity`) goes
through `toActiveTitle`, which clamps `rarity` to 1–5 and returns the `ActiveTitle` that
`PlayerInfo` and the title-style helpers expect (`null` for a missing title).

`/maps` list queries go through `buildMapQuery`: active maps only unless `active` is
passed, and always a `columns` list (`DEFAULT_MAP_COLUMNS` when none). Add any field the UI
shows, such as `has_screenshot` / `screenshot_updated`, to the fetch's `columns`.

When the launcher needs data the API does not expose, get the field added to the API
rather than deriving it in the renderer.

## Auth tokens

Most fetchers take `accessToken` first (the Discord OAuth bearer). Signed-out callers
pass `''` (`accessToken ?? ''`): `bearerHeaders` sends no `Authorization` header for an
empty token, and the API's public GET endpoints accept that. Mutations and "my X"
fetchers need a real token; gate the UI on `accessToken` before calling them.

### The signed-in profile (`/users/me`)

`fetchUserProfile(accessToken)` reads `GET /users/me` into `UserProfile`. One field there
feeds the website's desktop promotion ([web-target.md](web-target.md#desktop-promotion)):

- `last_desktop_seen_at`: when this account last used the desktop app, as an ISO-8601
  string, or `null` if never. It appears only on the signed-in user's own `/users/me`.
  Typed optional (`last_desktop_seen_at?: string | null`): a response without the field
  counts as unknown, and the website then shows no promotion.

## Errors

A failed request answers `{ success: false, error: "<reason>" }`. The rate limiter sends
`reason` instead of `error`, and endpoints with machine-readable failures add `code`.
`ApiError` (built by `apiErrorFor` / `apiErrorFromBody`) carries:

| Field | Value |
|---|---|
| `status` | HTTP status |
| `message` | `error`, else `reason`, else `Request failed (<status>)` |
| `serverMessage` | `error` or `reason`; `undefined` when the body had none |
| `reason` | the body's `code`; `undefined` on the plain `{ error }` shape |

Show `e.message` to the user. Branch on `e.reason` only for a specific code; each
feature doc lists the codes its endpoints send. Never read `res.statusText`: it is empty
over HTTP/2, which prod serves.

Server validation messages are the source of truth, but mirror rules the user types
against so the error shows inline: team name, clan tag and member number live in
`app/components/pages/teams/tagFormat.ts`. Keep the mirror in step with the API, or the
client rejects values the server accepts.

### Uploads with progress

`apiUpload<T>(path, form, { token, method, signal, timeoutMs, onProgress })` sends over
`XMLHttpRequest`, the one browser API that reports upload progress on both targets.

- `onProgress({ loaded, total })` fires only when `loaded` grows; `total` is `0` when the
  size is unknown.
- A 2xx is unwrapped like `apiGet`; any other status rejects with the same `ApiError`.
- Aborting `signal` rejects with a `DOMException` named `AbortError`, so a cancel can be
  told apart from a failure. A network failure rejects with a plain `Error` whose message
  the UI can show. `timeoutMs` is off by default (files are large) and rejects with a
  `TimeoutError`.

## Clan tags

The API returns aliases already tagged; the launcher never assembles the name a player
wears. A member with `tag_hidden` comes back untagged everywhere. `TeamMember.raw_alias`
is the untagged alias: compose previews from it, never from `alias`.

`formatTaggedAlias` in `tagFormat.ts` only previews an unsaved choice and mirrors the
server rule (`style`: `plain` / `numbered` / `number_only`; `position`: `prefix` /
`suffix`):

```
no tag                -> alias
unit = tag + number   when style != 'plain' and a number is assigned, else tag
sep  = ' ' if tag_spaced else ''
style 'number_only'   -> unit when numbered, else alias
position 'suffix'     -> alias + sep + unit
position 'prefix'     -> unit + sep + alias
```

## Teams directory

`fetchTeams` (`/teams/`) rows carry a `stats` block (`caps`, `world_records`,
`playtime_seconds`, `spectator_seconds`, plus `ranks` per metric) totalled over the
team's active members. `sort` accepts `world_records` / `caps` / `playtime` on top of
`added` / `name` / `members`; pass `limit: 0` for the whole directory (the gallery is
unpaginated).

- Ranks are directory-wide: searching or filtering never renumbers them. `ranked_teams`
  is the "of N". Ties share a rank.
- A team on zero for a metric still comes back ranked; the UI drops the rank chip when
  the metric total is zero.
- Rows carry `owner_alias` + `owner_title`: render the owner from the row, never with a
  profile request per card.
- Team settings and member mutations return the fresh `TeamDetail`. `fetchTeamActivity` returns the same
  totals and ranks for one team alongside its feed.

## Events

An event is addressed by its `slug`. `fetchMyTournaments` (`/me/tournaments`) lists every
tournament the caller has a team membership in, each row
`{ tournament, team, membership_status, pick_ban_session }` (`pick_ban_session` is the
same `MyPickBanSession | null` as on the event `me` payload). It is the cross-event
"which team is mine" lookup; schedule entries do not carry it.

## Caps

### Cap detail

`GET /caps/<cap_id>/detail` → `CapDetail` (`fetchCapDetail`, `null` on any failure): the
full `cap` record, parsed `checkpoints` and `wr_checkpoints` (`{ zone, cumulative,
segment }`), `rank_on_map` / `total_on_map`, `neighbors` (`above` / `below`), `deltas`
and `medals` (WR and each medal threshold; a negative delta is faster than the
threshold), `server` `{ name, region }`, and `compare_candidates`. The compared run's zone
checkpoints come from `fetchCapCheckpoints` (a cap-detail read of the other cap).

- `cap.has_ghost` says whether the run has a replay recording.
- **`compare_candidates`** (`CapCompareCandidate`: `id`, `user`, `alias`, `cap_time_seconds`,
  `has_ghost`) is already filtered to runs that can be compared with this one: other players,
  same map, same side, and either both runs have a replay or both have zone checkpoints. It is
  empty when the cap has no side or neither data. The picker does **not** read the map
  leaderboard.

Team caps have their own read: `GET /caps/team_caps/<id>/detail` → `TeamCapDetail`
(`fetchTeamCapDetail`, used by `TeamCapDetailPage`). Each `members[]` entry carries
`cap?: CapRecord` with `id`, `team` (the member's side), `has_ghost` and `zone_checkpoints`
(the raw `;`-separated string or `null`); it is optional in the type, so a payload without it
still renders. `TeamRunMember` also carries the optional `team`, `has_ghost` and `has_zones` the
team leaderboard sends ([below](#team-maps-and-team-runs)). The compare page reads this detail for
each team run in its set: each member's side, ghost flag and zone string.

### Run comparison

`fetchCapComparison(runnerCapId, referenceCapId, signal?)` reads
`GET /ghosts/compare?runner=<cap id>&reference=<cap id>` (public) and returns
`CapComparison | null`.

- **`null` on anything but a clean 200**: a non-200, a network error, an abort, `success !==
  true`, or a body failing the shape check (`state`, `duration_ms`, `final_delta_ms`, `runner`,
  `reference`, the three arrays, every sector's speed and line numbers, and `speed` with its two
  arrays). It never throws. A refusal carries a `code` (`CAP_COMPARISON_ERROR_CODES`:
  `bad_request`, `cap_not_found`, `different_map`, `different_side`, `no_ghost`,
  `unreadable_ghost`); the client does not branch on it.
- **The fallback rule.** Every caller treats `null` as the lower data rung: the checkpoint card
  shows its zone checkpoint view, and the compare page drops that run to `Checkpoints only` or `Final time only`
  ([run-compare.md](features/run-compare.md#runs-references-and-data-rungs)). Nothing that
  works without a replay may go blank because the comparison failed.
- **Same map and same side only.** No surface asks for, or draws, a delta across sides.
- **The body** (`CapComparison`):
  - `algo_version`, `state` (`aligned` | `routes_differ`), `runner` and `reference`
    (`cap_id`, `user`, `alias`, `team`, `cap_time_ms`), `duration_ms` (the reference's time),
    `final_delta_ms` (runner minus reference, positive = behind), `coverage` (0 to 1).
  - `segments`: lists of `[t_ms, delta_ms]` on the **reference's** clock (the runner's own time
    there is `t_ms + delta_ms`), at most 300 points. The curve arrives smoothed (a dodge a few
    frames early or late is not a spike); draw it as it comes.
  - `separations`: `{start_ms, end_ms, start_delta_ms, end_delta_ms, rejoined}`, where the runner
    left the reference's line. Segments end and start at their edges; only the last may have
    `rejoined: false`, and then the last segment is a lone point at the cap. A separation may
    have zero width.
  - `sectors`: ten of `{index, end_ms, split_ms, delta_split_ms, delta_total_ms, separated,
    runner_distance_uu, reference_distance_uu, delta_speed_ms, delta_line_ms, runner_speed_uu_s,
    reference_speed_uu_s}`. `delta_speed_ms + delta_line_ms` always equals `delta_split_ms`: the
    time from moving faster or slower, and from a shorter or longer path. The distances are each
    run's horizontal path in UU; the speeds are distance over time on the same UU/s scale as the
    speed traces (400 running, 600-721 dodging), so their gap has the opposite sign of
    `delta_speed_ms`.
  - `speed`: `{runner, reference}`, segments of `[t_ms, uu_per_s]` (horizontal, smoothed) on the
    reference's clock, at most 300 points a side; the runner's has a gap at every separation.
  - `routes_differ` carries empty `segments`, `separations`, `sectors` and `speed` arrays; only
    `final_delta_ms` and `coverage` count.

### Run motion

`fetchCapComparisonMotion(runnerCapId, referenceCapId, signal?)` reads
`GET /ghosts/compare/motion?runner=<cap id>&reference=<cap id>` (public, same refusals, `null` on
any failure) → `CapComparisonMotion`: `duration_ms` and `runner` / `reference` as
`{segments, events}`. `segments` are lists of `[t_ms, uu_per_s, state]`, every recorded sample,
unsmoothed, on the reference's clock (`MOVE_AIR` = 1 is in the air); the runner's has gaps at the
separations and repeats a time where it stalled. `events` are `{t_ms, kind, direction}`: `dodge`
(direction `L`, `R`, `F`, `B` or `null`), `jump` or `kick` (kickers and bouncers). Only the Speed
view's zoom reads it.

The pairwise, motion and [team](#team-comparison) reads all send `v=COMPARISON_READ_VERSION`
(`comparisonQuery`). They are cached for a day, so bump the constant in `app/utils/api.ts`
whenever any of their bodies changes and a browser never replays an old shape.
`app/utils/fixtures/runCompare/` holds example bodies and error bodies, with
`runCompareFixtures.ts` as their typed entry point; unit tests and the e2e specs mock the API with
them. The fixture bytes are pinned by SHA-256 in `runCompareFixtures.test.ts`; change a body only
together with the API contract it copies.

### Team comparison

`fetchTeamComparison(runnerTeamCapId, referenceTeamCapId, signal?)` reads
`GET /ghosts/compare/team?runner=<team cap id>&reference=<team cap id>` (public) and returns
`TeamComparison | null`. Only the compare page reads it, once per non-reference team run against
the reference team run ([run-compare.md](features/run-compare.md#team-mode)).

- **`null` on anything but a clean 200**, like the pairwise read: a non-200, a network error, an
  abort, `success !== true`, or a body failing the shape check (every field's type, the enum
  values, and a last split on `CAP`). It never throws. A refusal carries a `code`
  (`TEAM_COMPARISON_ERROR_CODES`: `bad_request` 400 for a missing or malformed id or the same id
  twice, `team_cap_not_found` 404, `different_map` 409); the client does not branch on it.
  **Fallback:** a `null` read means that team run compares on final time only. The compare page
  also treats a body whose `runner` / `reference` team cap ids don't match the request as `null`,
  and keeps a good body for 5 minutes.
- **Same map only.** There is no side check at team level: members of one run may be on
  different sides, and pairs and candidates only ever join two members on the same side.
- **The body** (`TeamComparison`, integer milliseconds throughout):
  - `runner` and `reference` (`TeamComparisonTeam`): `team_cap_id`, `team_run_id`,
    `team_time_ms` (the official team time) and `members[]` (`TeamComparisonMember`: `cap_id`,
    `user`, `alias` (`null` without a user row), `team` (`0`, `1` or `null`), `cap_time_ms`,
    `has_ghost`, `has_zones`), ordered by `cap_time_ms`, then `cap_id`.
  - `final_delta_ms`: runner team time minus reference team time (positive = runner behind).
  - `pairs[]`: the server's suggested member pairs, `runner_cap_id` (a runner-team member),
    `reference_cap_id` (a reference-team member), `basis` (`ghost` | `zones`), `score` (0–1) and
    `state` (`TEAM_COMPARISON_PAIR_STATES`): `aligned` (the pairwise read draws a full delta),
    `routes_differ` (ghosts on different lines: compare at shared anchors only) or `zones` (no
    ghost on one side: compare by zones). Each member sits in at most one pair; pairs are ordered
    by the reference member's position in `reference.members`.
  - `unpaired[]`: every member in no pair, runner-team members first, each team in member order.
  - `candidates[]`: every same-side member pair with a score above 0 (`basis`, `score`), so a
    pairing override can show its match without another read. On `basis: "ghost"` the score is
    the pairwise read's `coverage` for that pair; on `basis: "zones"` it is the share of zone
    names both members crossed. The page shows it as `route match NN %` or `zone match NN %`.
  - `team_splits[]` (`TeamSplit`): `zone`, `reference_ms`, `runner_ms`, `delta_ms` (runner minus
    reference) and the member who crossed first for each team (`reference_member_cap_id`,
    `runner_member_cap_id`). A team reaches a zone when its first member does. Only zones both
    teams reached, ordered by `reference_ms`. The last entry is always `zone: "CAP"`
    (`TEAM_SPLIT_CAP_ZONE`) with the official team times and each team's slowest member; teams
    set on opposite sides get only that entry.
- **Fixtures**: `team_compare_aligned.json`, `team_compare_mixed.json`,
  `team_compare_opposite_sides.json` and `team_compare_errors.json` (one body per refusal, in
  check order), registered in `runCompareFixtures.ts` as `teamAligned`, `teamMixed`,
  `teamOppositeSides` and `runCompareTeamErrors()` / `runCompareTeamErrorResponse(code)`.

### A player's summary

`GET /v2/summary/user/<id>` → `UserSummary` (`fetchUserSummary`): `profile`, `medals`,
`counts`, `capItAll`, `recentCaps` and `recentWrs`, with `medals` and `counts` zero-filled
when absent. `capItAll` is `{ rank, team_caps }`: the rank the Cap It All leaderboard shows
for the player (tied players share it, `null` when unranked) and the team maps capped. It is
`null` when the response carries no such object, or when `rank` is neither `null` nor a
positive integer or `team_caps` is not a non-negative integer. Read a player's Cap It All rank
from here, never by searching the leaderboard. Home's tiles: [home.md](features/home.md).

### A player's caps

`fetchCapsForUser` (`/v2/summary/user/<id>/caps`) takes `capFilter`
(`all` / `verified` / `certified` / `casual` / `disallowed`). With `disallowed`, each row
carries `disallowed_at` + `disallow_reason`, sortable with `sort: 'disallowed_at'`.
`UserSummaryCounts.disallowed_caps` is the matching total; the profile's Disallowed tab
hides when it is zero.

### Demos and replay videos

- `uploadDemo` throws `ApiError` with the status and the server's reason. `422` means
  refused for good (for example a world-record demo sent more than 24 hours after the
  run): the demo watcher marks it rejected instead of retrying.
- `fetchReplayVideo(capId)` → gateway `GET /replays/<capId>` → `ReplayVideo`
  `{ source, mp4_url, view_url, fps }`, or `null` when there is no video yet (or the
  read fails). `source` is always `utrecorder`; a cap UTRecorder never recorded has no
  video. Play `mp4_url`; share `view_url ?? mp4_url` (`view_url` is a UTRecorder page
  that previews in Discord).
  The compare page steps frames at the lowest `fps` of its visible runs, 30 when unknown,
  and resolves videos through `resolveCompareVideo` (`app/utils/replayVideoCache.ts`, a
  5-minute cache per cap).
  Credit the source with `ReplaySourceCredit`.

## World records

`GET /v2/world_records/` → `Record[]`, one row per map (the WR), each with `active_title`
and the map's `difficulty`. Query parameters:

| Param | Meaning |
|---|---|
| `limit` / `offset` | paging; `limit` is clamped to 1–200 |
| `sort`, `sort_by` | `asc` / `desc`; `added` / `time` / `map` / `holder` / `difficulty` |
| `search` | matches map name or holder alias |
| `user` / `users` | single holder / CSV of holder ids |
| `difficulties`, `years` | CSV `IN` filters |
| `difficulty_min` / `difficulty_max` | difficulty range |
| `time_ranges` | CSV of `min-max` cap-second bands, OR'd |
| `map` / `maps` | fuzzy name / CSV of exact names (the favorites filter sends `maps`) |
| `added_since` | the timeframe filter |
| `count=true` | answers `{ count }` instead of rows |

The World Records page paginates server-side: `fetchWorldRecords` for the page,
`fetchWorldRecordsCount` for the total.

- `GET /v2/world_records/rushers/` → `{ total, total_records, max_count, items }`
  (`fetchRushers`; no separate count call). Per-player WR count, median and average
  time, computed server-side. `total_records` and `max_count` are global (unfiltered)
  and drive the share % and bar widths. Takes `limit` / `offset` / `search`.
- `GET /v2/world_records/filter_options/` → `{ holders: [{ user_id, alias, count }],
  years }`: every WR holder (most prolific first) and every year a WR was set. A holder's
  `user_id` goes back in `users`.
- `GET /v2/world_records/progression/<map>` → `WorldRecordProgressionEntry[]`: every cap
  that set a new WR on that map, oldest first.

## Team maps and team runs

A map's `required_players` (1–12) is authoritative: `1` is a solo map, more is a team
map. Never infer team size from the map name.

A team run is one squad's shared attempt. Its time is the slowest member's time, and it
is verified only once every member has uploaded their demo. For each member combination
the leaderboard shows its fastest verified run, plus a certified run only when that is
faster than the verified one (or the combination has no verified run).

- `GET /caps/leaderboard/team/map/<map>` → `TeamLeaderboardEntry[]`
  (`fetchTeamMapLeaderboard`), one row per member combination. `cap_time_seconds` is the
  team time, `user` is the `;`-joined member ids, and `members[]` holds each member's own
  cap. Options: `verified_limit`, `unverified_limit`, `member` (one member id), `before`
  (pagination cursor), `columns`. Each member (`TeamRunMember`) also carries `team` (its side,
  `0`/`1`/`null`), `has_ghost` and `has_zones` (its zone string holds at least one zone); the
  compare page's drawer reads them for its badges and filters. There is no member `cap` here.
- `GET /caps/leaderboard/map/<map>` → `LeaderboardEntry[]` (`fetchMapLeaderboard`), the solo
  leaderboard. Rows carry the optional `has_ghost`, `zone_checkpoints` (`null` when empty) and
  `disallowed`, and `team` for the side. A row with no known side sends `team: ""`, so treat any
  `team` other than `0`/`1` as unknown. The compare page's drawer tags a row **Replay** when it has
  a ghost and **Zones** when it has zones and no ghost, and never lists a disallowed row.
- `GET /caps/team_runs/<team_run_id>` → `TeamRunStatus` (`fetchTeamRunStatus`): state,
  team time, members and the `is_combination_best_*` / `is_world_record` flags, for a
  run's per-member breakdown on Cap Detail.
- `/caps` rows and the Cap Detail `cap` carry `team_run_id` (`string | null`). The demo
  watcher reads it with `/caps?btpog_ids=<id>&columns=cap_type,team_run_id` to route a
  demo to the team or solo upload path.

## Medal hunt

`GET /v2/summary/medal_hunt` (`fetchMedalHunt`) takes no params; the bearer identifies
the caller. It answers "which medals can I still win", pre-joined and pre-filtered:
certified best caps on active maps that still have an unreached medal threshold.

- The response is `{ opportunities: [...] }` so the zero case still carries the key;
  `fetchMedalHunt` returns `[]` for any non-array payload.
- Rows are unsorted; the card owns all filtering, sorting and paging client-side.
- `worldRecordAdded` has no UTC offset, so `new Date()` parses it as local time;
  `parseDateTime` in `app/utils/medalHunt.ts` turns it into the `worldRecordAddedTime`
  epoch for the "recently lost" sort (`0` when absent or unparseable). It is always
  `null` for team maps.
- `difficulty` arrives as `""` when a map has none, despite the `number` type.
- The medal ladder (which medal is targeted, the improvement epsilon) is server-side.
  `app/utils/medalHunt.fixture.json` pins the contract; the same fixture is asserted
  against the API's implementation, so a divergence fails a test.

## Recap

The yearly Recap ([recap.md](features/recap.md)). Its types are at the end of `app/utils/api.ts`:
`RecapStatus`, `PlayerRecap` (with `PlayerRecapChapters`), `CommunityRecap`, `RecapAnalytics`,
`Person`, `Standing`, `ArchetypeKey`, `WDL`, `SlideKey`, `ViewSource` and the small request and
answer shapes (`RecapPreferences`, `RecapViewStart`, `RecapViewPatch`, `RecapViewProgress`,
`RecapRecompute`). Every read returns a named object inside the envelope. Before a year is
released every route answers 404 for everyone but the owner, exactly like an unknown route.

| Endpoint | Returns | Called from |
|---|---|---|
| `GET /recap/status` | `{status: RecapStatus}` | `fetchRecapStatus` (404 → `null`), once per session by `RecapStatusProvider` |
| `GET /recap/<year>/<userId>` | `{recap: PlayerRecap}` | `fetchPlayerRecap` (404 → `null`: hidden, banned or no recap, one uniform answer), `storyLoad.ts` |
| `GET /recap/<year>` | `{recap: CommunityRecap}` | `fetchCommunityRecap`, `storyLoad.ts` |
| `GET /recap/users/<userId>` | `{years: number[]}` | `readProfileRecapYears` (`app/components/recap/profileRecap.ts`), the profile chip |
| `PUT /recap/me/preferences` | `{preferences: {hidden, time_zone}}` | `writeRecapHidden` (`profileRecap.ts`; Settings → Privacy and the summary), `saveTimeZone` (`recap/tracker/trackerApi.ts`) |
| `POST /recap/<year>/<userId>/views` | `{view: {id} \| null}` | `startView` (`trackerApi.ts`) |
| `PATCH /recap/views/<viewId>` | `{view: RecapViewProgress}` | `patchView` (`trackerApi.ts`, `keepalive` when leaving) |
| `GET /recap/admin/views?year=&before=` | `{analytics: RecapAnalytics}` | `readAnalytics` (`pages/admin/recap/recapAdminApi.ts`) |
| `POST /recap/admin/recompute` | `{recompute: RecapRecompute}` | `recompute` (`recapAdminApi.ts`) |
| `recap.cards.story` / `.square` (absolute card URLs) | a PNG | `loadSummaryCard` (`pages/recap/chapters/summaryCard.ts`), through `apiRequest` with the viewer's bearer |

- **Why the lazy files.** `api.ts` is in the entry chunk, and the first caller of a fetcher
  there keeps it in the entry even from a lazy chunk. Only the status and story reads are
  imported from `api.ts`; every call a lazy surface alone makes is built on `apiGet` /
  `apiRequest` in that surface's own module, with the same path, body and parsing
  ([web-target.md](web-target.md#performance-and-bundle-budgets)).
- **Unused `api.ts` copies.** `fetchRecapYears`, `saveRecapPreferences`, `startRecapView`,
  `updateRecapView`, `fetchRecapAnalytics`, `recomputeRecap` and `recapCardUrl` mirror the
  calls above and have no caller; Rollup drops them. Call the lazy module's function, not these,
  until they are removed.
- **Rules.** `time_zone` is stored only when none is stored, so a later save never overwrites it.
  A view start without `session` from an anonymous caller stores nothing and returns
  `{view: null}`; the launcher sends `session` only with analytics consent. `PATCH` takes any of
  `{furthest_slide, finished: true, card_download: true, link_copy: true}`, moves the furthest
  slide forward only and only increments counters. The card URLs carry their own `?v=` version,
  so a recompute, zone save or hide change is a new URL.
- **Persons** in every payload are `{id, alias}` only; avatars and screenshots come from the
  usual helpers ([Asset URLs](#asset-urls)).

## Asset URLs

Build every asset URL through its helper so it stays on the right host; never copy a
`url` field from a payload.

### Player avatars

`getAvatarUrl(userId, size?)` → `{GATEWAY_BASE_URL}/users/{userId}/avatar?size=`, with
`avatarSizeFor(displayPx)` picking the CDN size bucket. The fallback on error is
`https://cdn.discordapp.com/embed/avatars/{userId % 5}.png`. `PlayerInfo` handles both;
render players through it.

### Team crests

`teamAvatarUrl(team)` → `{API_BASE_URL}/teams/{id}/avatar?v={avatar_updated}`, or `null`
when `has_avatar` is false. `TeamAvatar` renders it with an initials fallback. A crest is
not a player avatar, so the `PlayerInfo` rule does not apply.

### Map screenshots

`MapThumbnail` (helpers in `app/utils/mapScreenshots.ts`) walks a fallback chain on
error: the derived WebP for its `size` (`/screenshots/derived/{px}/{map}.webp`, `thumb`
96 / `card` 256 / `hero` 1024 px), then the canonical `/screenshots/{map}.png`, then
`/screenshots/default.png`, all on `API_BASE_URL`. Pass `version` (the map's
`screenshot_updated`) as a `?v=` cache buster wherever you have it: the API serves
screenshots `Cache-Control: no-cache`, so a replacement shows up anyway, but `version`
makes the swap instant. `priority` loads eagerly with high fetch priority.

Stored screenshots are always square. On a non-square box, avoid a second centre-crop:
pass `fit="blend"` (contains the square and fills the rest with a blurred 96 px copy, as
the map hero does) or make the box `aspect-square` (the homepage poster grid, where a
blur per tile would break the CSS runtime budget).

### Changing a map screenshot

`uploadOwnMapScreenshot` (`POST /maps/{mapName}/screenshot`) is the only upload path, for
mappers and staff alike; the admin dashboard uses it too. `deleteMapScreenshot` is in the
staff slice; mappers have no delete.

The API authorizes the upload: the caller must be the map's linked `author_ref` (a
matching `author_str` grants nothing) and the map must be active, else 403; staff bypass
both. The renderer mirrors that check only to decide whether to show the control
(`MapDetailPage`, `AuthoredMapsCard`, `MapsManagementSection`).

`MapScreenshotModal` is the one crop UI; its rules live in
`app/components/modals/mapScreenshotCrop.ts`.

- It crops client-side (drag to pan, slider to zoom) and exports a square PNG of at most
  1024 px. Zoom is capped so the crop never falls below the API's 256 px minimum; the
  API centre-crops anything that arrives uncropped.
- Crop maths use the frame's measured width, not its 320 px maximum, so a narrow phone
  exports the region it shows. The measurement is keyed on `open`, because
  `ui/modal.tsx` renders nothing while closed and a mount-only observer would never see
  the element.
- Upload mode (`accessToken`, `hasScreenshot`, `onUploaded`): `onUploaded` hands back the
  updated map so the caller can refresh `has_screenshot` + `screenshot_updated` in
  place.
- Callback mode (`onCropped(image, filename)`, optional `previewUrl`): the modal awaits
  the callback, shows its error if it throws and closes when it resolves, so the caller
  can stage the image somewhere other than an existing map.

### Map fly-through videos

`mapVideoUrl(mapName, version?)` in `app/utils/mapScreenshots.ts` →
`{API_BASE_URL}/videos/{map}.webm`, with `?v={version}` only when `version` is set.
`version` is the map's `video_updated_at` (or the version the next-map read reports) and
is only a cache buster. The video supports range requests.

### Region flags

`getRegionFlag(region)` in `app/utils/server-utils.ts` →
`https://flagcdn.com/w40/{code}.png` (unknown regions map to `aq`). Callers pass the server's
`region` field, never text parsed from its name; a server with no region shows no flag.

## Map download

`downloadMapZip(mapName, timeoutMs = 30_000)` fetches
`https://api.utmapdownload.com/download?mapName={map}`, an external service that
packages a map and its dependencies into a zip laid out for a UT99 install. The first
request for a map can take many seconds while the service builds the zip. It throws
`http-<status>` on a non-2xx and an `AbortError` on timeout.

Use the `useMapDownload()` hook, which pairs it with `saveMapZip` from `app/platform`:
desktop extracts into the configured install and skips files that already exist
(reported as `skipped`), web hands the zip to the browser as a download.

## Favorites

Map and server favorites are separate account resources on the API with different sync
models. Neither lives in the synced localStorage store.

### Map favorites: backend + ini

The backend (`/user_favorite_maps/`) is the source of truth; the game reads
`System/UTBT_MapVote.ini` in the install, written through the `favorites` IPC namespace
on desktop only (`capabilities.ini`). `app/hooks/useFavorites.ts` owns the sync and
`Main.tsx` exposes it:

- Sign-in: fetch the backend list; on desktop read the ini once and, if the sets differ,
  open `FavoritesSyncModal` (`db-wins` / `ini-wins` / `merge`).
- Toggle: optimistic update, backend write, then a best-effort ini write. A backend
  failure rolls back to the previous list; an ini failure is ignored.
- Game close (`window.utFavorites.onGameClosed`): re-read the ini and replace the
  backend list, so edits made in game land. An empty ini is ignored while the launcher
  still has favorites.

Route every change through `toggleFavoriteOrLogin` from `Main.tsx` (signed out it opens
the sign-in modal); calling `addFavoriteMap` / `removeFavoriteMap` directly desyncs the
ini and local state. `fetchUserFavorites(token, userId?)` reads any player's list and
returns `[]` on failure.

### Server favorites: account resource only

Server favorites follow the signed-in account across desktop and web with no local tier.
Fetchers: `fetchUserFavoriteServers` / `addFavoriteServer` / `removeFavoriteServer`
against `/user_favorite_servers/`. `app/hooks/useServerFavorites.ts` owns the set;
`Main.tsx` exposes `favoriteServerIds`, `favoriteServersLoadFailed` and
`toggleServerFavoriteOrLogin`.

Two rules keep the launcher from deleting a favorite the user still wants:

- Toggles serialise per server id: a second click waits for the first write, so a double
  click resolves to one net state instead of racing a POST against a DELETE. A failed
  write is undone by reversing that one operation against the live set, never by
  restoring a snapshot, which would wipe another server's successful toggle.
- A failed read is not an empty list: `fetchUserFavoriteServers` throws on non-OK, the
  hook raises `favoritesLoadFailed`, and Home's card says so instead of showing the "no
  favorites" state with every star dark.

Key by the server's API `id` (`Server.id` from `fetchGatewayServers()`), never a hostname
or `ip:port`: those change, and the API rejects anything that is not a resolved server
id. `normaliseGatewayServers` falls back to `ip:port` or the hostname only when the
gateway row has no `id`.

Signed out the set is empty and the star opens the sign-in modal. Home shows only
favorites present in the current live server list, so an unlisted favorite is absent
rather than a stale row. Join and spectate are desktop-only (`capabilities.game`).

## Patreon tiers

Patreon supporters get a heart wherever `PlayerInfo` renders and on the profile hero.
`fetchGatewayPatrons()` (gateway `/patreon`) returns Discord user ids bucketed as
`{ tier1, tier2, tier3 }`; the id is the launcher's `userId`, so matching is a direct
lookup.

`app/utils/patreon.ts` holds one module-level store (`useSyncExternalStore`) so every
`PlayerInfo` shares one fetch. `loadPatreonMembers()` is single-flight and caches the
id → tier map in localStorage under `utbt:patreon:v1` for 1 h; on a failed fetch it falls
back to a stale cache. Read a tier with `usePatreonTier(userId)` (`0`–`3`, lazy-loads on
first use); `Main.tsx` warm-loads on mount. Clear the key to force a refetch.
`getPatreonMembers()` lists every member as `{ id, tier }` once loaded (the update
splash draws from it).
