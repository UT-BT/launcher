# Rush Rating

The player ranking: the Rush Rating page, the reads behind everything the client shows of it, and
the two popups a title win opens. Read it before touching `app/components/pages/rushRating/`,
`app/components/rushTitles/` or `app/utils/rushApi.ts`.

Elsewhere: the map, cap, profile and Players pages in [records.md](records.md); the Home tiles and
titles card in [home.md](home.md); the ban category that removes titles in [admin.md](admin.md).

## Rules the client states

The server calculates every number; the client only shows them. These are the rules its text
states to players, so change the text when the server's rules change.

- Each certified time earns points for its place on the map, and maps with more players pay more.
- Points halve every year. A faster time restarts the clock.
- Rush Rating counts a player's best 250 maps.
- Rusher of the Month: the highest rating from the best 15 maps with a time set in the month.
- Rising Rusher of the Month: the most rating gained in the month; the Rusher of the Month sits out.
- Rusher of the Year: the highest rating from the best 250 maps with a time set in the year.

Players read "Rating" everywhere. The API's field for a month or a year is `score`; no text shows that word.

Periods are UTC months and years. The first are January 2027 and 2027, and nothing is shown for an
earlier one.

## Where the code lives

| Path | Holds |
|---|---|
| `app/components/pages/rushRating/` | the lazy page: `RushRatingPage.tsx` and `tabs.ts`, one file per tab, `RushRankingPanel` + `RushRankingTable`, `PeriodFrame` + `PeriodRace`, `raceSlots.ts` (the rows both races of a month share); `useRushList`, `useRushRanking`, `useRushRefresh`; `rankingView.ts`, `periodView.ts`, `periodRanking.ts`, `listState.ts`, `provisionalResult.ts` are pure (each with a `.test.ts`) |
| `app/utils/rushApi.ts`, `app/utils/rush.ts` | the fetchers, which load lazily and are re-exported by `api.ts`; `formatRush` (whole numbers, "—" for none) and the title names |
| `app/components/celebration/` | the [year celebration](#rusher-of-the-year): `rushYear.ts`, `RushYearCelebration.tsx`, `CelebrationHost.tsx` |
| `app/components/rushTitles/` | the [wear-your-title prompt](#wearing-a-title) and `dialogTurn.ts`, which keeps the popups apart |
| `app/utils/fixtures/rushRating/` | example bodies of every read, used by the unit and Playwright tests |
| `e2e/rush-*.spec.ts` | `rush-rating` (the page), `rush-points`, `rush-profile`, `rush-players`, `rush-home`, `rush-title-prompt`, `rush-year-celebration` |

## Reads

All are `GET /v2/rush/…` and work signed out. Signed in, ranking reads add `me`, the viewer's own
row. Lists take `limit` and `offset`; rankings also take `search`.

| Fetcher | Path | Answers |
|---|---|---|
| `fetchRushRatings` | `ratings` | `{ calculated_at, total, rows, me }`, rows with `rank`, `rating`, `maps_counted`, `to_next` (points to the next rank), `rank_change` (places gained in 30 days; null without an earlier rank, and then nothing shows), `firsts` and `podiums` |
| `fetchRushPeriod` | `periods/<key>` | a period (`key`, `kind`, `state`, `starts_at`, `ends_at`, `awards_at`) and its ranking; `<key>` is `current-month`, `current-year`, `2027-01` or `2027`; `race=rising` is the month's rating-gained ranking; a month's score rows can carry `bonus` |
| `fetchRushWinners` | `winners` | `holders` of the titles now, `provisional` winners, and past `periods` with their `total` |
| `fetchRushUser` | `users/<id>` | rating, rank, this month (with `bonus`) and year, `trophies`, `held_titles` |
| `fetchRushUserMaps` | `users/<id>/maps` | the maps that count, with place, points at the place and points now |
| `fetchRushUserHistory` | `users/<id>/history` | `days` of rating and rank |
| `fetchRushMapPoints` | `maps/<map>` | every player's place and points on one map |

A period the server has no ranking for answers `rush_period_not_found` as the error's `reason`.
`calculated_at: null` with no rows means no ranking has been calculated yet.

Other reads carry Rush fields too: `rush` on the player summary and on a cap detail, `rush_rank`
and `rush_rating` on Players rows.

## Periods and awards

A period is `open`, then `provisional` once it has ended, then `final` once its titles are awarded.
The page counts down to the end while open, shows a likely winner and the award time while provisional, and
the winner once final. Times show in the viewer's time zone.

## Map of the Day bonus

A player can earn up to 100 points a month from the
[Map of the Day](map-of-the-day.md). They are already inside `score`; `bonus` on a month's rows and
on a player's month says how many they are. The client shows them as a number of their own
(`formatRushBonus`) and never adds them up itself.

- This Month shows "+100 bonus" next to the maps counted: on the podium, in the table and on the
  phone card. The rule line then reads "Best 15 maps, plus up to 100 Map of the Day points."
- A bonus of 0, or an answer without `bonus`, shows nothing at all.
- The rule line stays once a bonus was seen for a period (`caches.bonusPeriod`), so a search for a
  player without one doesn't hide it.
- The profile's Rush tab gives the month a "Map of the Day" figure. The tab also shows for a player
  who has nothing but a bonus this month.
- The year and Rush Rating have no bonus.

## Page and URL

`/rush-rating`, "Rush", under Leaderboards in the sidebar, after Map of the Day. Tabs: Overall, This Month, This Year, Past
Winners, as `?tab=month|year|winners`. On the month and year tabs `?period=2027-01` or
`?period=2027` picks an earlier one; the running period has no parameter, and arrows step between
them. A period before the first one is refused without a request.

- Page state is `utbt:rushRatingState:v1`: one search, one page per list (the month tab has two, its
  Rusher and Rising lists), and one rows-per-page preference, the only part that persists. A new
  search or number of rows starts both lists at page 1 (`listState.ts`).
- **The two races of a month line up.** From `xl` each race is a subgrid (`RACE_COLUMN_BESIDE`), so
  heading, winner, podium, own row, table and paging share their rows, and a part that only one race
  has can't push the other one down. Whatever you add to a race needs a slot in `RACE_SLOTS`, and
  one line of text more on one side needs its counterpart on the other. When the viewer's row is
  shown for one race, the other shows it too, or says that there is none. Search and "Updated" stand
  once above both.
- Tables follow the Players page: `PlayerInfo size="md"`, 64 px rows, plain text-sm numbers, centred
  columns; a phone card uses `size="sm"`. The Map of the Day lists use the same table.
- The first three stand on a podium (`RushPodium`) on page 1 without a search; the table starts at
  rank 4 there. A search or a later page lists everyone in the table.
- Overall also shows the leader of every running title race (`TitleRacesRow`, kept in
  `caches.races`), and marks the players who hold a title now (`HeldTitles`, `caches.holders`).
- `kindLook.ts` holds the one icon and colour of each title and of places 1 to 3. The profile
  uses them too. Its gradients live in `kindLook.css`, which loads with the page: the first
  download has no room for them.
- On a profile the header carries one Rush tile in its stats row, which opens the Rush tab; the
  30-day change, 1st places, periods and trophies stay in the tab.
- `RUSH_COUNTED_MAPS` in `app/utils/rush.ts` is the number of maps that count per period.
- When the viewer's row is not on the shown page it sits above the table, with the points to the
  next rank on Overall.
- On the running month and year, a line names the likely winner of an ended period that is still
  provisional, with a link to it (`ProvisionalResultLine`). The winner is kept in the page's
  `caches.likelyWinners`, so the line shows at once on a return visit.
- Refresh reads again behind the shown rows.

## Rusher of the Year

`CelebrationHost` shows the champions celebration first and then, once no other dialog has been
open for 1.5 s, a full-screen celebration of the newest Rusher of the Year, with the months they
held a monthly title that year. It shows to every visitor, signed in or not, for 14 days from
`awarded_at`, once: `rush-<year>` joins `utbt:celebrationsSeen:v1`.

## Wearing a title

`RushTitlePromptHost` (signed in) asks a winner whether to wear the title they won:
`held_titles` that are not `selected` and not yet answered, rarest first. **Wear it** sends the
usual title assignment; **Not now** and × answer too. Answers are stored as `month:2027-01` /
`year:2027` under the synced key `utbt:rushTitlesAsked:v1`, so a second device does not ask again.
It waits for synced state and for 1.5 s with no other dialog, and yields to the year celebration.

Automated browsers (`navigator.webdriver`) see neither popup, so a spec that needs one turns the
flag off, as the champions celebration spec does.
