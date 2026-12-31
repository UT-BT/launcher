# Stats and records pages

The player profile, map detail, cap and team-run detail, World Records and Cap It All pages,
the record rules the Maps and Players lists add, and the replay and record modals they share.
Read it before touching any of those pages, `app/components/pages/capDetail/` or the replay
modals. The compare page itself, and every Compare link's target, is in
[run-compare.md](run-compare.md).

Elsewhere: the cap detail, world records, team runs and replay-source endpoints are in
[api.md](../api.md); detail-page navigation, `NavLink` and the refresh registry in
[navigation.md](../navigation.md); `useNavState`, controlled pages and `querySig` in
[state-patterns.md](../state-patterns.md); table columns in the
[`add-table-column` skill](../../.claude/skills/add-table-column/SKILL.md); the Home page (Medal
Hunt, latest records) in [home.md](home.md); the Rush Rating page, its rules and what else the
client shows of it in [rush-rating.md](rush-rating.md).

## Where the code lives

| Path | Holds |
|---|---|
| `app/components/pages/PlayerDetailPage.tsx` | profile entry: the summary read, the active tab's card, the lazy activity chart |
| `app/components/pages/playerDetail/` | one card per profile tab plus the hero and sidebar cards, each fetching for itself; `activityChart.ts` is the pure chart default and hour labels (`activityChart.test.ts`); `playerDetailTabs.ts` is the tab list, which tabs hide and the stored tab's fallback (`playerDetailTabs.test.ts`) |
| `playerDetail/RushTab.tsx` and its cards (`RushGraphCard`, `RushPeriodsCard`, `RushTrophiesCard`, `RushMapsCard`, the lazy `RushHistoryChart`) | the profile's Rush tab; `rushHistory.ts`, `rushMaps.ts` and `rushResults.ts` are its pure views (each with a `.test.ts`), `rushVisibility.ts` decides whether the tab shows |
| `playerDetail/DailyMapCard.tsx` + `dailyMapStats.ts`, `useDailyMapUser.ts`; `mapDetail/DailyMapDaysCard.tsx` + `dailyMapDays.ts` | the [Map of the Day](map-of-the-day.md) cards of the profile and the map page (`dailyMapStats.test.ts`, `dailyMapDays.test.ts`) |
| `mapDetail/rushPoints.ts`, `capDetail/rushPlace.ts` | the map leaderboard's Points column and the cap page's Rush line (each with a `.test.ts`) |
| `app/components/pages/MapDetailPage.tsx` + `mapDetail/` | map detail: one load of every read, then cards that derive stats, ranks and team medal thresholds from the fetched rows; `mapDetail/compareSelection.ts` is the leaderboard's compare selection (`compareSelection.test.ts`) |
| `app/components/pages/CapDetailPage.tsx` | one cap: hero, the checkpoint card, the Compare and Watch Side by Side links |
| `app/components/pages/capDetail/runDelta/` | the checkpoint card's replay comparison: candidate tags and default, the card view, the delta curve, bands and sectors, chart rules, the speed view and its zoom, the video delta strip (pure view models, each with a `.test.ts`) |
| `app/components/pages/TeamCapDetailPage.tsx` | one team run: roster, per-member analytics, Watch Team Run and Compare; `capDetail/teamCompareOpponent.ts` picks Compare's opponent (`teamCompareOpponent.test.ts`) |
| `app/components/pages/capDetail/` | cap-detail cards; `capStats.ts` holds the pure medal-int helpers, signed deltas and checkpoint alignment (no tests) |
| `app/components/pages/WorldRecordsPage.tsx`, `CapItAllPage.tsx` (+ `.types.ts`) | the two server-paginated record lists |
| `app/components/pages/MapsPage.tsx`, `maps/medals.ts`, `maps/wrHolder.ts`, `maps/WRHolderDetails.tsx`, `PlayersPage.tsx` | the list pages; `computeMedalTier`; the WR holder cache shape and holder block |
| `app/components/modals/` | replay picker (its row cache in `replayPickerCache.ts`, `replayPickerCache.test.ts`), WR progression, cap-time distribution, playtime breakdown, history, review and favourites lists |
| `app/components/shared/ReplayVideoModal.tsx`, `app/hooks/useReplayWatch.ts`, `useDemoDownload.ts`, `app/utils/replayVideoCache.ts` | replay and demo plumbing every record surface reuses; `replayVideoCache.ts` is `resolveCompareVideo`, the 5-minute replay video cache the compare page shares (`replayVideoCache.test.ts`) |
| `app/components/shared/CompareLink.tsx` | the link to the compare page every entry point renders ([run-compare.md](run-compare.md#entry-points)) |
| `app/utils/format.ts`, `medals.ts`, `difficulty.ts` | cap-time formatting (`format.test.ts`), medal icons, difficulty tiers |
| `app/utils/capTypes.ts`, `medalThresholds.ts`, `mapAuthor.ts`, `teamRunState.ts` | the one definition of the cap types, the medal multipliers, the map author name and the team-run label (each with a `.test.ts`); `recordsDefinitions.test.ts` fails when a records file copies one of them or the difficulty tiers |

## Cap status

A cap carries three independent signals:

| Field | Meaning |
|---|---|
| `cap_type` | where it was set: `2` a certified UTBT server (`CAP_TYPE_UTBT_CERTIFIED`), `3` I4Games (`CAP_TYPE_I4GAMES`), anything else casual. "Certified" in the UI always means `isCertifiedCap(cap)`. Certified status is the ruleset stamped on the cap when it was set, not the server's current ruleset, so changing a server's ruleset never relabels its records. |
| `verified` | its demo was uploaded and accepted. Only verified caps have a replay video and count toward the World Record. |
| `disallowed` | removed by staff: it no longer counts toward leaderboards, medals or world records, and cannot be watched. |

A list row's status chip takes the first match: Disallowed, Verified, Certified, I4Games, Casual
(`renderCapStatus` in `playerDetail/RecentCapsCard.tsx`; `PersonalBestsCard` repeats it without
the Disallowed step). The cap-detail hero shows a Disallowed / Verified / Unverified chip and a
separate cap-type chip. Compare cap types only through `app/utils/capTypes.ts`, in the renderer
and the demo watcher alike; never write the numbers.

Enable Watch only for `verified` caps (All Caps also excludes `disallowed` ones), with
the tooltip "No replay — cap not verified" on the disabled button, rather than letting the replay
read fail. Compare links stay enabled on unverified caps (the compare page shows them on their
data rung) and are disabled only on disallowed caps, and on team runs without a team time. The profile tabs gate the demo download the same way; the map leaderboard, World
Records and Cap Detail always offer the demo.

### World-record demos: the 24 h window

The World Record is the fastest verified cap on a map. The API verifies a world-record time only
from a demo uploaded within 24 hours of the run; a later upload is refused for good (`422`, see
[api.md](../api.md)), so that cap stays unverified and never becomes the WR. The renderer has no
pending-WR state or countdown: render the rows the API returns.

A time that would be the World Record and is still unverified when the 24 hours are over is also
disallowed by the API, unless a demo was uploaded in time: that one waits for staff. A disallowed
time moves to the player's Disallowed tab with the reason "World record not
verified within 24 hours". The text comes from `disallow_reason`; the client does not build it.

### Team runs

`TeamRunState` is `incomplete` (`complete` is false: not every member has capped), `pending`
(complete, waiting for member demos), `verified` or `disallowed`. The team time and the
per-combination rule are in [api.md](../api.md). Each member carries its own `verified`; the team
cap detail read adds `has_demo` and the member's full `cap`.

Label a run's state with `teamRunStateLabel` (`app/utils/teamRunState.ts`): Incomplete, Pending,
Verified, Disallowed. Team Cap Detail, the team-run chip on Cap Detail and the map's team
leaderboard all use it, so a run reads "Pending" until it is verified. Each roster member on Team
Cap Detail carries a shield for its own run (Verified, Pending demo, Disallowed): a tooltip on
desktop, the shield and its label inline on touch devices.

## Medals

The medal arrives in three encodings; use the helper for each:

| Source | Shape | Helper |
|---|---|---|
| summary rows (profile tabs, `HistoryModal`, Home) | string: `World Record`, `Champion Medal`, `Gold Medal`, `Silver Medal`, `Bronze Medal`, `Certified`, `Casual` | `getMedalIcon` (`app/utils/medals.ts`, case-insensitive) |
| cap detail, team cap detail, team leaderboard rows | int `6` WR, `5` Champion, `4` Gold, `3` Silver, `2` Bronze, `1` Certified, `0` Casual | `medalIconForInt` / `medalLabelForInt` (`capDetail/capStats.ts`) |
| map lists and the solo map leaderboard | not sent; derived from the cap and the map's thresholds | `computeMedalTier` (`pages/maps/medals.ts`) |

`computeMedalTier(bestCap, map)`: no cap is `uncapped`; a cap that is not certified is
`casual`; a certified cap within 0.0005 s of the map's `world_record` is `world_record` (exact
equality misses because of float noise); otherwise the best threshold it meets, else `verified`.
The tier id `verified` is labelled "Certified" (`TIER_LABELS`): a certified cap below every
medal.

**Thresholds.** Solo maps carry server-computed `world_record`, `champion_medal`, `gold_medal`,
`silver_medal` and `bronze_medal` columns, and Cap Detail sends `medals` + `deltas` (a negative
delta is faster than the threshold). Team maps have no threshold columns: `mapDetail/MedalCard.tsx`
and `CapTimeDistributionModal` both take the fastest verified team run (`teamWorldRecord`) times
the medal multipliers (`medalThresholdsFromWorldRecord`, `app/utils/medalThresholds.ts`: Champion
1.025, Gold 1.125, Silver 1.30, Bronze 1.60).

**Copies of server rules.** `MEDAL_MULTIPLIERS` in `medalThresholds.ts` is the client's one copy
of the multipliers; the "WR + 2.5%" explainer labels in `MedalCard` and
`playerDetail/MedalShowcaseCard.tsx` come from it through `medalMultiplierLabel`. Change it when
the server's medal rules change. Players are ranked by Rush Rating, not by medals: rank and rating
come from the API, and the few rules the client states in text are listed in
[rush-rating.md](rush-rating.md#rules-the-client-states).

## Cap times

Format every cap time with `formatCapTime` (or render `CapTimeLink`, which uses it). It rounds to
the nearest millisecond: API values carry float64 noise (`73.6` can arrive as
`73.59999999999999`), and truncating would show a time one millisecond faster than stored.
`app/utils/format.test.ts` pins the rounding, including the carry into the seconds field.

- Deltas: `formatDelta` (`toFixed(3)` below a minute), or on cap pages `formatSignedDelta` from
  `capStats.ts` (`+` slower, `−` faster, `±` level) with `deltaClass` for the colour.
- Compare times as numbers, never as formatted strings. Client-computed ranks (map leaderboard
  tabs, Your Stats, the team rank window) are positions after a time sort, so ties get
  consecutive ranks; API ranks (`rank_on_map`, player and Cap It All ranks) are the server's.
- A team cap row (`isTeam` on summary rows, non-empty `members` on world records) links with
  `CapTimeLink teamCapId`; on world-record rows the row's `cap_id` is then the team cap id.

## Player profile

`PlayerDetailPage` reads `fetchUserSummary` (`/v2/summary/user/<id>`: profile, medal counts,
Rush rank and rating, tab counts) and then, once it has landed, the activity buckets and the authored-map
count. Each tab card fetches its own rows. `isSelf` (the viewer's id equals the profile id)
unlocks favourite toggling, Change Title and the screenshot actions on Maps Authored.

The hero's pill row ends with the Recap chip (`app/components/recap/RecapProfileChip.tsx`, an
`accent` `MetaPill` with the player's Recap years, newest first). It asks `GET /recap/users/<id>`
only once the Recap status has settled as live, renders nothing on a 404, an error or an empty
list, and opens the newest year with `source: 'profile'` ([recap.md](recap.md#entry-points-and-sources)).

Signed in, on anyone else's profile, the hero's `actions` slot holds one friend control from your
relation (Add friend, Accept request, Requested with Cancel, or Friends with Remove) and a "More
player actions" menu with Block or Unblock (`friends/ProfileFriendActions.tsx`, lazy).
They read and write the shared `/sync/me` store and show nothing until it has loaded
([friends.md](friends.md#player-profiles)).

| Tab (`PlayerDetailTab`) | Card | Read | Paging |
|---|---|---|---|
| `caps` All Caps | `RecentCapsCard` | `fetchCapsForUser` | server |
| `rush` Rush | `RushTab` | `fetchRushUser`, `fetchRushUserHistory`, `fetchRushUserMaps` | maps: client |
| `disallowed` | `DisallowedCapsCard` | `fetchCapsForUser` with `capFilter: 'disallowed'` | server |
| `pbs` Personal Bests | `PersonalBestsCard` | `fetchPersonalBestsForUser` (`/v2/summary/user/<id>/personal_bests`) | server |
| `wrs` World Records | `WorldRecordsCard` | `fetchUserWorldRecords` (`/v2/world_records/?user=`) | server, total from `counts.wr_count` |
| `playtime` | `PlaytimeBreakdownCard` | `fetchPlaytimeByMap` (`/playtime/by_map/<id>`) | server |
| `uncapped` | `UncappedMapsCard` | `fetchUncappedMaps` + `fetchUncappedMapsCount` (`/caps/uncapped/<id>`) | server |
| `achievements` | `PlayerAchievementsCard` | `fetchAchievementDefinitions` + `fetchUserAchievements` | client |
| `maps` Maps Authored | `AuthoredMapsCard` | `fetchMaps({ authorRef })` | client |

- **Tab visibility** (`playerDetailTabs`). Counts come from `summary.counts`. Disallowed hides
  while `disallowed_caps` is zero; Maps Authored hides until `fetchMapsCount({ authorRef })` is
  non-zero. A stored `disallowed` or `maps` tab whose count has loaded as zero falls back to
  `caps`, and the All Caps button shows active; while its count is still loading the stored tab
  stays. Both show to every viewer, not only on your own profile.
  Rush shows when the player has a rating above zero, a trophy or a Map of the Day bonus this
  month (`useHasRushResults`): the summary's rating settles it when above zero, else
  `fetchRushUser` is asked for the other two. It is hidden while unknown and after a failed read, and a stored `rush` tab falls back to `caps` once
  it is known to be empty.
- **Rush tab**, top to bottom: the Rush Rating graph (3 months, 1 year, All; days without a rating
  are gaps); this month's and this year's rating, rank and maps counted, the month with the rating
  gained and, when there is one, its [Map of the Day bonus](rush-rating.md#map-of-the-day-bonus);
  Trophies, only when there are any; and Maps that count. That table searches, sorts (by
  points at first) and pages (25 rows at first) in the client over one read. Its points read "100, now 25"
  when age has lowered them.
- **Map of the Day** (sidebar, under the medals): current and longest streak, maps capped and wins,
  from `fetchDailyMapUser`. It renders nothing before the player's first day, while loading and
  after a failed read. Its heading opens the Map of the Day page. The same read gives Maps Authored
  the line "Map of the Day 3 times", when a map of theirs was picked.
- **Disallowed caps.** All Caps includes them, dimmed, with the Disallowed chip and no
  watch/download. Its filter offers All / Verified / Certified / Casual; disallowed caps have
  their own tab, which shows `disallow_reason` and sorts by `disallowed_at` (newest first).
- **Maps Authored** lists active maps whose `author_ref` is this player; a free-text
  `author_str` match does not count.
- **Searched lists without a count.** The WR and Uncapped tabs have no filtered total; while a
  search or filter is on, the pager assumes one more page whenever the current page is full.
- **Fetch failures look empty.** The server-paged tab fetchers (caps, disallowed, PBs, WRs,
  playtime, uncapped) resolve `{ total: 0, items: [] }` (or `[]`) on a non-2xx, so a failing tab
  shows its empty state, not its error line.
- **Phone cards.** Every profile tab table is a tiered table
  ([shared-components.md](../shared-components.md), "Column tiers and phone cards"). Each card
  builds its columns with `tier`, `label`, `sortKey` and a `cell` renderer that the table rows and
  the card panel share, and passes `cards` with its own face, skeleton and empty placeholder.
  The desktop `width`, `priority` and `required` settings are unchanged. Card faces and panels:

  | Tab | Card face | Expand panel |
  |---|---|---|
  | All Caps, Personal Bests | map (favourite, Team badge), time with medal, date, status chip | watch and download |
  | World Records | map (Team badge), time, set date, the progression button | none: every column is on the face, so there is no chevron |
  | Playtime | map, time | sessions, last played |
  | Uncapped | map, difficulty | author |
  | Maps Authored | map, difficulty | added date, the screenshot Add/Change button (your own profile) |
  | Disallowed | map (Team badge), time, reason | disallowed date |

  The Rush tab's Maps that count is tiered too: a card shows map, time, place, age and points,
  with no panel. All of these sort in card mode through the shared control, which drives the same
  `useNavState` sort the headers use. On touch devices a tab shows its table only when every column fits, so
  landscape phones get the table only where it fits whole. A card body tap opens the map, as a
  row click does. `e2e/profile-tabs-responsive.spec.ts` checks the faces, panels, card sort,
  skeleton and empty cards at 390 px, the full tables at 1920 px and the column drops at 1280 px.
- **Tab state** lives in `useNavState` keys prefixed per card (`caps.*`, `disallowed.*`, `pbs.*`,
  `wrs.*`, `playtime.*`, `uncapped.*`, `achievements.*`, `authored.*`, `rush.*`: the graph's range
  and the maps table's query, sort and page) and the active tab in `player.activeTab`, so Back
  restores tab, page, sort and search.
- **Activity chart** (`PlayerActivityChart`, lazy): lifetime weekly buckets
  `{ week, caps, hours }` from `/v2/summary/user/<id>/activity`. It shows playtime unless every
  week has zero hours, then caps (`defaultActivityMode`; an empty list, still loading, counts as
  playtime). A click picks the mode for this mount only. `formatHours` keeps sub-hour
  axis ticks distinct within five characters. The brush appears above 8 weeks.
- **Favourites** on your own profile render the live `favoriteMapNames` set, so a toggle shows at
  once; other profiles show the fetched list.
- **Hero.** A rating above zero shows a pill, "Rush rank #n · Rush Rating n", from the summary's
  `rush`, with a short explanation in its tooltip. A ban (`profile.active_ban`) shows a banner; an end date 50 or more years out reads
  "Permanent". Changing your title dispatches `refresh-user-profile` and refetches the summary.

## Map detail

`MapDetailPage` loads everything in one pass: `fetchMap` with the page's own
`MAP_METADATA_COLUMNS` (add any new map field there), then in parallel the solo leaderboard
(`fetchMapLeaderboard`, unfiltered), the team leaderboard on team maps, reviews, playtime, the WR
progression, and for a signed-in viewer their cap count and team stats. A solo map in rotation
also reads its Rush points (`fetchRushMapPoints`) beside that load, so a slow or failed read never
holds the page. Every card derives from those rows; none fetches for itself except the version bar
and the Map of the Day card.

- **Compare Runs** in the hero, beside Download Map, opens the compare start view with this map
  picked (`CompareStartLink`, [run-compare.md](run-compare.md#entry-points)).
- **Solo or team** comes from `required_players` ([api.md](../api.md)). Team maps render
  `TeamLeaderboardTable` (tabs Verified / All on `state`), team medal thresholds and team stats.
- **Solo leaderboard tabs**: Verified (default), Certified (`cap_type 2`), All, filtered
  client-side; the rank is the row's position by time within the tab. Each row's medal comes from
  `computeMedalTier`. The row whose id equals the newest WR progression entry's `cap_id` carries
  the WR history trigger.
- **Map of the Day** (sidebar, under the medals): the days this map was picked, each with its date,
  winner and number of players, from `fetchDailyMapMapDays`. It renders nothing for a map without a
  day, and after a failed read. When there are days it also reads today: the running day is marked
  and names no winner yet, and a day that hasn't started is left out.
- **Points column** (after Time, on all three tabs): the Rush points the row's player holds on this
  map, a dash for a player with none. Team maps, maps out of rotation and maps whose read returns
  no rows have no column. It sorts, highest first on the first click, and drops out on a narrow
  table before time and player do.
- **Leaderboard phone cards**: both leaderboards are tiered
  ([shared-components.md](../shared-components.md#column-tiers-and-phone-cards)). A solo card's face
  shows rank, player (with the WR history trigger), medal and time; its panel holds Points, Team,
  Date, Watch replay and Download demo. A team card's face shows rank, team, medal and time; its panel
  holds Status and Date. Both sort through the card sort control (solo: rank, player, time, date;
  team: rank, team time, date). The card body opens the cap (solo) or team cap. The team
  columns stay `required`, so desktop still switches the whole team table to cards (at 1280 px the
  map page's column is too narrow for it). `e2e/mobile/leaderboard-cards.spec.ts` checks the
  cards, Watch and Download from the panel, the card sort and the body tap.
- **Compare selection** (`mapDetail/compareSelection.ts`, `LeaderboardCard.tsx`): the solo and
  team tables start with a `select` column (`essential`, required, a screen-reader-only header):
  a native checkbox in a 44 px label, named `Compare <alias>, <time>` (team runs join member
  aliases with `" & "`), also on the card faces, where ticking never opens the run. Disallowed rows
  can't be ticked; at 10 runs (4 on a team map) the other boxes disable and a note explains.
  The ticked ids are nav state `leaderboard.compare`, so they outlive tabs, sorts and pages and
  come back on Back. From one tick a floating **Compare (n)** button (44 px, portalled to
  `document.body`, above the tab bar and the safe area) navigates to the compare page with the
  runs in leaderboard order (fastest first, whatever the sort); a spacer at the page end keeps the
  pagination clear of it. `e2e/map-compare-selection.spec.ts` covers it.
- **Stat tiles**: the median is over certified caps (all team runs on a team map); "engaged
  players" count players with more than 300 s of non-spectator playtime.
- **Your Stats**: on solo maps the PB and rank are the viewer's position among verified rows; on
  team maps they come from `fetchUserTeamMapStats`. Signed out, the card is replaced by a sign-in
  prompt (`requestLogin`).
- **Activity chart** (`mapDetail/ActivityChart.tsx`, lazy): caps by default, weekly; zooming the
  brush below 90 days switches to daily buckets.
- **Author**: the name is `mapAuthorName(map)` (`app/utils/mapAuthor.ts`) everywhere a map's
  author shows (Map Detail, the Maps table, its author filter and sort, the Uncapped tab): the
  display `author` first, then the free-text `author_str`, trimmed. A linked author
  (`author_ref`) renders as `PlayerInfo`, so it links to the profile; a free-text author renders
  as a plain `MetaPill`. The Maps table does the same through `PlayerInfo presentation="name"`
  ([shared-components.md](../shared-components.md)).
- **Screenshot viewer** (`modals/MapScreenshotViewer.tsx`, lazy behind `LazyModalGate` in
  `mapDetail/HeroSection.tsx`): on a touch device (the device environment's `touch`) the hero
  screenshot is a "View screenshot" button that opens the 1024 px screenshot in a `Modal` (a sheet
  on phones). Pinch zooms around the fingers, one finger pans a zoomed screenshot and a double tap
  zooms in at the tap or back out, all with pointer events on a `touch-action: none` frame, so the
  page itself never zooms. The zoom math is `modals/screenshotZoom.ts` (`screenshotZoom.test.ts`):
  1× to 4×, panned only as far as the screenshot still covers the frame; a rotation (the frame
  changing width) zooms back out. Desktop renders the hero
  as before and never loads the viewer. The Add/Change screenshot button sits beside the viewer
  button, not inside it, so it still opens the editor. Team screenshots have no viewer: there is
  no team screenshot component.
- **Inactive version** (`active === false`): an amber "no longer in rotation" banner, reviews
  closed (`ReviewsCard canSubmit`), screenshot editing for staff only. The screenshot permission
  rule is in [api.md](../api.md).
- **Version chain** (`MapVersionsBar` in `MapVersionsCard.tsx`): follows `preceded_by` /
  `superseded_by` one `fetchMap` per hop, caches the chain module-wide under every member's
  name, and links another version only when it has caps (records are not transferred between
  versions). A linked pill is a `MapNavLink`, so on the web it is an `<a href>` that opens in a
  new tab on a middle click (`e2e/map-versions.spec.ts`). Labels are the names minus their
  shared prefix.

## Cap detail

`CapDetailPage` reads `fetchCapDetail`, plus `fetchTeamRunStatus` when the cap has a
`team_run_id`. A team-run member's hero shows the team time and the member list in place of
rank, Δ WR and gap to next. The cap is the WR when `wr_cap_id` matches or `rank_on_map` is 1;
Δ WR and gap then read "—". Gap to next is the distance to `neighbors.above[0]`.

**Rush line.** When the cap detail carries `rush`, which it does only for the time that counts for
its player on this map, the Rank card adds "n points, nth of n certified rushers" under the rank.

**Checkpoint card** (`CheckpointSplitsCard.tsx`, `capDetail/runDelta/`). The compare picker
lists `compare_candidates` ([api.md](../api.md#cap-detail)), tagged by `candidateTag`: **Replay**
when this cap and the candidate both have `has_ghost`, else **Zones**. `defaultCompareCandidate`
picks the nearest faster Replay candidate, then the nearest faster candidate, then the same-time
or nearest slower one. Only a Replay target reads the [run comparison](../api.md#run-comparison);
`checkpointCardView` then shows the replay view, routes differ, the zone checkpoint view (a Zones
target or a `null` read) or loading.

- **Replay view.** A sector table (S1–S10: split, Δ split, Δ total; a fork icon on sectors that
  left the line) beside a chart with three views (`ChartViewToggle`, nav state
  `checkpointDeltas.chartView`): **Cumulative** (the green/red delta curve with bands, connectors
  and sector dots), **Per sector** (bars) and **Speed**.
- **Speed** (`runSpeed.ts`, `SpeedPlot`, `SpeedTable`). Both runs' horizontal speed on the same
  run-time axis, sectors and bands as the curve; the table swaps to Avg speed (with the gap to the
  other run), Δ Speed and Δ Line per sector, the whole-run speed, split and distance under it.
- **Zoom** (`speedZoom.ts`, `useRunMotion`). A sector button in the table (again to zoom out), a
  sector label on the chart, or a mouse drag across it zooms into that window (at least 1 s), kept
  in the nav state `checkpointDeltas.speedZoom` per pair. Zoomed, the chart draws every sample from
  the [run motion](../api.md#run-motion), each run's dodges (a triangle pointing its way), jumps and
  kicks above the plot, the air time as a strip under it, and dashed guides at 400 (run cap) and
  721 (strafe-dodge peak); until the samples arrive, or if the read fails, the smoothed speed.
  Reset zoom, a double-click on the chart or Esc zooms out. Drag needs a mouse; touch zooms by sector.
- **Zone checkpoint view.** `buildSyncAnchors` (`capStats.ts`) matches checkpoints by `zone`,
  drops a zone whose relative position (cumulative ÷ cap time) differs by more than 6 % and by
  more than 4× its neighbours' mismatch (a skipped or misread checkpoint), and renumbers the kept
  ones `CP1…` between `SPAWN` and `CAP` for the splits table, the delta chart and the scrubber.
- **Phones.** The splits, sector and speed tables stay tables with every column: they are numeric
  comparisons, so they have no cards: each passes `tableOnly: true`, and every column is
  `essential`. Each `DataTableShell` is a `@container/numbers`
  (`numericTable.tsx`). Below 28rem (448 px), cells drop to `px-1.5`, numbers switch from mono to
  the system font's tabular digits at `text-xs` with `tracking-tight`, the CP column narrows to
  2.25rem, and two headers shorten (`NumericHeader`: Cumulative → Cum., Avg speed → Speed, with the
  full name as the `abbr` title). From the desktop app's 1280 px minimum window up the tables are
  at least 474 px wide, so desktop keeps the wide look; a browser window between `lg` (1024 px)
  and about 1230 px halves the card below 28rem and gets the tight layout with every column. The
  `responsive` widths are the phone minimums and match the tight headers (the CP header is 4rem
  only above 28rem): every column fits a 360 px phone, and columns drop by priority only on
  narrower screens. Speed rows keep their sector buttons, so a tap
  zooms. `e2e/mobile/cap-numeric-tables.spec.ts` checks every column at 360×780 and 780×360 (the
  recorded cap and its `most-columns` variant, both engines) and the tap zoom;
  `e2e/cap-numeric-tables-desktop.spec.ts` pins the desktop layout at 1280 and 1920 px.

**Compare** (hero, `HeroSection.tsx`) links to the compare page with this cap plus
`defaultCompareCandidate` over `compare_candidates`, or this cap alone when there is none. It
waits for no video read. **Watch Side by Side** sits next to the checkpoint card's picker and links
to this cap plus the selected target. The card's target is nav state `checkpointDeltas.target`
(the default comes from the detail when nothing is stored), so Back to the cap shows the target the
user picked. Both are `CompareLink`s ([run-compare.md](run-compare.md#entry-points)); on touch they
are 44 px high.

## Team cap detail

`TeamCapDetailPage` reads `fetchTeamCapDetail` and the map's `fetchTeamMapLeaderboard`. From the
leaderboard it computes the gap to the next faster run and a rank window of five verified runs
around this one (found by `team_cap_id`, else by `member_key`, the same member combination).
`rank_on_map` / `total_on_map` stay the API's.

- **Roster.** One card per member; selecting a member swaps the client-settings grid and
  movement analytics to that member's `cap`. The default is the member whose time equals the
  team time (the slowest).
- **Watch Team Run** links to the compare page with this team run alone; **Compare** adds
  `teamCompareOpponent(rankContextRows, team_cap_id, team_time_seconds)`: the run just above in the
  rank window, or just below on the world record; for a run outside the window, the nearest faster
  run by time, else the nearest slower; none when no other verified run exists. Both are disabled
  on a disallowed team run or one without a team time, and Compare until the team leaderboard has
  answered ([run-compare.md](run-compare.md#team-mode)).
- The selected roster member is nav state `teamCap.member`, so Back keeps it.
- **Download all demos** runs the members with `has_demo` one after another.
- **Medal strip**: the API's `deltas.world_record` feeds the strip's `wr` key.

## World Records

Server-paginated ([api.md](../api.md) has the parameters). The page fetches the rows
(`fetchWorldRecords`) and the total (`fetchWorldRecordsCount`) in parallel, caches pages by query
signature in a ref, prefetches the neighbouring pages, and gates its skeleton on
`caches.querySig` ([state-patterns.md](../state-patterns.md)). The count cache ignores sort, so
re-sorting reuses the total.

- **Compare Runs** in the header opens the compare start view (`CompareStartLink`,
  [run-compare.md](run-compare.md#entry-points)).
- **Filters to params**: difficulty tiers expand to a CSV of levels (`expandDifficultyTiers`,
  `app/utils/difficulty.ts`); time buckets become `min-max` second ranges; the timeframe becomes
  `added_since` (now minus 7 / 30 / 90 / 365 days); holders are user ids from
  `fetchWorldRecordFilterOptions`; search is debounced 200 ms.
- **Favourites only** applies only when signed in: it sends the favourite names, sorted, as
  `maps`, and with no favourites shows an empty table without a request.
- **Top Rushers** mode reads `fetchRushers` (rows and totals in one call) and takes only search.
- **Top Rushers podium**: on the first page with no search, the top three sit above the table,
  three across once the podium's own width reaches 56rem (`@4xl/podium`) and stacked below that,
  so a tablet's narrower main column never squeezes the names to nothing.
- **Presets** sync under `utbt:worldRecordsPresets:v1`; apply them sanitised
  ([state-patterns.md](../state-patterns.md)). Persisted prefs: column visibility and order, page
  size, filters panel open.
- Watch and the demo download are always enabled: every row is a verified WR.
- **Phone cards**: both tables are tiered
  ([shared-components.md](../shared-components.md#column-tiers-and-phone-cards)). A record card's
  face holds the favourite, the map (with New), the holder(s) and the time; difficulty, date set
  and the Watch, Download and WR history actions sit in the expand panel. Tapping the body opens
  the map. A Top Rushers card shows rank, rusher, WR count and share, with median and average in
  the panel, and its body opens the rusher. Records cards sort through the card sort control (map,
  holder, time, difficulty, date set), on the same sort state as the header; Top Rushers has no
  sort. Switching between the two views closes every open card. `e2e/mobile/table-cards.spec.ts`
  checks the cards; `e2e/world-records-table.spec.ts` pins the desktop header lists and priority
  drops.
- Arriving from the sidebar's new-records badge resets to Records sorted by date, newest first
  (`useNewItemHighlight`, [navigation.md](../navigation.md)).

## Cap It All

`fetchCapItAllLeaderboard` (`/v2/leaderboards/cap_it_all`, `search` / `limit` / `offset`) answers
`{ map_count, total, items }`. Each row's rank and its four count-and-percentage pairs
(certified, non-certified, team maps, total) are server-computed, so the table has no sort
controls; the header shows `map_count` active maps. It pages the way World Records does (ref page
cache, neighbour prefetch, `querySig` gate). The only persisted pref is the page size.

- **Phone cards**: the table is tiered
  ([shared-components.md](../shared-components.md#column-tiers-and-phone-cards)). The face holds
  rank, player, total (count and percentage) and the certified percentage, so the total is never
  hidden. Certified, non-certified and team maps (count, percentage and bar) sit in the expand
  panel; certified is a detail column even though its percentage is on the face, because the
  panel is the only place with its count. Tapping the body opens the player. No sort control, as
  the table has none. `e2e/mobile/player-server-cards.spec.ts` checks the cards.

## Players list

`fetchPlayers` (`/v2/players/`) and `fetchPlayersCount` (`/v2/players/count/`, search only) page
and sort server-side. The default sort is Rush Rank, ascending. `rush_rank` and `alias` sort
ascending on first click, every other field descending. A player without a rank (`rush_rank`
`null`) or with a rating of zero reads "—". Both are the values the profile hero shows. The page's
state is stored under `utbt:playersState:v2`.

- **Phone cards**: the table is tiered
  ([shared-components.md](../shared-components.md#column-tiers-and-phone-cards)). The face holds
  Rush rank, player (with the Banned badge), Rush Rating and world records; role, the medal counts and
  member since sit in the expand panel, even though the medal counts and member since are hidden
  by default on the table (`hiddenByUser`). Tapping the body opens the player. The card sort
  control offers every sortable column, on the same sort state as the header.
  `e2e/mobile/player-server-cards.spec.ts` checks the cards, and that a landscape phone keeps the
  table with the default columns instead of switching to cards for the hidden ones.

## Maps list

`MapsPage` runs in one of three data modes, chosen per render:

| Mode | When | Rows |
|---|---|---|
| browse | no search, no client-only filter or sort | `fetchMaps` + `fetchMapsCount` per page; the server sorts by name, added or difficulty |
| search | a search term | `fetchMapsFuzzy` names merged with tag matches from the metadata cache, then client filters |
| fullload | any filter other than New, or a rating / my rating / WR / PB / author / medal sort | the cached full metadata list, filtered and sorted client-side |

On mount it loads the full active-map metadata, every review, the author list and, signed in,
the viewer's best caps (`fetchBestCaps`, `/caps/capped_maps/<userId>`) into `caches`; filter
options, counters, ratings and the medal column use them in every mode. The medal column and
the capped filter run `computeMedalTier` on those best caps; the medal sort puts uncapped and
casual maps last in either direction. WR holders load lazily for the visible rows
(`fetchWorldRecordsForMaps`) and accumulate in `caches.wrHolders`. `toWRHolder` in
`maps/wrHolder.ts` keeps each holder's active title and, for a team record, its `members` in API
order; a team record's top-level `user_id` is `null` and its `alias` is the joined member names,
so never render it. `maps/WRHolderDetails.tsx` renders a holder through `PlayerInfo`: one line for
a solo record, one line per member with the split for a team record, fastest first
(`wrHolderLines`, `wrHolder.test.ts`), and nothing for a team record without `members`.
`MapsPage` builds that block once per row (`holderDetails` on the row context). On a pointer
device the WR time's tooltip shows it, and falls back to "View cap details" when the block is
empty; until the holder loads the time has no cap id, so it is plain text with no tooltip. On
touch the block renders inline under the time instead (the time keeps its plain tap tooltip), and
the WR column widens from 9rem to 15rem (`WR_TOUCH_WIDTH`) so a team line fits. A batch of holders
is never dropped when the effect re-runs mid-fetch, since the re-run skips the maps in flight.

The table is tiered ([shared-components.md](../shared-components.md#column-tiers-and-phone-cards)).
Each column declares its tier, label and sort field (`COLUMN_TIER`, `COLUMN_LABELS`,
`COLUMN_SORT_KEY`), and its content comes from `mapCell`, which both the table rows and the expand
panel render. Map, Difficulty, World Record and (signed in) Personal Best are the desktop rule's
`required` core columns (`CORE_COLUMNS` next to `REQUIRED_COLUMNS`), so mid widths drop the optional
columns first and a window too narrow for them gets cards; they stay hideable in Columns. On touch the
touch rule decides instead.

- **Card face** (a list labelled "Maps"): a small thumbnail, the favourite star, map name and New
  badge, difficulty, the WR, the WR holder block on its own right-aligned row under the WR (between
  the WR and the PB) and, signed in, the medal and PB through `CapTimeLink`. Tapping the body opens
  the map.
- **Expand panel**: Tags, Author, Added, Demos, Community Review and, signed in, Your Review.
  Demos opens the replay picker and both reviews open the reviews modal, as from the table.
- **Card sort**: the nine sortable columns (six signed out), on the same `sortBy` / `sortDir` as
  the headers.
- The thumbnail is the decorative column the touch rule may drop. Skeleton and "No maps match your
  filters." are the card list's placeholder. Columns hides while cards show; a column hidden there
  on a wide screen still shows in the panel and the card sort (`hiddenByUser`), and never pushes
  the table to cards.
- **Tutorial**: in card view the first card's panel opens when the tutorial starts, and again
  whenever another map becomes the first card, so the Demos and ratings steps spotlight the real
  buttons. The sort step spotlights the card sort control,
  found inside the table shell (`tableShellRef`), and the Columns step explains the table instead
  of pointing at a hidden button.
- Both views render from the same per-row context, so the tutorial's mock first row and the
  new-map highlight apply to either. `e2e/maps-responsive.spec.ts` checks the cards, the panel's
  modals, the card sort and the tutorial on a phone, and pins the desktop header lists at 1024,
  1280 and 1920 px. The crawl reaches Demos and the reviews through the panel (`maps/demos`,
  `maps/reviews`), and `maps:signed-in` crawls the signed-in cards.

## Shared modals

| Modal | Opened from | Rules |
|---|---|---|
| `shared/ReplayVideoModal.tsx` + `useReplayWatch` | every Watch button | `openReplay` turns a `null` video into "Replay video not available yet" and a thrown read into "Could not load this replay"; render `replay.error` in a `Modal` titled "Replay not available" beside it. Volume persists in `utbt:replayVideoVolume:v1`; Share copies `view_url ?? mp4_url`. The player plays inline (`playsInline`); fullscreen is its controls' button. `ReplayVideoState` keeps the watched `capId` and, for a team member's cap, its `teamCapId` (pass it to `openReplay` wherever a team member is watched); `ReplayVideoFooter` then shows **Compare** next to Share, linking to the team run when there is one, else to the cap. The link navigates from inside the modal, which replaces the modal's history entry. |
| `modals/ReplayPickerModal.tsx` | Maps row replay, Home Medal Hunt | Lists the map's verified solo runs, or its team runs on a team map. Resolves each row's video three at a time, visible page first. Caches every run per map for 5 minutes (`replayPickerCache.ts`, `cachedReplayRows(mapName)`). |
| `modals/WorldRecordProgressionModal.tsx` | the WR history trigger on Map Detail, World Records and the profile WR tab | `lazy()`-loaded behind `LazyModalGate`; the caller fetches `fetchWorldRecordProgression` and passes `entries`. |
| `modals/CapTimeDistributionModal.tsx` | Map Detail median tile | Certified caps only on solo maps, every team run on team maps; the x-axis ends at the tightest medal boundary that holds about 95 % of caps. |
| `modals/PlaytimeBreakdownModal.tsx` | Map Detail playtime tiles | Per-player playtime; spectator rows excluded. |
| `modals/HistoryModal.tsx` | Home | The signed-in player's own caps (`fetchSummaryCaps`, `/v2/summary/caps`). The read has no total, so it asks for one row more than the page to know whether a next page exists. Its table is tiered with every column essential, so a phone card shows every column and has no panel; the card body opens the cap and closes the modal. |
| `modals/PlayerFavoritesModal.tsx`, `PlayerReviewsModal.tsx` | profile sidebar cards | The full list behind each card's preview. |
| `modals/ReviewModal.tsx` | Map Detail, Home | Map Detail prefills it with the viewer's existing review and refetches on success. |
| `modals/MapScreenshotModal.tsx` | map hero, Maps Authored | [api.md](../api.md) |
| `modals/MapScreenshotViewer.tsx` | map hero, touch devices only | Read-only pinch-zoom viewer; see Map detail above. |

## Adding a profile tab

Reference instance: the Disallowed tab (`DisallowedCapsCard.tsx`), the smallest server-paged tab,
phone cards included.

1. **Fetcher** in `app/utils/api.ts` returning `{ total, items }` (skill: consume-api-data). If
   the tab shows a count, add the field to `UserSummaryCounts` and `normaliseUserSummaryCounts`.
2. **Tab id**: add it to `PlayerDetailTab` in `playerDetail/MainSectionTabs.tsx`.
3. **Card** `playerDetail/<Name>Card.tsx`, copied from `DisallowedCapsCard.tsx`: props
   `accessToken`, `userId`, `onMapSelect`, `tabsSlot`; render `tabsSlot` first in the header; keep
   query, sort, page and page size in `useNavState('<prefix>.<field>')` with a prefix no other
   card uses; page through `usePaginatedQuery`; render `DataTableShell` with `responsive`
   columns that declare `tier`, `label`, `sortKey` and `cell`, the core metric `required`, and
   `cards` with a face, placeholder and the header's sort (as `DisallowedCapsCard` does), then
   `PaginationBar`.
4. **Wire it**: add `{ value, label, count, hidden }` to the tab list in
   `playerDetail/playerDetailTabs.ts` in display order; if the tab can hide, add its known-empty
   fallback there the way `disallowed` and `maps` fall back to `caps`, with a case in
   `playerDetailTabs.test.ts`. In `PlayerDetailPage.tsx`, add an `activeTab === '<id>'` block
   rendering the card with
   `tabsSlot={<MainSectionTabs tabs={tabs} active={activeTab} onChange={setActiveTab} />}`.
5. **Verify**: `npm run typecheck:web` passes. In `npm run dev:web`, open `/players/<id>`, switch to
   the tab, change page, open a map and go Back: tab, page and search are restored; at 390 px the
   cards render with no horizontal scroll. Add the tab to `TABS` in
   `e2e/profile-tabs-responsive.spec.ts` with its headers, empty message, card face, panel and sort
   field, and its list read to `serveApi` and `emptyTabRead`; `npm run test:e2e -- responsive-accessibility`
   still renders `/players/1` without the error boundary. Add the tab to the `player-detail` mobile
   manifest entry (`tableTab(…)` in `e2e/mobile/manifest/player-detail.ts`), run
   `npm run docs:mobile-routes`, and `npm run test:mobile -- -g "player-detail/<id>"` passes
   ([mobile.md](../mobile.md#mobile-route-manifest)).
