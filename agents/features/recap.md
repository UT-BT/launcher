# UTBT Recap

A yearly story for every player: a full-window, slide-by-slide look back at their year on UTBT,
plus a community story for everyone else. It runs on both targets. Read this before touching
`app/components/pages/recap/`, `app/components/recap/` or `app/components/pages/admin/recap/`.

Elsewhere: the routes and the overlay in [navigation.md](../navigation.md); the fetchers and the
lazy-chunk writes in [api.md](../api.md); the synced seen keys in [state-patterns.md](../state-patterns.md);
the palettes in [styling.md](../styling.md#story-palettes-recap); SEO and the bundle note in
[web-target.md](../web-target.md); the Home banner in [home.md](home.md); the privacy row in
[the settings README](../../app/components/pages/settings/README.md#where-panels-store-things); the specs and
fixtures in [testing.md](../testing.md#recap-specs-and-fixtures).

## Where the code lives

| Path | Holds |
|---|---|
| `app/components/recap/` | the eager, small part: `RecapStatusProvider`, the entry points (banner, popup host and popup, profile chip), the seen keys, the lazy-only `profileRecap.ts` calls |
| `app/components/recap/tracker/` | the view tracker: pure `trackerView.ts`, the timed `trackerSession.ts`, `trackerApi.ts` (the writes), `useStoryTracker.ts` |
| `app/components/pages/recap/` | the lazy story chunk: `RecapPage.tsx`, `storyRoute.ts`, `storyLoad.ts`, `storyView.ts`, `storyTypes.ts`, `storyFormat.ts`, `jokes.ts`, `slides.tsx`, `useStoryLayout.ts`, `storyContextFixture.ts` |
| `pages/recap/player/` | `StoryPlayer`, pure `playbackView.ts`, progress bars, pause button, `useStoryControls.ts` (keys, gestures, visibility) |
| `pages/recap/visual/` | the visual system: `StoryBackdrop`, `SlideFrame`, `FactTiles`, `SectionLabel`, `DisplayNumber`, `motion.ts`, `palettes.ts`, `story.css` |
| `pages/recap/chapters/` | four files per slide key: `<key>View.ts` (+ test), `<key>Jokes.ts`, `<Key>Slide.tsx`, plus each slide's lazy CSS and the summary's `summaryCard.ts` |
| `pages/recap/community/` | the community story: `communityStoryView.ts` (+ test), `communityJokes.ts`, one component per community slide, `community.css` |
| `pages/recap/badges/` | the ten player-type badge SVGs and `badges.ts`; `scripts/export-badges.mjs --out <dir>` renders them to 512×512 transparent PNGs for the link previews |
| `app/components/pages/admin/recap/` | the owner page (lazy): `RecapAdminPage.tsx`, pure `recapAdminView.ts`, `recapAdminApi.ts` |
| `app/utils/api.ts` | the payload types (`PlayerRecap`, `CommunityRecap`, `RecapStatus`, `RecapAnalytics`, `SlideKey`, `ViewSource`, …) and the status and story reads |
| `app/utils/fixtures/recap/`, `recapFixtures.ts` | the synthetic payload set ([Fixtures](#fixtures)) |

## The server decides

`GET /recap/status` is the only switch; the launcher has no remote config. It answers
`{ status: RecapStatus }`: `live`, the live `years`, `featured` (`{year, until}` or `null`), `owner` and
`me` (`{years, hidden, time_zone}` for a signed-in viewer, else `null`). Before a year is released the
route answers 404 for everyone but the owner, and the launcher then renders nothing anywhere.

- **One read per session.** `RecapStatusProvider` (mounted in `Main.tsx` around the shell) reads it once
  per signed-in user through a module-level single flight, so StrictMode and every consumer share one
  request. `useRecapStatus()` returns `{status, settled, setMeHidden}`. A 404 or any error is `null`
  ("nothing live"). `settled` is true only once the read for the current user has landed; until then the
  previous user's status stays on screen. `setMeHidden` updates the shared copy after a hide write.
- **`owner`** is the `status.owner` flag the client receives. It shows every entry point and the owner page
  before release, so the owner previews the launch as players will see it.

## Entry points and sources

Every entry point passes a `ViewSource` in the navigation params (`source`), which the tracker records.
Nothing appears while `status` is `null`.

| Entry | Shows while | Opens | Source |
|---|---|---|---|
| Sidebar item "Recap" (`Gift`) | `status.featured` is set | `recap` | `sidebar` |
| Home banner | `featured`, until dismissed | `recap` (the chooser) | `banner` |
| One-time popup | `featured`, once per account | `recap` (the chooser) | `popup` |
| Profile chip "Recap" | `status.live` and `GET /recap/users/<id>` lists years | `recap-player`, newest year | `profile` |
| Summary year switcher | the recap has other years | `recap-player` / `recap-year` | `switcher` |
| A link or typed URL | always | as the path says | `self` for your own recap, else `link` |

- **Sidebar.** `buildNavSections(userProfile, featuredYear)` appends the item to the Main section; it is the
  first server-gated nav item ([navigation.md](../navigation.md#the-sidebar-registry)). The bottom tabs
  read `BASE_NAV_SECTIONS` and never show it.
- **Banner and popup** share copy from `recapEntryCopy.ts`: "Your <year> UTBT Recap is here" when
  `status.me.years` holds the featured year, the community wording otherwise. Both live in the
  `recapEntryPoints` chunk, lazy-imported by `Home.tsx` (only while `featured`) and by `Main.tsx`. The
  banner is a full-width brand card (`recapBanner.css`: the brand gradient, a navy circle, a gold ring,
  grain, the year in Barlow) with one solid call to action; on narrow screens it stacks.
- **The popup is armed like the champions popup** ([events.md](events.md#champions-celebration)):
  `RecapPopupHost` mounts inside the same delayed `Suspense` as `CelebrationHost`, skips
  `isAutomatedBrowser()`, waits for the status to settle and for `userStateSettled()` (at most 4 s), then
  checks and writes `utbt:recapPopupSeen:v1` before showing a `Modal`. When the first page of the session
  is the story itself, the year is marked seen and no popup shows. Nothing coordinates it with the
  champions popup: if both are due they stack. The
  [Rusher of the Year celebration](rush-rating.md#rusher-of-the-year) waits for it to close.
- **Banner dismissal** writes `utbt:recapBannerDismissed:v1`; the banner subscribes to the key, so a
  dismissal on another device hides it once synced state arrives.
- **Profile chip** (`RecapProfileChip.tsx`, in `HeroSection`'s pill row): it asks for years only after a
  settled, live status, so a profile sends no recap request before release. It lists every year newest
  first and opens the newest.

## The page and the overlay

`recap`, `recap-year` and `recap-player` all render the lazy `RecapPage`, keyed per entry.

- **Full window.** A portaled `fixed inset-0 z-50` overlay (`data-recap-story`, `data-modal-backdrop`)
  around a `role="dialog"` panel, with `useModalBehaviour(panelRef, true)` and no `onEscape`, so it takes
  no overlay-history entry: it is a real route and browser Back leaves it. It stays inside `Main`, so auth,
  navigation and the user profile keep working, and it covers the rail, the mobile top bar and the bottom
  tabs. Close calls `back()` when there is history, otherwise `navigate('home')`.
- **Route resolution** is pure (`storyRoute.ts::resolveStoryTarget`): wait while the status is unsettled;
  Home when nothing is live or the year is not live; `/recap` is the chooser (`choose` target) for the
  newest live year; `/recap/<year>` opens the signed-in player's own recap when `status.me.years` has the
  year, else the community story, and always the community story with the nav param `community: true`;
  `/recap/<year>/<id>` opens that player's story.
- **The chooser** (`RecapChooser.tsx`, `chooser.css`) is the landing for `/recap`, the sidebar, the banner
  and the popup (and the link to post on Discord). Two cards: "Your Recap" (opens `recap-player` for the
  signed-in id, keeping the entry `source`; disabled with "Log In to See Yours" when anonymous, or "No Recap
  This Year" when `status.me` has no such year) and "The Community's Recap" (`recap-year` with
  `community: true`). Closing a story goes back to the chooser.
- **The load step** (`storyLoad.ts::loadStory`): a player 404 falls back to the community story with one
  neutral line, `NO_RECAP_LINE` ("There's no Recap to show here."), that never says why. `community.css`
  places that line at the bottom edge and shows it on the first slide only.
- **The tab title** is "UTBT Recap <year>", refined to "<alias>'s UTBT Recap <year>" once a player story
  loads.

## The story engine

`storyView.ts` is the test seam. Slide components render only what it returns.

- `buildStory(recap: PlayerRecap, ctx: StoryContext): StorySlide[]` runs every chapter view in order
  (intro, opening, time, clock, maps, runs, records, nemesis, crew, rival, cup, clan, mapper, archetype,
  note), drops the `null`s, appends the summary, and cuts the tiles to `MAX_TILES[ctx.layout]` (4 in
  landscape, 2 in portrait).
- `buildCommunityStory(recap: CommunityRecap, ctx)` does the same over `communityStory()`.
- **`StoryContext`**: `viewer` (`self` / `other` / `anonymous`), `hasOwnRecap`, `today` (the viewer's local
  ISO date), `newestLiveYear`, `layout`, `reducedMotion`, `web`. `RecapPage` builds it;
  `storyContextFixture.ts::storyContext(overrides)` gives tests a fixed one (today 2026-12-20).
- **`StorySlide`**: `key`, `palette`, `durationMs` (`null` never auto-advances), `label`, `lede` (text parts,
  some marked `playtime` / `caps` / `records` / `accent`), `main` (the chapter's own `<Key>Main`), `tiles`
  (`{label, value, tone?}` in priority order) and `joke` (`string | null`).
- **Chapter views** (`chapters/<key>View.ts`) export `<key>Slide(recap, ctx)` and `type <Key>Main`. A
  chapter missing from the payload, or without its headline value, returns `null` and the slide drops out.
  Each view lists its tile candidates in priority order and skips absent ones, never showing an empty tile.
  `FactTile` has no sub-line, so a value carries its extra facts after " · " ("47 caps · Sep 12 · <map>").
- **Durations** are `DEFAULT_DURATION_MS` (20 s); dense slides (records, the player cup, clan, the community
  new maps, cup and fame) use `DENSE_DURATION_MS` (28 s). The intro and both summaries are `null`.
- **The intro rule.** The gift-box intro shows only in December of the viewer's local calendar
  (`ctx.today`) and only for the newest live year (`introView.ts::isIntroDay`). The community story keeps a
  local copy of the rule, pinned to the original by a parity test.
- **Dates.** Served dates are ISO dates in the player's zone and are formatted as dates; served instants
  are formatted in `recap.time_zone.name`, so every viewer sees the player's zone, and the clock slide
  names it.
- **Jokes** (`jokes.ts::pickJoke(table, data)`): each slide has a table of `(condition, line)` pairs tried in
  order, so a slide shows at most one line. Lines are built from the payload's own numbers, never rank the
  player against others, never mention bans or quits, and never name a player in a bad light beyond records
  lost to a rival. Every table has a "no line" case in its tests.
- **Formatting** lives in `storyFormat.ts` (hours, counts, cap times, dates, standings as "#4 of 195" or
  "top 20%", the zone label). It is shared; a slide that needs another helper keeps it in its own files.

## Slides

| Key | Palette | Main block |
|---|---|---|
| `intro` | classic | the drawn SVG gift `button` ("Unwrap"), "Your <year>, wrapped." ("UTBT's <year>, wrapped." for the community); the unwrap pops the lid, bursts confetti and rays, reveals the year, then moves on (3 s, 1.2 s under reduced motion) |
| `opening` | classic | the first cap card (map, time, "Then N more"), the year calendar (split on phone) |
| `time` | aurum | hours with standing and last-year chips, the monthly line |
| `clock` | night | the 24 h dial, weekday bars, the zone line |
| `maps` | emerald | the #1 map card, rows 2–5 |
| `runs` | classic | hero caps, standing / PBs / streak chips, solo vs team split, caps by month |
| `records` | gold | WR medal and total, the medal grid, the longest reign (wide only), the people card |
| `nemesis` | red | the map with its "Nemesis" stamp, deaths, runners-up (wide only) |
| `crew` | rose | the top mate and up to four more, "more than N% of players"; up to two partner tiles, then "Players met" (landscape only) |
| `rival` | brand | the faceoff, took vs lost, the maps |
| `cup` | silver | player, crew or predictor variant: medal, team, record chips, path stepper |
| `clan` | teal | crest, chips, facts, the roster with caps bars |
| `mapper` | emerald | others' hours on your maps, up to three map cards |
| `archetype` | amethyst | the badge, the name, the roast, the "Why" trait bars |
| `note` | black | the letter card, signed by `note.by` |
| `summary` | brand | the card, Save, Copy link, the year switcher, self extras or the CTA |

- **People** go through `PlayerInfo` (non-interactive inside the story, so a tap never leaves it). Where a
  slide's art needs a bare ringed avatar, `chapters/crewAvatar.tsx::RingedAvatar` builds it from the
  avatar helpers, with alias text through `StoryAlias` (`PlayerInfo`). Persons therefore sit in the main
  block. Tiles are plain strings; the one exception is the crew slide's partner tiles, whose value is the
  partner's alias as plain text under the label "Team-run partner · N runs" or "Next in line · N runs".
- **Map screenshots** use the derived 256/1024 images, then the full screenshot, then a two-letter
  placeholder (`records*`' `MapShot`, also used by the community slides), never `default.png`.
- **The archetype roast** sits in the main block and the slide's `joke` is `null`, because the frame hides
  jokes in short landscape. Each archetype tries its data lines, then a plain number-free line.
- **The note** renders as plain text with its line breaks kept; markup shows literally.

## Playback and controls

`StoryPlayer` (props `{slides, ctx, onClose, onSlide(slide, index), onFinish}`) drives the pure
`playbackView.ts::stepPlayback`.

- **Keys** (only while the story is the top-most modal): Space and → next, ← back, Esc closes, P pauses.
  Space presses a focused control inside the slide instead of moving.
- **Pointer:** a tap in the left third goes back, anywhere else next; a press of 250 ms or more holds
  (pauses until release); a touch swipe down of 48 px or more, twice as long as wide, closes. Presses that
  start on a button, link or form control are left to that control.
- A visible pause button and one progress bar per slide (`data-story-bar`, `data-fill`). The loop runs on
  `requestAnimationFrame` only while running, and pauses while the window is hidden.
- `onSlide` fires on every slide shown (revisits included); `onFinish` once per open, the first time the
  summary is reached.
- Motion is `SCENE_VARIANTS` from the broadcast motion presets; reduced motion uses opacity-only fades,
  keeps auto-advance and the pause button, and fills the bars in tenths.

## Visual system

- `SlideFrame` draws the anatomy every slide shares: section label, lede, main block, fact tiles and joke
  (`[data-slide-frame=<key>]`, `[data-slide-label]`, `[data-slide-main]`, `[data-slide-tiles]`). A chapter
  component returns only its main block. The frame's top padding clears the player's control row.
- `StoryBackdrop` draws the full-bleed palette backdrop (a base gradient, a tonal circle, a thin accent ring
  and a faint band that glide to one of four layouts per slide, grain, a soft vignette) and writes the
  current palette onto the overlay; the palette properties crossfade over 1.4 s.
- **Staged headline.** Without reduced motion the lede opens alone, large and centred (FLIP from its final
  box, word by word), then settles while the rest rises after `--story-stage`.
- **Fit safety net.** `SlideFrame` wraps the main block in `.story-fit`; when its content is taller or wider
  than the main zone (an unusual window shape), it is scaled down to fit and centred, so it never runs into
  the facts. All centring in the story is `safe`, so overflow only goes down.
- **Fact tiles** split a value on " · " into a big head and a small line (`story-fact-sub`).
- Portrait is `(orientation: portrait)` (`useStoryLayout` reads it from the device environment): at most
  two tiles, `story-wide` blocks hidden, compact sizes. Short landscape (`max-height: 760px`) hides the joke
  and `story-roomy` blocks.
- Styling rules, the palette table and the token pinning: [styling.md](../styling.md#story-palettes-recap).

## The summary and saving

- **Card.** The summary shows the server-drawn share card (`recap.cards.story` / `.square`, absolute API
  URLs). `chapters/summaryCard.ts::loadSummaryCard` fetches it through `apiRequest` with the viewer's bearer
  (none when anonymous) and shows the blob, so what the player sees is exactly what they save, the owner's
  pre-release preview and a hidden recap's own view included. The page starts the story card's fetch when
  the story opens (`usePreloadedSummaryCard`); a small module cache (6 cards, keyed by viewer and URL)
  serves the preview and later saves.
- **Save image** (Story 9:16 or Square 1:1, which also switches the preview): the blob goes through the
  stream kit's `saveBlobAsFile` (blob + anchor), named `utbt-recap-<year>-<alias-slug>-<format>.png` like
  the card route (slug cut at 40 characters, `player` when empty). No IPC channel: on desktop the anchor
  opens Electron's Save dialog. `connect-src` needs no `blob:`, because nothing fetches a blob URL;
  `img-src` already admits `blob:`.
- **Copy link** copies `SITE_ORIGIN + viewToPath('recap-player', …)` through `useCopyFeedback`.
- **Year switcher:** "Other years", newest first, as `NavLink`s with `source: 'switcher'`; the open year is a
  disabled `aria-current` button. Hidden when the recap has one year.
- **Your own recap:** "Viewed N times" (`viewer.views`), a "Hidden from others" chip while hidden, a "Hide
  from others" switch (the same write as Settings → Privacy, then `setMeHidden`), and, while
  `status.owner`, a "Recap views" link to the owner page.
- **Someone else's:** "Log in to see yours" (anonymous; calls `platformAuth.login()`), "See your own Recap"
  (signed in with a recap that year) or "See the community Recap" (signed in without one), the last two as
  `NavLink`s to `recap-year`.
- Failures (save, copy, hide) show a transient `role="alert"` notice inside the slide; there is no toast
  system.

## The community story

`communityStory(recap, ctx)` builds, each slide dropping out when its data is missing: the intro (same gift
box, tagged "UTBT Community"), `community-numbers` (the totals grid; tiles Deaths, Dodges, Spectating, Maps
capped), `community-map` (map of the year; tiles Players, Hours or Caps, Hardest map, Most-beaten record),
`community-new-maps` (top 5 by players and the top mapper), `community-day` (12 UTC months of hours and
caps, the busiest day marked), `community-cup` (the podium), `community-fame` (four top-3 lists: hours,
caps, world records, maps capped) and `community-summary`.

- Caps-only years (`unit: 'caps'`) show caps where hours would be; null hours and zero counts are skipped.
- Each community slide has its own section label (The Numbers, Map of the Year, New Maps, Busiest Day,
  World Cup, Hall of Fame, That Was <year>).
- The community summary is a client-drawn card with Copy link (`/recap/<year>`), the year switcher
  and the CTA ("Log in to see yours" for anonymous visitors, "See your own Recap" with a recap that year,
  none otherwise). It has no Save image, and the community story is never tracked.

## The tracker and the consent rule

`useStoryTracker({year, playerId, source, slideCount, accessToken})` returns `{progress(key), finish(),
download(), copy()}`; `RecapPage` provides it through `StoryTrackerContext` so the summary reaches it with
`useActiveStoryTracker()`. `year` and `playerId` are `null` for the community story, which is never
tracked.

- **Starting a view** (`POST /recap/<year>/<id>/views` with `{source, slide_count, session?}`): always for a
  signed-in viewer. An anonymous viewer is tracked **only with analytics consent granted**
  (`getTelemetryConsent() === 'granted'`) and an existing analytics visitor id
  (`utbt:analyticsVisitor:v1`), sent as `session`. Without consent the launcher sends no view request at
  all. A `{view: null}` answer or a failed start makes the session a no-op. One start under StrictMode.
- **Progress** (`PATCH /recap/views/<id>`): forward-only by `trackerView.ts::SLIDE_ORDER`, batched over
  2 s (only the furthest slide goes). `finish`, each `download` and each `copy` go at once. Events before
  the view id arrives are held. The session flushes with `keepalive` on unmount, `pagehide` and the tab
  going hidden. A failed `PATCH` is dropped, never retried.
- **Own-open zone save.** Before reading their own recap, a signed-in player whose `status.me.time_zone`
  is `null` saves the browser's IANA zone (`PUT /recap/me/preferences {time_zone}`) once per session. The
  server keeps only the first zone. A failed save never blocks the story: the read waits at most
  `ZONE_SAVE_WAIT_MS` (3 s).

## The owner page

`/admin/recap` is the `admin` view with `params.adminPage: 'recap'`, not a contract view of its own
([admin.md](admin.md#owner-pages)). It is reachable only while `status.owner` is true, has no nav entry, and
opens from the summary's "Recap views" link.

- A year select (the live years), totals as `StatCard`s (views, unique viewers, completion rate, card
  downloads, link copies, players with a recap, opened their own), drop-off per slide in story order,
  sources, most viewed and recent views (`DataTable`s with phone cards, "Load more" on the `next` cursor).
  Each row opens that recap.
- A recompute form: year, player id (1–20 digits), "Community too". It shows the returned tier, or that the
  player has no recap after the recompute.
- Reads `GET /recap/admin/views?year=&before=` and posts `POST /recap/admin/recompute` through
  `recapAdminApi.ts`.

## Fixtures

`app/utils/fixtures/recap/*.json` is a synthetic set: ids on the policed `9000000000` prefix, invented
aliases and `CTF-BT-Test…` map names, every number made up. `recapFixtures.ts` registers each file and
returns clones (`recapFixture`, `communityRecapFixture`, `recapStatusFixture`); each passes through
`Loose<T>`, so `typecheck:web` fails on a missing or mistyped field, and `recapFixtures.test.ts` checks the
literal values, the synthetic ids and map names, and the variant coverage.

| Fixture | Covers |
|---|---|
| `full` | every chapter, standings in rank form, every optional field |
| `full-pct` | percent standings, no rival or cup, the optional dodges, unbeaten map and new releases absent |
| `short`, `mapper` | the short and mapper tiers |
| `caps-only-2023` | a caps-only year |
| `cup-crew`, `cup-predictor`, `cup-unplaced` | the cup variants |
| `hidden-self`, `no-archetype` | a hidden recap seen by its player; no player-type slide |
| `community-2026`, `community-2022` | the community story, playtime and caps-only |
| `status-live`, `status-featured`, `status-owner` | status payloads |

Add a file rather than change one; tests build variants by spreading a fixture.

## Adding or changing a slide

1. Change `chapters/<key>View.ts` and its test first: tiles in priority order, the drop-out rule, the joke
   table with a "no line" case, the phone cut.
2. Render only `slide.main` in `<Key>Slide.tsx`; style with `story.css`'s classes and the slide's own lazy
   CSS, never a new Tailwind utility ([styling.md](../styling.md#story-palettes-recap)).
3. Run the geometry spec over every fixture at 1440×900, 1280×720 and 390×844
   ([testing.md](../testing.md#recap-specs-and-fixtures)).
