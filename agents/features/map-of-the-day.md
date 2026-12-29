# Map of the Day

One map a day for everyone: the page, the Play button, the rating question, and the Map of the Day
parts of other pages. Read it before touching `app/components/pages/dailyMap/`,
`app/components/dailyMap/` or `app/utils/dailyMap*.ts`.

Elsewhere: the card's place and loading on Home in [home.md](home.md#map-of-the-day-card); the
profile and map page cards in [records.md](records.md); the bonus on the Rush pages in
[rush-rating.md](rush-rating.md#map-of-the-day-bonus); the staff section in
[admin.md](admin.md#map-of-the-day).

## Rules the client states

The server picks the map and calculates every number; the client only shows them. These are the
rules its text states to players, so change the text when the server's rules change. They sit in
`howItWorks` and `todayView` (`todayView.ts`), `ownStatus` (`dailyMapStatus.ts`) and
`dailyMapPointsText` (`dailyMap.ts`).

- A new map starts every day at 19:00 Berlin time. Only times set that day count.
- Capping the map once on a certified server is enough to be done. Any time will do.
- Every 7 days done earn a freeze, which covers one missed day. A missed hard day never breaks a
  streak, and neither does a cancelled day.
- The shared goal counts everyone who is done.
- Each day done gives Rush points, twice as many once the goal is reached, up to 100 a month.

Three rules hold wherever it shows:

- **The name is always "Map of the Day",** never an abbreviation.
- **Points only when the day has them.** `points` on a day and `bonus` on a month are null while
  days give none, and then no text mentions points.
- **The next map is a secret.** No public read names it, and the client never hints at one. A day
  that hasn't started looks exactly like a day that never was. Only the staff section shows it.

## Where the code lives

| Path | Holds |
|---|---|
| `app/components/pages/dailyMap/` | the lazy page: `DailyMapPage.tsx`, `tabs.ts`, `TodayTab`, `LeaderboardsTab`, `PastTab`, `PastDayView`; `DayCard` and `DayMarks` (also on the Home card); `RankingPanel` + `rankingLayouts.tsx`; `todayView.ts`, `monthView.ts`, `pastView.ts`, `rankings.ts` are pure (each with a `.test.ts`) |
| `app/components/dailyMap/` | what the page and Home share: `useDailyMapToday`, `useServerClock` and `dailyMapClock.ts`; the countdown, goal bar, own status and unverified mark; `PlayButton` and the lazy `DailyMapPlayModal`; `RatingPrompt` and `ratingPromptView.ts` |
| `app/utils/dailyMapApi.ts`, `app/utils/dailyMap.ts` | the types and fetchers, imported directly and not through `api.ts`; day label, countdown and points text |
| `app/utils/dailyMapPlay.ts` | who you play with, the region, the button's label and reason, and the run (`dailyMapPlay.test.ts`) |
| `app/utils/fixtures/dailyMap/`, `dailyMapFixtures.ts` | example bodies of every read, used by the unit and Playwright tests |
| `e2e/daily-map*.spec.ts`, `e2e/admin-daily-map.spec.ts` | `daily-map` (the page), `-home`, `-places` (profile, map page, Rush), `-play` (on `e2e/dailyMapPlayHarness.html`), `-review`; the staff section |

## Reads

All are `GET /v2/daily-map/…` and work signed out. Signed in, `me` is the viewer's own part. Lists
take `limit` and `offset`; a day and the leaderboards also take `search`.

| Fetcher | Path | Answers |
|---|---|---|
| `fetchDailyMapToday` | `today` | `state` (`live`, `cancelled`, `none`), `server_now`, `next_starts_at`, `day`, `top` (the first three), `previous`, and `me`: `done`, `row`, `reviewed`, `streak`, `month` |
| `fetchDailyMapDays` | `days` | the days that are over, newest first, each with its `winner` and the viewer's place |
| `fetchDailyMapDay` | `days/<YYYY-MM-DD>` | one started day and its leaderboard |
| `fetchDailyMapLeaderboard` | `leaderboards/<streak\|month\|total>` | the ranking; `month` takes `month=YYYY-MM` |
| `fetchDailyMapUser` | `users/<id>` | streak, days done, this month, wins, and how often the player's own maps were picked, without cancelled days |
| `fetchDailyMapMapDays` | `maps/<map>` | the started days of one map, without cancelled days |

A `day` holds the map (difficulty as it was that day), `starts_at`, `ends_at`, `is_new`, `hard`,
`goal` (`target`, `players`, `reached`) and `points`. A missing day answers
`daily_map_day_not_found` and a wrong or future month `daily_map_month_invalid`, as the error's
`reason`. `useMissingPlace` turns both into a message with a link back.

## Page and URL

`/map-of-the-day`, first under Leaderboards in the sidebar. Every place has its own address and
history entry, through `PlaceLink`:

| Address | Shows |
|---|---|
| `/map-of-the-day` | Today: the map, countdown, goal, own status, Play, the rating question, the rules, the leaderboard |
| `?tab=leaderboards` | Current streak |
| `?tab=leaderboards&board=month` | This month; `&month=2027-01` is an earlier one, stepped with arrows |
| `?tab=leaderboards&board=total` | All time |
| `?tab=past` | Past Maps; `&day=2027-01-04` opens that day |

- The nav params are `dailyTab`, `dailyBoard`, `dailyMonth` and `dailyDay`
  ([navigation.md](../navigation.md#routes-and-url-sync-web-build)). A malformed month or day is
  refused without a request.
- Page state is `utbt:dailyMapState:v1`: search, page and the rows-per-page preference, the only
  part that persists. `DailyMapPageCaches` keeps today, the opened day, the board and the past list.
- The lists use the Rush page's `useRushRanking`, table and paging.
- A row from an unverified time carries `UnverifiedMark`.

## The day change

`useDailyMapToday` serves the page and the Home card. It shows the cached answer at once and reads
again on every mount.

- **The PC clock is not trusted.** The offset comes from `server_now`, and the countdown and the end
  of the day run on the corrected time.
- **The new day loads by itself.** Once the countdown ends, the hook waits a random 0 to 6 s, so not
  every client asks at once, and reads again. While the old day is still served it repeats after 30
  to 36 s.
- A new `next_starts_at` counts as a new day (`newDays`), which makes the open list read again.

## Play button

`PlayButton` shows only on a live day and only on the desktop app (`capabilities.game`). On the
website it renders nothing. It uses the Play together flow of [friends.md](friends.md#play-together).

- **Play** takes a free certified server in the region with the lowest ping, switches it to the map
  and starts the game. If no ping is known and there is more than one region, the region picker
  opens instead. **Choose a region** opens it right away.
- **With someone on the map** the label is "Play with <name>", and you get your own server linked
  with theirs. `dailyMapPartner` takes only players on a certified server with this map who can be
  joined without asking (`answer: 'play'`), a mutual friend first. Someone who must be asked is
  never picked and never asked.
- **The partner is checked again** just before the game starts, for at most 4 s
  (`PARTNER_CHECK_MS`). If they left, you play alone and the dialog says so. A server that belongs
  to their group is then dropped and another one is tried.
- With your own Sync Privacy Off you play alone.
- The button is disabled while the installation and the partner are being checked, and with a
  reason below it when you are signed out or the game can't start.

## Rating question

`RatingPrompt` asks "How did you like <map>?" when the viewer is done and has not reviewed the map.
It opens the usual `ReviewModal`. Below the question it names how many reviews are missing for the
next title of the `map_critic` achievement, or nothing when that read fails or no title is left.
`ratedMaps` remembers a rating for the session, so an older answer that arrives late can't bring the
question back. A closed or failed review leaves it.

## Other places

| Where | What |
|---|---|
| Home | the card at the top ([home.md](home.md#map-of-the-day-card)) |
| Profile | a sidebar card with both streaks, maps done and wins, once the player has done a day; on Maps Authored, how often their maps were picked ([records.md](records.md#player-profile)) |
| Map page | a sidebar card with the days of this map ([records.md](records.md#map-detail)) |
| Rush, This Month, and the profile's Rush tab | the bonus ([rush-rating.md](rush-rating.md#map-of-the-day-bonus)) |
| Admin | the staff section ([admin.md](admin.md#map-of-the-day)) |
