# Home dashboard

The `home` page-view: which widgets render for whom, how the page loads, caches and
refreshes, the feed contract behind each widget and the rules they follow. Read it before
touching `app/components/pages/Home.tsx` or `app/components/pages/home/`.

Elsewhere: the Medal Hunt endpoint is in [api.md](../api.md); prediction markets behind the
closing-soon strip in [events.md](events.md); the two-up layout rule in
[web-target.md](../web-target.md); why a child's data must sit in the page's `caches` in
[state-patterns.md](../state-patterns.md); server favorites storage in [api.md](../api.md);
the Seasonal theme and its ambient layer, which runs behind every page of the app shell, not
only Home, in [styling.md](../styling.md#seasonal-theme).

## Where the code lives

| Path | Holds |
|---|---|
| `app/components/pages/Home.tsx` | the page: `HomePageCaches`, the main parallel load, Refresh, the layout, the modals, Join/Spec through `useServerJoin` |
| `home/SpotlightSection.tsx` | the section frame: title, tick colour (from `ACCENTS` in `Home.tsx`), optional "See All" `NavLink` |
| `home/YouDoorway.tsx`, `CommunityStatsRow.tsx` | top row: profile card with Change title; Players and Maps totals with online / new links |
| `home/PersonalProgressSnapshot.tsx`, `ProgressPlaceholder.tsx`, `progressGroups.ts`, `capItAllProgress.ts`, `rushProgress.ts` | Your Progress; its groups and their facts (`progressGroups.test.ts`); `capItAllTiles` and `rushTiles`, the Cap It All and Rush values from the user summary |
| `home/RushTitlesCard.tsx`, `rushTitles.ts` | the [Rush titles card](#rush-titles-card): its reads and row view (`rushTitles.test.ts`) |
| `home/AchievementProgressPreview.tsx` | the six achievements closest to their next tier |
| `home/MedalHuntCard.tsx` | Medal Hunt: client-side filters, sort and paging, hidden maps, replay picker |
| `app/utils/medalHunt.ts` | pure row normalisation; `medalHunt.fixture.json` + `medalHunt.test.ts` pin the server contract |
| `home/FavoriteServersCard.tsx` | favorite servers that are live, with ping and Join / Spec |
| `home/HottestPosterGrid.tsx`, `NewestMapsCard.tsx`, `MapsToReviewCard.tsx` | map poster grid and map lists |
| `home/LatestRecordsCard.tsx`, `RecentCapsCard.tsx` | tiered `DataTable` widgets ([shared-components.md](../shared-components.md#column-tiers-and-phone-cards)): every column is essential, so a phone card shows them all and has no panel; tapping the card body opens the cap, as a row click does |
| `home/news/` | `NewsCard`, `ArticleCard`, `CategoryChip`; also used by the News pages and Admin → News |
| `home/DailyMapCard.tsx`, `dailyMapCardView.ts` | the [Map of the Day card](#map-of-the-day-card), lazy; its pure view (`dailyMapCard.test.ts`) |
| `home/ClosingSoonBanner.tsx` | the "Predictions closing" strip, lazy |
| `app/components/recap/RecapBanner.tsx` | the [Recap banner](#recap-banner), lazy through `recapEntryPoints.ts` |
| `home/SeasonalThemeNotice.tsx`, `seasonalNoticeStorage.ts` | the one-time [new-theme notice](#new-theme-notice); its key, dismissal and visibility rule |
| `e2e/seasonal-notice.spec.ts` | Playwright: the notice shows on Classic, "Try it" and × retire it across a reload, picking Seasonal retires it, never on a saved Seasonal, 360 px fit and 44 px targets |
| `e2e/home-freshness.spec.ts` | Playwright: the News New pill, a reviewed map leaving Maps to Review, the step back from an emptied page, the silent revisit of cached reviews and counts |
| `e2e/rush-home.spec.ts` | Playwright: the Rush tiles and the Rush titles card |

## What renders for whom

Above both branches, signed in or out and on both targets: signed out, first the "Make UTBT yours"
sign-in strip; then the [Map of the Day card](#map-of-the-day-card), then the one-time
[new-theme notice](#new-theme-notice) while it is live, and the
[Recap banner](#recap-banner) while a Recap year is featured (below the closing-soon strip when
both show).

Signed in, top to bottom, two widgets per row:

1. Closing-soon strip (only while a market closes soon)
2. You doorway · community stats
3. Latest News (only when there is news) · Your Favorite Servers
4. Your Progress · Achievement Progress
5. Medal Hunt · Hottest Maps
6. Newest Maps · Maps to Review
7. Latest World Records · Your Latest Caps
8. [Rush titles](#rush-titles-card), full width (only once there is something to show)

Signed out on the web, below those: the community stats, then
`anonymousSections` (Latest News when present, Your Favorite Servers as a sign-in prompt,
Hottest Maps, Newest Maps, Latest World Records), two-up with the last one widened when the
count is odd, then the Rush titles card. On desktop (no `capabilities.anonymousBrowse`) a signed-out Home shows only a
log-in message.

Personal widgets live only in the signed-in branch and take `userProfile.accessToken`.

## Loading, caching, refresh

- `HomePageCaches` and `DEFAULT_HOME_CACHES` live in `Home.tsx` (Home is eager, so no
  `.types.ts` file is needed) and are one singleton in `Main.tsx`.
- **One main load.** `loadData` runs `fetchSummary`, `fetchHotMaps`, `fetchNews`,
  `fetchNewsCategories`, `fetchGatewayServers` and `fetchUserSummary` in one `Promise.all`.
  Only `fetchSummary` can fail the page, and only when nothing is cached (full-page error with
  Try Again). Every other feed has a `.catch` to an empty value, so it degrades its own widget.
- **Cached data renders at once and the main load runs anyway** (stale-while-revalidate).
- **Self-fetching widgets keep their data in `caches`**: Medal Hunt rows (`medalHunt`), the
  community counts (`mapsCount`, `playersCount`), the first Maps to Review page
  (`pendingReviews`), the Rush titles (`rushTitles`) and today's Map of the Day (`dailyMap`). Medal Hunt, the counts, Maps to Review
  and the Rush titles render what is cached at once and refetch in the background on every mount and every `refreshKey` bump, without a
  skeleton or spinner over the shown data. A failed count refetch keeps the cached count.
- **Not cached**: the closing-soon strip (refetched each mount), Maps to Review pages after
  the first, and Medal Hunt's filters, sort and page (component state, reset on every visit).
- **Achievement Progress reads `achievementsCaches`** from `Main.tsx`, shared with the
  Achievements page through the single-flight `ensureAchievements`: fetched once per sign-in,
  forced by Refresh.
- **Refresh** is throttled by `useRefreshCooldown` (3 s). It nulls `medalHunt`, `mapsCount`,
  `playersCount` and `pendingReviews`, reruns `loadData`, forces achievements, and bumps
  `refreshKey` / `reviewsRefreshKey`, which children watch. It leaves `rushTitles` and `dailyMap` in
  place: those cards keep showing while `refreshKey` makes them read again.
- A submitted review (`handleReviewed`, from Maps to Review and from the Map of the Day card) reruns `loadData` and bumps
  `reviewsRefreshKey`; `MapsToReviewCard` refetches its current page, so the reviewed map
  leaves the list without Refresh. A page left empty by the refetch steps back to the last
  page.

## Feed contract

- `GET /v2/summary/` (`fetchSummary`) is the main feed.
  - **`achievements` is the viewer's recent caps** (Your Latest Caps), not achievements. A
    team cap carries `isTeam` and `teamCapId`: open it with `openTeamCap(teamCapId)`, a solo
    cap with `openCap(id)`.
  - **`recentWorldRecords`**: a row with a non-empty `members` is a team record and its `id`
    is the team cap id (`openTeamCap`). The table cell renders the members with
    `TeamAvatarStack`, and the phone card face lists them by name with `TeamHolders`.
  - `global.newMaps` is the "(n new)" count that opens Maps with `mapsNewOnly`.
- `GET /v2/summary/hot_maps` (`fetchHotMaps`) → `HotMap[]` with `ingameSeconds` and
  `spectateSeconds`; the grid shows the first six.
- `GET /v2/summary/pending_reviews?limit&offset` (`fetchPendingReviews`) →
  `{ total, items }`, paged by the server, five per page on Home.
- `GET /v2/summary/user/<id>` (`fetchUserSummary`) → `medals`, `counts`, `capItAll` and `rush`
  for Your Progress, and the doorway's WR pill.
- `GET /v2/rush/winners` (`fetchRushWinners`, `limit: 1`) → the current title `holders` and the
  `provisional` winners of an ended, not yet awarded period. With provisional winners the card
  also reads that period (`fetchRushPeriod`) for its `awards_at`
  ([rush-rating.md](rush-rating.md#periods-and-awards)).
- `GET /v2/daily-map/today` (`fetchDailyMapToday`): [map-of-the-day.md](map-of-the-day.md#reads).
- `capItAll` and Medal Hunt: [api.md](../api.md). Upcoming prediction markets:
  [events.md](events.md).

## Widget rules

### Map of the Day card

The day's map with its countdown, shared goal, the viewer's own status, Play, the rating question,
the first three and a link to the full leaderboard. It shares `DayCard` and `useDailyMapToday` with
the page ([map-of-the-day.md](map-of-the-day.md)), so the new day replaces the old one without a
click.

- **Streak warning.** A signed-in viewer who hasn't capped the map, has a streak and no freeze left reads that
  it ends unless they cap the map. Not on a hard or cancelled day, and not once the day is over.
- **Without a map** the section counts down to the next one (`NextMapCard`, shared with the page).
- **No card and no gap** when the first read or the chunk fails. A cached
  card stays when a later read fails.
- **The page never moves under the reader.** `caches.dailyMap` is `undefined` until the first answer
  and `null` for "no card". On a first visit Home keeps its skeleton until that answer is in; a
  return visit shows the cached page at once. `DAILY_MAP_SPACE` reserves the height of the card,
  signed in and signed out: adjust it when the card's content changes. A signed-in viewer who
  returns before the first answer gets `signedInUnanswered`, with room for the rating question and,
  on desktop, Play, because either can still appear. That visit keeps the room even when the answer
  brings no question; every other visit reserves none for it.
- `e2e/daily-map-home.spec.ts` checks the content, the warning, that nothing moves, and the day
  change.

### Your Progress

Three groups with three facts each (`progressGroups`), all from `fetchUserSummary`, so they load and
refresh with the main load: Rush (Rank, Rating, World Records), Cap It All (Rank, Unique Maps,
Uncapped Maps) and Activity (Certified Caps, Team Maps, Playtime). The first two headings link to
their pages. Keep three short labels per group, so the rows stay aligned. The block is its own lazy
chunk; `ProgressPlaceholder` has the rows' height, so change both together.

The Rush Rank and Rating read the summary's `rush` through `rushTiles`
(`rushProgress.ts`): a `rank` of `null` reads "Unranked", a rating of zero reads "—", and a
summary without `rush` shows both as `—` with "Currently unavailable".

The Cap It All Rank and Team Maps read the summary's `capItAll` through
`capItAllTiles` (`capItAllProgress.ts`): a `rank` of `null` reads "Unranked", and a summary
whose `capItAll` is missing or malformed (`null` after `fetchUserSummary`) shows both as `—`
with "Currently unavailable", never a made-up zero or rank. `capItAllProgress.test.ts` feeds
the ranked, unranked, rankless and missing responses in `capItAllProgress.fixture.json`
through `fetchUserSummary`.

### Rush titles card

A "Rush" section, last on Home, signed in or out, loaded as its own lazy chunk. It
has one tile per title (Rusher of the Month, Rising Rusher, Rusher of the Year) with the period,
the player and the rating or rating gained, and a Past Winners link to
`/rush-rating?tab=winners`.

- A provisional winner replaces the holder of the same title and carries a "Provisional" chip;
  under the tiles, "The titles are awarded on …" gives the time in the viewer's time zone.
- It renders nothing until there is a holder or a provisional winner, so it leaves no gap, and it
  has no loading or error state: a failed read keeps what is cached.

### Achievement Progress

Drops maxed and tierless rows and event achievements that can no longer be won or are awarded
at the end ([events.md](events.md)), sorts by `percent_to_next` and shows six. Team
achievements carry a Team chip.

### Medal Hunt

- Medal and improvement-window filters, sort (default: most recently lost world record
  first), and a page size of 4, 6 or 8 chosen from the card width and window height, all
  client-side.
- Hiding a map writes `utbt:homeMedalHuntHidden:v1:<userId>` with `setSynced` from
  `app/utils/userState.ts`, so it follows the account; the card subscribes, so a change from
  another device applies live. Key rules: [state-patterns.md](../state-patterns.md).
- A failed fetch with no cached rows shows the empty state; with cached rows it keeps them.
- The replay picker (`ReplayPickerModal`) is `lazy()` but always mounted inside
  `<Suspense fallback={null}>`, so open and close and its nested demo download dialog
  behave as before while the picker and that dialog stay out of the web entry.

### Favorite servers

- Lists only favorites present in the live gateway server list; when none is,
  it says so instead of listing offline entries.
- Ping runs once per unique IP over IPC when `capabilities.ping`. Join and Spec render only
  with `capabilities.game` and enable on `installationStatus === 'valid'` (Join also needs a
  free slot).
- Join and Spec call `useServerJoin`, the same hook the server browser uses; Home shows its
  notice (a launch error) in a modal. The behaviour is in
  [game.md](game.md).
- `Main.tsx` renders Home from both `case 'home'` and the `default` case; both pass
  `installationStatus` and `newsSeenIso`, so keep their props in step.

### News

`NewsCard` shows the five newest, sized to show two and scroll. An article gets the New pill
when `publishedAt > newSince`. `newSince` is `newsSeenIso`, the viewer's server-side news
seen marker (`badgeSeen['news']` in `Main.tsx`); signed out there is no marker and no pill.

### Closing-soon strip

`fetchUpcomingPredictions({ limit: 4, withinHours: 3 })`, signed in only. It is a strip, not a
section, and renders nothing when no market is open, so it leaves no hole on most days. The
countdown turns amber inside 30 minutes; each entry links to the event's Predictions tab.
Market and locking rules: [events.md](events.md).

### Recap banner

`RecapBanner` is a full-width brand card in the banner slot, after the closing-soon strip
(`recapBanner.css`: the Recap brand gradient, a navy circle, a gold ring, grain, and the year in
Barlow on the right). It shows the title and line from `recapEntryCopy` ("Your <year> UTBT Recap is
here" when the viewer has a recap that year, the community wording otherwise), one solid call to
action `NavLink` to the `recap` chooser with `source: 'banner'` (the same landing as the sidebar item),
and a 44 px dismiss ×. It is signed-in or signed-out alike, and stacks below 640 px.

- `Home.tsx` reads `useRecapStatus()` and mounts it lazily (inside `Suspense fallback={null}`)
  only while `status.featured` is set, so before release Home loads nothing for it. The banner
  and the popup host share the `recapEntryPoints` chunk.
- It renders `null` with no featured year or once the year is in `utbt:recapBannerDismissed:v1`
  (synced; [state-patterns.md](../state-patterns.md#localstorage)). It reads the key through
  `useSyncExternalStore`, so a dismissal synced from another device hides it.
- It does not wait for `userStateSettled()`: on a fresh device a banner dismissed elsewhere can
  show until the synced state arrives, then hides, as the closing-soon strip's read-then-render
  does.
- The whole feature: [recap.md](recap.md#entry-points-and-sources).

### New-theme notice

`SeasonalThemeNotice` is a one-line card under the Map of the Day card, above the closing-soon strip:
a Sparkles icon, "New: Seasonal theme · Follows the seasons and holidays where you are.", a
"Try it" button and a ×, both 44 px, in the inline notice style with theme tokens only and no
animation ([styling.md](../styling.md#seasonal-theme)).

- **When it shows** (`seasonalNoticeVisible`): the `seasonal` entry in `THEMES` carries `new`,
  Seasonal is not the saved theme, and `utbt:seasonalNotice:v1` is unset. It reads no profile,
  so it shows signed in and signed out.
- **Retiring it.** "Try it" writes the key and dispatches `open-settings` with
  `section: 'launcher-appearance'`, which opens Settings → Appearance (on a phone, straight on
  the panel). The × writes the key, and so does picking Seasonal in Settings. While Seasonal is
  the saved theme it renders nothing and writes the key, so a Seasonal picked on another device
  retires it here too.
- **The key** is device-local, never synced: the JSON-encoded ISO time of the dismissal, read and
  written only through `seasonalNoticeStorage.ts`, which guards every access; a blocked or wrongly
  shaped value counts as not dismissed.
- **It retires with the marker.** Removing `new` from the `seasonal` entry hides it for everyone,
  with no other edit; `seasonalNoticeStorage.test.ts` covers that rule.
- `Home.tsx` mounts it lazily inside `Suspense fallback={null}` (Home is in the entry chunk), so
  a failed load renders nothing, and when it goes it leaves no hole in the page's `space-y-6`.
- The Playwright storage state and the mobile fixture refresh preset the key as dismissed, so no
  other spec or screenshot sees it; `e2e/seasonal-notice.spec.ts` clears it once per tab.

### Community stats

Players total (`fetchPlayersCount`) with "online" summed from the gateway servers'
`player_count`; Maps total (`fetchMapsCount`) with the new-maps count. A failed count with
nothing cached stays a skeleton.

## Layout rules

- Every section is a `SpotlightSection` with its tick colour in `ACCENTS`. Give "See All" an
  `actionView` so it renders as a real link on the web.
- Pair sections two-up (`lg:col-span-6`) and widen a section to `lg:col-span-12` when its
  partner is conditional ([web-target.md](../web-target.md)).
- Each widget draws its own loading and empty states inside the card shell
  (`bg-card/30 border border-hairline/5 rounded-xl`, an icon and one line). Only the strips in the
  banner slot (closing-soon, the Recap banner, the new-theme notice), the Rush titles card and the Map of
  the Day card return `null`.
- Bound each widget's height so paired sections stay level: lists cap at five rows, Medal Hunt
  and Maps to Review page, News shows two and scrolls, Favorite servers scrolls past a max
  height, Achievement Progress scrolls below `sm`.
- Latest World Records and Your Latest Caps are `DataTableShell` tables with tiered
  `responsive` columns and `cards`; keep their time labels on one line (`whitespace-nowrap`).

## Adding a Home widget

Widgets are added one at a time (Your Progress and Achievement Progress, Medal Hunt,
Favorite Servers, the Cap It All tiles). Steps, from how those landed:

1. **Component**: `app/components/pages/home/<Name>Card.tsx`. If its data comes from the main
   load, keep it presentational (copy `NewestMapsCard`). If it has its own endpoint, it fetches
   for itself with a cached slice (copy the `rows` / `onRowsLoaded` / `refreshKey` fetch effect
   in `MedalHuntCard`).
2. **Fetcher** in `app/utils/api.ts` (skill: consume-api-data). Data every visitor needs goes
   into `loadData`'s `Promise.all` with a `.catch` fallback, so it can never fail Home.
3. **Cache**: add the slice to `HomePageCaches` and `DEFAULT_HOME_CACHES`, and write it
   through an `on<Name>Loaded` callback wrapped in `useCallback` (the child's fetch effect
   depends on it). Store the owner's id with per-user data. Render the cached value and
   refetch on mount anyway.
4. **Refresh**: clear the slice in the `useRegisterPageRefresh` handler and pass
   `refreshKey` to the widget.
5. **Place it**: wrap it in `SpotlightSection` with a new `ACCENTS` entry, in a two-up row.
   A public widget becomes a `render<Name>Section(span)` used in both branches and added to
   `anonymousSections`; a personal one goes only in the signed-in branch.
6. **States**: loading and empty states inside the card shell; bounded height.
7. **Verify**: `npm run typecheck:web` and `npm test` pass; in `npm run dev:web` the widget
   renders signed out and signed in at 390 px and 1920 px with no horizontal scroll; and
   `npx playwright test e2e/responsive-accessibility.spec.ts` passes (it renders `/` against a
   mocked API), and so does `npm run test:mobile -- -g "home"`, whose crawl covers the
   signed-out `home` and the `home:signed-in` entries ([mobile.md](../mobile.md#mobile-suite)).
