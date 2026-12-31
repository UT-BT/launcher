# Web target

The renderer in `app/` ships twice from one codebase: the Electron desktop app and a
static website (`dist-web/`, served as utbt.net). Read this before making a feature work
or hide on the web build, touching `app/platform/` or the web entry, or changing what
loads on first paint. Build commands are in [build.md](build.md).

## Platform layer (`app/platform/`)

- `target.ts`: `IS_WEB`, from the compile-time define `__WEB_TARGET__` (`'true'` in
  `vite.config.web.ts`, `'false'` in `electron.vite.config.ts`). Each artifact is
  deterministic and the dead branch is tree-shaken. Detect the target only through this,
  never by checking whether `window.conveyor` exists.
- `capabilities.ts`: `game, ping, ini, install, updater, settingsModal, anonymousBrowse,
  camTool, desktopPromo`. Every flag is `true` on desktop and `false` on web, except
  `settingsModal` (`true` on both) and `anonymousBrowse` and `desktopPromo` (web only).
  Gate UI on a capability rather than `IS_WEB`, so a future split stays a one-line change.
- `index.ts`: `usePlatform()` returns `{ isWeb, capabilities, auth, gateway, external,
  downloads }`. Non-component modules import the named exports (`capabilities`, `IS_WEB`,
  `platformAuth`, `openExternal`, `fetchGatewayServers`, `saveDemoFile`, `saveMapZip`, …).
- `auth.ts`: the `PlatformAuth` seam (`login`, `logout`, `getProfile`, `consumeLoginError`,
  `recoverRejectedSession`). Desktop passes through `window.auth`; web uses
  `web/auth-web.ts`.
- `gateway.ts`: `fetchGatewayServers()` / `fetchGatewayPatrons()`. Desktop goes through
  `window.conveyor.game.*`, web fetches the gateway's `/server-info` and `/patreon`
  directly. Both server branches run through `normaliseGatewayServers`, which fills
  defaults on partial rows and drops rows with no `id`, `ip` or `hostname`, so pages always
  get a typed `Server[]`. It coerces the listing fields: `ruleset` keeps `certified` or
  `casual` and reads anything else as `casual`; `region` keeps a non-empty string, else
  `null`; `tournament` and `password_protected` keep a boolean, else `null`; `sync_ready` is
  `true` only for a literal `true`, else `false`. A row from a gateway without them reads as
  casual, no region, no lock, not ready for Play together. Desktop's IPC handler passes rows
  through untouched, so the normaliser is the one place they are typed.
- `external.ts`: `openExternal(url)`. Desktop calls the `web-open-url` channel (main's
  `openExternalSafe`); web calls `window.open` with `noopener,noreferrer`.
- `downloads.ts`: `saveDemoFile` / `saveMapZip`. Desktop writes into the game install; web
  triggers a browser download of the same bytes.
- `userAgent.ts`: the user-agent classifier, exported from `index.ts`.
  - `userAgentOs(ua)` returns the telemetry OS bucket (`windows`, `android`, `ios`, `macos`,
    `chromeos`, `linux`, `unknown`; the first match in that order wins). `os()` in
    `app/utils/telemetry.ts` delegates to it, so there is one parser.
  - `canRunDesktopInstaller(ua)` is true for `Windows NT` 10.0 or later that is not
    Windows Phone or Windows Mobile. Windows on ARM and Windows tablets count;
    `Windows NT 6.x`, macOS, Linux, ChromeOS, Android and iOS do not.

## Capability gates

| Feature | On web | Gate |
|---|---|---|
| Launch / join / spectate, sidebar Play + Join Server | hidden | `capabilities.game` in `SidebarActions`, `ServerBrowserPage`, `FavoriteServersCard`, and in `useServerJoin` / `launchStandaloneGame` before any IPC call |
| Friends dock, Settings › Friends | identical; neither has Play together or Watch | none: the dock and the section show whenever signed in ([friends.md](features/friends.md#phones-and-the-web)) |
| Ping column and server pings | hidden, skipped | `capabilities.ping` in `ServerBrowserPage` (`serverColumnSpecs` in `pages/servers/serverColumns.ts`) and `FavoriteServersCard` |
| Settings modal | web modal with Appearance, Friends (signed in) and Privacy, plus an "Unreal Tournament settings" placeholder for promo-eligible visitors; game panels never fetched | `capabilities.settingsModal` + target-specific lazy modal in `AppLayout`; the placeholder entry on `capabilities.desktopPromo` + `eligible` in `SettingsLayout` |
| Install banner and patches | off (`validateInstallation` returns early) | `capabilities.install` in `Main.tsx` |
| Map favorites ini side-sync | skipped; account favorites unchanged | `capabilities.ini` in `useFavorites` |
| Server favorites | identical; only the card's join/spectate buttons hide | `capabilities.game` in `FavoriteServersCard` |
| Self-updater, old-install card | provider inert, UI renders nothing | `capabilities.updater` in `useUpdater`, `legacyInstall.ts` |
| Demo and map downloads | browser download | `app/platform/downloads.ts` |
| File logging | console fallback for warn/error | `window.logging` presence in `app/hooks/use-logger.ts` |
| Titlebar, window controls, zoom | not mounted (web entry has no `WindowContextProvider`) | `app/renderer-web.tsx` |
| Launcher telemetry (`logLauncherStartup`) | skipped | `IS_WEB` in `app/utils/api.ts` |
| Overlay history (Back closes the top-most modal or the drawer) | on: each open overlay owns a history entry ([navigation.md](navigation.md#overlay-history-web-build)) | `capabilities.overlayHistory` in `useOverlayHistory` (`useUrlSync.ts`) |
| Back/Forward/Refresh bar (`NavHistoryBar`) | not rendered; browser chrome owns history and reload, pages revalidate on mount ([navigation.md](navigation.md)) | `IS_WEB` in `NavHistoryBar.tsx` |
| Navigation triggers | real `<a href>` (new tab, copy link work); buttons on desktop | `NavLink` ([navigation.md](navigation.md)) |
| Stream tab: Cams panel, Kit card, Guide | Cams shows the Red/Blue card then a "needs the desktop launcher" notice, and the Guide's launcher steps show the same notice: the installer Download for promo-eligible visitors, "Use the desktop launcher (Windows) for this." for everyone else. Kit takes a typed folder and downloads the ZIP instead of picking a folder and extracting | `capabilities.camTool` (`camsPanelView` in `events/stream/panels/camsGate.ts`, `KitSection`, `GuidePanel`); Download vs. fallback line on `eligible` inside `DesktopAppNotice` |
| Desktop promotion: sidebar button and modal, server-browser strip | shown to promo-eligible visitors with no recent dismissal | `capabilities.desktopPromo` + `ambientVisible` at the mount in `AppLayout` / `ServerBrowserPage` ([Desktop promotion](#desktop-promotion)) |
| Desktop promotion: map and demo download result lines | shown to promo-eligible visitors on a successful download | `capabilities.desktopPromo` + `eligible` in `DownloadResultPromo` |
| Splash screen | `WebBootScreen`; `SplashScreen` is lazy and never fetched | `IS_WEB` in `app/app.tsx` |
| Login page | never shown; logged-out visitors browse anonymously | `IS_WEB` in `app/app.tsx` |

When adding a desktop-only feature, gate the mount with a capability and keep the module
behind `lazy()`. The web build may still emit the chunk, but a browser never fetches it
and the web entry does not grow. `npm run check:bundle` fails if desktop-only markers
(`electron-updater`, `utbt-launcher-updater`, `checking-installation`, `electron.vite`)
appear in any web asset.

Browser APIs both targets have are feature-detected, not gated: the compare page's stage
fullscreen calls the Fullscreen API on its theater element when `document.fullscreenEnabled`
and `requestFullscreen` exist, in the desktop window and on the web alike, with no IPC channel
([run-compare.md](features/run-compare.md#stage-layouts)). While an element is fullscreen, only
its own subtree shows, so popovers portalled to `document.body` stay hidden; render an overlay
that must show there inside the fullscreen element.

The `window.*` event bridges ([lib/conveyor/README.md](../lib/conveyor/README.md)) do not
exist on web. Code that can mount on web optional-chains them (`window.utPatch?.on…`,
`window.uiScale?.set`) or sits behind a capability check; only desktop-only modules (the
game settings panels, `KitSection`'s desktop branch) call them directly.

## Desktop promotion

The website suggests the Windows desktop app to visitors who could run it and have not
used it lately. It is website only: every surface gates on `capabilities.desktopPromo`
(`false` on desktop) through `app/platform/`, never `window.conveyor` or `__WEB_TARGET__`,
and nothing in the desktop app's UI changes. The code lives in
`app/components/desktopPromo/`.

**Eligibility** (`desktopPromoView` in `desktopPromoView.ts`, pure and unit-tested):

- `eligible` needs the capability, `canRunDesktopInstaller(navigator.userAgent)`, and no
  desktop app use in the last 90 days (`DESKTOP_PROMO_WINDOW_MS`, the one window
  constant).
- Signed in, recency comes only from `/users/me`'s `last_desktop_seen_at`
  ([api.md](api.md)): `null` is not recent; a time within 90 days (or in the future) is
  recent; an older one is not. A missing field, a value that doesn't parse, or a profile
  still loading or failed is **unknown**, and unknown is not eligible: nothing renders, so
  a Download never shows and then vanishes.
- Signed out, recency comes from the device-local mirror `utbt:desktopSeen:v1`: a stored
  time within 90 days is recent; nothing stored, a stored `null`, an older time or an
  unreadable value is not.
- `ambientVisible` is `eligible` with no dismissal stored in
  `utbt:desktopPromoDismissed:v1` within the last 90 days.

**State.** `DesktopPromoProvider` wraps `Main`'s whole tree, takes `userProfile` and
renders no DOM. It reads both keys once at mount and takes `now` once, so a tab left open
across the 90-day boundary changes only on reload. Each profile that carries the field
rewrites `utbt:desktopSeen:v1` (web only), so a later signed-out visit on this device
stays quiet. Both keys are device-local and never account-synced; every read and write is
guarded, and a failure reads as no value (`desktopPromoStorage.ts`,
[state-patterns.md](state-patterns.md)). `useDesktopPromo()` returns `{ eligible,
ambientVisible, download(source), dismiss(source) }` anywhere under `Main`; outside the
provider it returns not eligible with no-op actions.

**Surfaces.** The sidebar row and the server strip are ambient: they show unasked, so
they carry a × and share one dismissal. The others appear where the desktop app would do
the job, and have no ×.

| Surface | Where | Shows when | Source |
|---|---|---|---|
| Gold sidebar button "Get the desktop app", opening `DesktopPromoModal` | `DesktopPromoNavRow`, in the `SidebarUserCard` footer above Login with Discord or the profile card ([navigation.md](navigation.md)) | `ambientVisible` | `nav` |
| Strip "Join servers in one click with the desktop app" | `ServerBrowserPage`, above `DataTableShell` | `ambientVisible` | `servers` |
| Map result line | `MapDownloadStatusModal` success, through `DownloadResultPromo` | `eligible` | `map-modal` |
| Demo result line | `DemoDownloadStatusModal` success, through `DownloadResultPromo` | `eligible` | `demo-modal` |
| "Unreal Tournament settings" placeholder | web Settings rail entry and `GameSettingsPlaceholder` ([settings README](../app/components/pages/settings/README.md)) | `eligible` | `settings` |
| Cams and Guide notices | `DesktopLauncherNotice` on the Stream tab ([stream-kit.md](features/stream-kit.md)) | always on web; the Download only when `eligible` | `stream` |

Every inline line is `DesktopAppNotice` ([shared-components.md](shared-components.md)).
The × on the row or the strip calls `dismiss('nav')` / `dismiss('servers')`, which stores
the time and hides both ambient surfaces at once.

**Download and outcomes.** Every Download is a plain `<a href>` (no `target`) to
`DESKTOP_APP_DOWNLOAD_URL` in `app/constants/desktopApp.ts`, the stable
`releases/latest/download/utbt-launcher-setup.exe` release asset. It is the only copy of
the URL in code and specs (they import it). A click calls `download(source)`, which records
`desktop_promo_click:<source>`; `dismiss(source)` records `desktop_promo_dismiss:<source>`
(`nav` and `servers` only). Both go through `trackOutcome`, so they leave the browser only
with analytics consent. The source unions are `DesktopPromoClickSource` and
`DesktopPromoDismissSource` in `useDesktopPromo.ts`; a new source needs the API to accept
its key too.

## Web auth (Discord login in the browser)

`app/platform/web/auth-web.ts` runs the PKCE authorization-code flow:

1. `login()` makes a PKCE verifier, an S256 challenge and a CSRF `state`, stores
   `{verifier, state, returnTo}` in sessionStorage (`utbt:webAuthFlow:v1`) and redirects to
   Discord's authorize page with `redirect_uri = <origin>/auth/callback` and scope
   `identify`.
2. `renderer-web.tsx` awaits `handleOAuthCallbackIfPresent()` before React mounts. On
   `/auth/callback` it checks `state`, posts to `POST /auth/discord/token`, stores the
   profile and tokens in localStorage (`utbt:webAuth:v1`) and `replaceState`s to
   `returnTo` (only a same-site path that is not under `/auth/`; otherwise `/`). Errors
   become the login error. A deep link opened while logged out survives the round trip
   through `returnTo`.
3. `getProfile()` refreshes through `POST /auth/discord/refresh` once the token is within
   5 minutes of expiry, single-flight. If the refresh fails it keeps the stored token while
   it is still valid; once expired it drops the login with "Your session expired".
4. The tokens are raw Discord bearers, so every `app/utils/api.ts` fetcher works unchanged.
5. A token the API refuses at boot (`/users/me` → 401, `isRejectedSession`) never
   dead-ends the site. `app.tsx` calls `platformAuth.recoverRejectedSession()`, which
   refreshes once: success reloads the profile with the new token; a refresh refused with
   a 4xx drops `utbt:webAuth:v1` and continues logged out with
   `SESSION_EXPIRED_MESSAGE`; a 5xx or network failure keeps the stored login for the next
   visit and continues logged out with `SESSION_UNCONFIRMED_MESSAGE`
   (`web/sessionRecovery.ts`). `AppLayout` reads the message through
   `consumeLoginError()` and the sidebar's signed-out card shows it. Desktop returns
   `unrecoverable`, so a refused token there surfaces as the boot error.

Client-side contract:

- `POST /auth/discord/token` `{code, code_verifier, redirect_uri}` →
  `{access_token, token_type, expires_in, refresh_token, scope, user: {id, username,
  avatar}}`.
- `POST /auth/discord/refresh` `{refresh_token}` → the same without `user`.
- Errors are `{success: false, error: "invalid_request" | "invalid_grant"}`.
- The Discord app must list `<origin>/auth/callback` as a redirect URI
  (`http://localhost:5174/auth/callback` for `dev:web`).

Accepted risk, on purpose: tokens live in localStorage and are readable by XSS; the scope
is `identify` only.

## Anonymous browsing

The web build has no login wall. `app.tsx` sends a logged-out web visitor to `main` with
`userProfile = undefined`, and the sidebar shows a "Login with Discord" button where the
profile card goes. Signed-out data pages call the same fetchers with an empty token
(`accessToken ?? ''`), which sends no `Authorization` header, and the API allows anonymous
reads on its public GET surface; the token convention is in [api.md](api.md). Pages that
would otherwise demand a login check `capabilities.anonymousBrowse` (`Home`, `TeamsPage`). Personal UI (favorite
toggles, my-team panels, medal hunt, pending reviews, achievement progress, admin) stays
gated on a real `accessToken`.

## Pre-shell routes

`app/renderer-web.tsx` handles three path families before `App` mounts. `/auth/callback`
(above) then continues into the normal app. The two stream families never mount `App`, so
they skip the boot auth check, telemetry, the analytics consent banner and
`SeasonProvider`:

- The pick/ban stream view, `/events/:eventSlug/matches/:matchId/stream`
  (`parseStreamPath` in `app/components/navigation/matchLinks.ts`).
- The stream scene pages, `/stream/:eventSlug/:streamerId/:scene` (`parseStreamScenePath`
  in `app/components/stream/streamScenes.ts`). Scene ids, the scene list and the scene
  stylesheet are in [stream-kit.md](features/stream-kit.md).

For either stream family the entry calls `markPageNoIndex()` (`app/components/stream/noIndex.ts`,
sets `<meta name="robots" content="noindex">`, reusing an existing robots tag) and then
dynamically `import()`s its root: `events/pickban/stream/mountStreamRoot.tsx` or
`components/stream/mountStreamSceneRoot.tsx`. Each root mounts its own
`ReactDOM.createRoot` tree with `ErrorBoundary` + `ThemeProvider`, no `App`, no
`WindowContextProvider`, no login. `app/public/robots.txt` also disallows `/stream/` and
`/events/*/matches/*/stream`, and `routes.contract.test.ts` checks that.

Rules that hold the mechanism together:

- **Keep the roots dynamic.** The `import()` is what keeps each root, and everything it
  pulls in (the pick/ban visual core, the scenes), out of the entry chunk.
  `scripts/check-web-bundle.mjs` checks both roots and every
  `app/components/stream/scenes/*Scene.tsx` directly: each must have a manifest record that
  is a dynamic entry, is not in the entry's static import graph and is not
  modulepreloaded by `index.html`; each scene chunk also gets the lazy-chunk budget. The
  lookup goes through `manifestKeyOf`, which falls back to a unique name match because a
  module that another chunk also imports is emitted under an `_`-prefixed shared key. If a
  root or scene moves or is renamed, update the script rather than loosening it.
- **No route-table entry.** Stream paths have no entry in `routes.ts` or
  `route-contract.json`: `Main`'s nav stack and URL sync never see them. `pathToNav` still
  resolves a stream-view path to some other view, which is harmless because `Main` never
  renders it; `routes.contract.test.ts` (`the stream sub-route`) pins that it never
  resolves to `match-pickban`.
- **No seasonal look.** The pre-paint script in `app/index.html` re-implements the two
  stream path shapes so it can skip them: on a stream path it paints only the stored theme,
  never `data-season` and never the `data-theme='seasonal'` a season preview would force, and
  the stream roots never mount `SeasonProvider`, which would set them later. Change a stream
  path shape and you must update that script too.

### Pick/ban stream view

`StreamView` (`events/pickban/stream/StreamView.tsx`) needs no login, calls
`usePickBanSession` with `alwaysPoll: true` (polling contract in
[pick-ban-api.md](features/pick-ban-api.md)), and renders a fixed 1920×1080
`BroadcastStage` (`app/components/broadcast/`) scaled to the window. The broadcast layout
and the sound cues are in [pick-ban-ui.md](features/pick-ban-ui.md). The view has no
controls of its own; `mountStreamRoot` reads its URL options once:

- `sound=0` mutes (`isStreamSoundMuted` in `stream/streamSound.ts`); any other value, or
  none, plays.
- `volume=0..100` sets the volume in percent (`streamSoundVolume`). Missing or non-numeric
  values (`loud`, `60%`, empty) fall back to `DEFAULT_SOUND_VOLUME` (40%); out-of-range
  values clamp. An unknown `sounds=` param is ignored.
- `motion=0` turns animations off (`isStreamMotionOff` in
  `events/pickban/pickBanMotionPreference.ts`); the sounds keep the same timing. Without
  it the view animates even when the OS reports reduced motion, because an OBS machine
  with Windows animation effects off would otherwise show no reveals.

## Deep links and shareable URLs

On web, URL sync mirrors the in-memory nav stack into the History API and every in-app
navigation trigger is a real anchor; the path scheme, popstate model and `NavLink` live in
[navigation.md](navigation.md). Deep links cold-load into the right view, and
`renderer-web.tsx` prefetches the landing route's page chunk before React mounts.
Shareable match links (`buildMatchLinks` in `matchLinks.ts`) are covered in
[pick-ban-ui.md](features/pick-ban-ui.md); they build on `VITE_SITE_ORIGIN` (below), never
`window.location.origin`, because desktop has no usable site origin.

## Responsive layout

The renderer must work from a 360px phone to a 4K monitor on both targets. One breakpoint
governs the shell: `lg` (1024px). Content is full-width at every size, with no max-width
cap (owner decision).

- **Drawer below `lg`.** `AppLayout` turns the same single `<aside>` into an off-canvas
  drawer (CSS `max-lg:` translate, no duplicated markup), opened from a fixed top bar
  (a 44px hamburger + logo). The drawer hides the big logo block (`max-lg:hidden`) so nav
  items and the profile card fit an 800px-tall phone. Every nav action goes through
  `changeView`, which closes the drawer. The drawer opens only from the hamburger or the
  tab bar's Menu tab; nothing opens it from the left screen edge, which stays free for the
  system back gesture. It closes with a swipe to the left (`useDrawerSwipe`, plain pointer
  events): past a third of its width, or on a quick fling, it closes; otherwise it springs
  back. A fling counts only if the finger was still moving in the last 100 ms before it
  lifted, so a flick held still springs back. A vertical drag scrolls its list instead,
  because the drawer and its nav list are `touch-action: pan-y pinch-zoom` below `lg` (pinch-zoom
  stays allowed). The click a swipe ends on, in the same task as the release, is swallowed;
  a later click, such as a keyboard or screen-reader activation, goes through. Only in drawer
  mode, a **Reload app** item (`SidebarReloadApp`) sits between the nav and the profile
  card: it calls `location.reload()`, and URL sync brings the same route back. It is the
  escape hatch for a standalone Home Screen app, which has no browser reload button.
- **Bottom tab bar** (`BottomTabBar`, `app/components/layout/BottomTabBar.tsx`). On touch,
  below `lg`, in portrait only (`showsBottomTabs` on the device environment; `AppLayout`
  doesn't mount it anywhere else, so desktop and landscape have no tab bar in the DOM). Five
  slots: Home, Maps, World Records (captioned "Records"), Events, and Menu, which opens the
  drawer and gets focus back when it closes. Each tab is a `NavLink` through `changeView`. The
  current section's tab carries `aria-current="page"` on its detail pages too
  (`activeBottomTab`, [navigation.md](navigation.md#bottom-tab-bar)). Its height is
  `--tab-bar-offset` (`shell.css`): `3rem` plus the bar's bottom padding, under the same
  touch, below-`lg`, portrait query, and `0px` elsewhere.
  - **The bottom padding** is `max(6px, var(--safe-area-bottom) - 12px)`: the bottom
    safe-area inset less 12px, and at least 6px. The tabs stay out of the home indicator's
    band without a tall empty strip under them.
  - **Why it's written out twice:** it appears in full in both the bar's padding and the offset,
    because a variable for it pushed the initial CSS over its budget.
  - The bar pads its sides by the side insets,
  and the main element pads its bottom by the same variable, so the last row of content
  scrolls clear of the bar. Its `scroll-padding-bottom` is the same variable, so whatever
  scrolls a control into view (keyboard focus, `scrollIntoView`, a test's tap) stops above the
  bar instead of under it. Anything fixed to the bottom of the screen offsets by it too: the
  analytics consent banner, the Tutorial card (by the larger of it and the bottom inset) and
  the match page's Reconnecting toast. Those offsets are inline styles, not arbitrary
  utilities, which keeps them out of the initial stylesheet's budget. `visible={false}` slides
  the bar down and makes it `inert`; `AppLayout` passes the hide-on-scroll state (below). The
  main element's bottom padding stays while the bar is hidden, so the last row stays reachable.
- **Top bar height.** `--top-bar-offset` (`app/styles/shell.css`) is `3.5rem`, or `3rem` in
  landscape below `lg`, plus the top safe-area inset. The bar (`.shell-top-bar`) and the
  main element's top padding (`.shell-main`) both read it, so they never drift apart.
- **Hide-on-scroll bars.** On touch below `lg` (`hidesBarsOnScroll` in `AppLayout`, read from
  the device environment, both orientations), the top bar and the bottom tab bar slide away
  together while the user scrolls `main` down, so content gets the whole screen. `AppLayout`
  holds one `barsHidden` state for both bars and mounts `HideOnScrollBars`
  (`app/components/layout/HideOnScrollBars.tsx`) only behind that gate. It is a lazy chunk:
  the initial bundle has no room for it, and desktop never loads it. It renders nothing and
  feeds `main`'s scroll events to the pure `barsAfterScroll` (`barVisibility.ts`, Vitest in
  `barVisibility.test.ts`):
  - A scroll counts as the user's only within 300 ms of a finger moving (`touchmove`), a wheel
    or a key event on `main`, and each such scroll extends that window, so a fling keeps
    counting. A tap is not a scroll gesture: a scroll the app or a test makes right after one
    (scroll restore, a `scrollIntoView`, the crawl's code scrolls) moves the reference point but
    never hides or shows the bars.
  - The bars hide once the user has scrolled more than 16 px down from the highest point since
    they last showed, and come back after more than 16 px up from the lowest point since they
    hid. Smaller jitters do nothing, a scroll event that doesn't move the page changes nothing,
    and an overscroll bounce past the bottom counts as staying at the bottom.
  - They show whenever `main` is within 16 px of its top, however it got there, after every
    navigation (a new nav entry), when the drawer opens or closes, and when the last
    scroll-lock hold is released, which is when a modal, sheet or locking dropdown closes.
    The navigation and drawer resets happen in the effect's cleanup, which also shows the bars
    if the gate turns off.
  - The top bar hides with an inline `translate: 0 -100%` (no new utility, for the initial CSS
    budget) and both bars are `inert` while hidden, so focus never lands in them. `main`'s top
    padding stays, so the top of the page is never under the bar when the bar shows.
  - Desktop and pointer devices never hide anything: nothing is mounted unless the device is
    touch and below `lg`.
- **Safe areas.** `shell.css` exposes the insets as `--safe-area-top/right/bottom/left`
  (`env(safe-area-inset-*)`, `0px` where the browser has none, so desktop is unchanged).
  The shell classes in the same file apply them: the top bar pads by the top inset and, in
  landscape, insets the hamburger and its right edge from the notch side; the drawer
  (`.shell-drawer`) pads top, bottom and left; the main element pads top (at `lg`+, where
  there is no top bar), right, bottom (by `--tab-bar-offset` instead while the tab bar
  shows) and, below `lg`, left. Shell
  code reads the variables, never `env()` directly, so `e2e/mobile/shell.spec.ts` can
  simulate a notch by setting them on `<html>`. Modal sheets and the bottom tab bar
  (`.shell-tab-bar`) pad themselves.
- **Status bar.** A Home Screen app uses `black`: iOS gives the status bar its own black
  strip and starts the page below it, so the top inset is `0` there and the status bar is
  readable in every theme. Don't switch back to `black-translucent`. With it, the page drew
  under the status bar, but iOS sized the layout viewport a status-bar height short of the
  screen (`innerHeight` = screen height minus the top inset). So everything fixed to
  `bottom: 0`, the tab bar and the sheets, floated above a dead strip at the bottom.
  `body::before` still paints any top inset `#070b12` (`shell.css`), in every theme, for
  browsers that report one.
- **Touch chrome.** On touch devices (`hover: none`) the top bar, the drawer, the drawer
  backdrop and the modal backdrop drop `backdrop-blur` for solid tints, and the modal panel
  drops its blur (`touch:` variant, [styling.md](styling.md)); desktop keeps the blur.
- **Rail at `lg` and up.** The sidebar sits beside the content, expanded (16rem) or
  collapsed (5rem, icon tiles with short captions), toggled by the button in its top-left
  corner or `Ctrl+B` / `⌘B`, on both targets. The choice is per device
  (`utbt:sidebarCollapsed:v1`, `app/components/layout/sidebarPreference.ts`). Below `lg`
  the preference is ignored: the drawer is always expanded, the toggle is hidden and the
  shortcut is not attached; a window resized back across 1024px reapplies it. Sidebar
  parts are in [navigation.md](navigation.md).
- **`--sidebar-width`** on the root is `16rem`, `5rem` or `0px` below `lg`, set by
  `AppLayout` in a layout effect before paint. Anything offset beside the rail reads it
  ([styling.md](styling.md)). Never assume the sidebar is visible; anything positioned
  relative to it needs the `lg:` variant.
- Content padding is `p-4 sm:p-6 lg:p-8`, inside the main element's safe-area padding;
  the app root uses `h-dvh` (mobile browser toolbars); the web entry sets
  `--window-titlebar-height` to `0px`.
- **One scroller.** The main element is the only vertical scroller for page content; pages
  grow with their content and never scroll on their own. Back/Forward restore its position
  and a new page starts at the top
  ([navigation.md](navigation.md#scroll-position-and-the-shell-scroller)).
- **Pull-to-refresh** (any touch device, at any width). `PullToRefresh`
  (`app/components/layout/PullToRefresh.tsx`), mounted by `AppLayout` inside the main element,
  renders nothing without touch. On touch it listens to the main element's pointer events;
  there is no gesture library. It is not a lazy chunk: it is always on for touch, and a
  chunk of its own would cost more of the app JS budget than the same code in the entry.
  - **A drag arms** only with a touch at the top of the main element while the scroll-lock
    count is 0, so a modal, sheet, tutorial or menu that holds the page also holds it off. It
    doesn't arm on or inside a box that scrolls sideways, an element whose `touch-action`
    leaves out vertical panning (the `touch-none` scrubbers), a range input, or an inner list
    scrolled down.
  - **The first move decides:** down makes it a pull, up or sideways leaves the drag to the
    browser. During a pull, a non-passive `touchmove` listener cancels the native pan, so the
    page neither scrolls nor rubber-bands.
  - **The indicator** follows the finger at 0.6× from under the top bar. A release past
    70 px calls the page's refresh
    ([navigation.md](navigation.md#page-refresh-registry-and-freshness)) and spins.
  - The main element has `touch:overscroll-contain`, so an overscroll never chains to the
    document or starts the browser's own pull-to-reload. The guards and the threshold are
    pure (`pullGesture.ts`, with Vitest).
- **Viewport recovery.** `useViewportRecovery` (`app/components/layout/useViewportRecovery.ts`,
  mounted by `AppLayout`) subscribes to the device environment below (`visualViewport` resize
  and scroll, window resize and scroll, orientation change), to focus leaving a field and to
  scrolls of the main element's ancestors. Whenever the visible area is at scale 1 and no
  text field has focus, it puts the window and every ancestor of the main element (`html`,
  `body`, `#app` and the shell wrappers, all `overflow: hidden`, so a user can't pan them
  back) back to 0,0. That covers zooming back out after a pinch, a rotation, and the offset
  iOS leaves after the keyboard closes. The reset fires the window's scroll event, so the
  device environment re-reads the visible area and the sheet modal follows it.
  - It leaves a zoomed-in window alone (the user is panning), and the offset under a focused
    text field (iOS scrolls the window to keep the field above the keyboard) until focus
    leaves it.
  - Programmatic focus in the shell uses `preventScroll`: the drawer's first item when it
    opens, the drawer itself when it holds nothing focusable, and the menu button when it
    closes. The drawer's Tab wrap doesn't, so the item it wraps to scrolls into view inside
    the drawer's own list.
- **Form controls are 16px or more on touch**, at any width, so iOS never zooms on focus
  ([styling.md](styling.md#form-inputs)).
- **Modals.** `ui/modal.tsx` portals into `document.body` and, below `sm` or on a touch
  screen under 640px tall, opens as a full-screen sheet that follows `visualViewport` and
  pads by the safe areas ([shared-components.md](shared-components.md#modal)). As a card it
  centres in the window, over the rail. A modal with its own internal rail sizes by container query, not viewport:
  see Settings in
  [app/components/pages/settings/README.md](../app/components/pages/settings/README.md).
  A `position: fixed` overlay inside a container-query ancestor must be portalled to
  `document.body`, or containment traps it.
- **Tables** pass `responsive={{ columns, …, cards }}`, with a tier and a label on every column,
  and DataTable renders its phone cards instead of horizontal scroll: on a touch screen unless
  every non-decorative column fits, elsewhere only when the required columns don't fit
  ([shared-components.md](shared-components.md#column-tiers-and-phone-cards),
  [styling.md](styling.md#responsive-columns)). Only the cap page's numeric tables pass
  `tableOnly: true` instead.
- **Pagination.** `PaginationBar` (`app/components/ui/pagination.tsx`) switches to a touch
  bar below `sm` on its own.
- **Heroes and tiles**: see [styling.md](styling.md).
- **Home** pairs sections two-up. A section whose partner is conditional (login-gated,
  empty news feed) widens to `lg:col-span-12` when alone, so no grid row is left
  half-empty.

- **Device environment.** `app/device/useDeviceEnvironment.ts` exposes the device facts
  reactively: `touch` (`hover: none`), `belowLg` (below 1024px), `orientation`, `standalone`
  (display mode or iOS Home Screen) and the current `visualViewport` (scale, offsets, page
  offsets, width, height). Read them through `useDeviceEnvironment()`, or
  `useDeviceEnvironment(env => env.touch)` to re-render only when that fact changes;
  non-component code calls `getDeviceEnvironment()` / `subscribeDeviceEnvironment()`. Don't
  write new `matchMedia` calls for these facts; CSS may use the same `(hover: none)` and `lg`
  queries. The pure parts (`deviceEnvironmentFrom`, `sameDeviceEnvironment`, the query
  strings) live in `deviceEnvironment.ts`.
- **Diagnostic overlay.** `?debug=mobile`, or a long-press on the logo (top bar or sidebar,
  anything marked `data-diagnostic-trigger`), toggles a live overlay of the device
  environment, scroll positions, safe-area insets, open modals and the active view, with a
  **Copy report** button. Only `DiagnosticOverlayTrigger` (mounted by `AppLayout`) is eager;
  `DiagnosticOverlay` is a lazy chunk. The iPhone checklist and how to capture a report are in
  [mobile.md](mobile.md).

What "mobile-ready" means for a change, the gating tiers and the mobile suite are in
[mobile.md](mobile.md). Screenshot-verify new surfaces at 390×844, 844×390, 1024×768 (the
breakpoint boundary, the most fragile width), 1920×1080 and 3840×2160; the mobile suite's crawl
covers every manifest surface on its own ([testing.md](testing.md#mobile-suite)). Run the manual
iPhone checklist in [mobile.md](mobile.md#iphone-checklist) after mobile work lands.

## Performance and bundle budgets

Phones parse the web entry chunk on first visit, so it stays lean.

- **Primary pages are lazy, except `Home`.** They are built from the shared loaders in
  `app/components/main/pageLoaders.ts`. `Home` stays eager: it is the default view and the
  `pathToNav` fallback for unknown paths. Detail pages, `AdminPage` and `ConfirmModal` are
  lazy too; one `<Suspense>` wraps `renderView()`.
- **Lazy plus prefetch.** The sidebar prefetches a page on `pointerenter`/`focus`
  (`SidebarNavItem`), the web entry prefetches the landing route, and desktop warms every
  page on `requestIdleCallback` (`warmAllPages`, skipped on web).
- **`lazy()` on a page `Main.tsx` takes a value from is a silent no-op**: the page lands
  back in the entry with no error, only the budget moves. Keep each page's state constants
  in `<PageName>.types.ts` (and medal helpers in `pages/maps/medals.ts`).
  `pageLoaders.test.ts` asserts `Main.tsx` never value-imports a lazily loaded page.
- **Anything needed only after a user action** (a modal, a detail page, an admin surface)
  gets `lazy()` and a mount gate. Existing examples: `LoginPage`, `UpdateModal` and
  `LegacyInstallCard` in `app.tsx`; the Settings modal, `ChangeTitleModal` and the
  sign-out confirm in `AppLayout`; the diagnostic overlay behind `DiagnosticOverlayTrigger`; per-section
  Settings panels; the pick/ban `ManagerDock` (fetched only when the manager dock model
  shows it); `PrivacyPolicyBody` behind `AnalyticsConsentBanner`'s
  modal, which keeps react-markdown out of the entry. The banner itself stays eager: it
  renders for every first-time visitor, exactly the cohort whose LCP matters.
- **Modals opened by a user action mount through `LazyModalGate`**
  (`shared/LazyModalGate.tsx`). Declare the modal with `lazy()` beside the file's other
  module-level lazies and wrap it in `<LazyModalGate open={…}>` with the condition the modal
  itself opens on; a modal already mounted conditionally (`{x && …}`) takes
  `<LazyModalGate open>`. The gate renders nothing until the first open, shows
  `ModalLoading` (a spinner on the modal backdrop, `role="status"`, portalled to
  `document.body` above the top bar and holding the scroll lock, but with no
  `data-modal-backdrop`, so the crawl and Escape only ever see the real modal) while the
  chunk loads, and keeps the modal mounted after it closes, so its state and its
  reset-on-close effects behave as before. `LazyModalGate.test.ts` lists the gated modals
  and fails when a page, card or the shell imports one statically; imports between modal
  modules are modal internals and exempt. `e2e/lazy-modals.spec.ts` checks on a desktop
  and a phone project that the Map Detail distribution modal fetches its code only on the
  first tap, behind the loading state, and not again on a reopen, and on desktop that the
  WR progression modal no longer fetches its chunk when the page renders.
- **`FavoritesSyncModal` is lazy behind `capabilities.ini`.** The ini favourites conflict
  modal renders in `Main.tsx` only with that capability, from `lazy()` inside
  `<Suspense fallback={null}>`. The web never fetches it. Desktop mounts it closed at
  startup, so its chunk is in before a conflict opens it, and nothing shows while it loads.
- **Which modals stay eager.** Each lazy boundary costs about 1 KiB gzip of app JS, so a
  modal gets its own chunk when it would otherwise sit in the entry, when its module is
  already a lazy chunk elsewhere, or when it drags a heavy dependency onto its page
  (recharts behind `CapTimeDistributionModal`, framer-motion behind `ConfirmModal` and
  `MatchEditorModal`). Small modals that a single lazy page opens stay in that page's chunk
  (`PlaytimeBreakdownModal`, `MapDownloadStatusModal`, `MapReviewsModal`,
  `PlayerReviewsModal`, `PlayerFavoritesModal`, `SlotPickerModal`, `BetModal`,
  `BackersModal`, the admin section modals). `PatreonModal` opens from a window event but is
  gated: `Main.tsx` listens for the event and opens the `LazyModalGate`. Also eager: modals that open themselves from
  an event or at boot (`AuthRequiredModal`, the
  connection `ErrorModal` in `app.tsx`) and other desktop-only modals.
- **Desktop promotion stays off the first-paint path.** Only the provider, the hook, the
  decision module and `desktopPromoStorage.ts` are eager. `DesktopPromoNavRow` is itself
  lazy and mounted only when `ambientVisible`, so phones, macOS and recent desktop users
  never fetch it; `DesktopPromoModal` is a second lazy chunk behind `LazyModalGate`,
  prefetched on the button's `pointerenter` / `focus`. `DownloadResultPromo` lazy-loads
  `DesktopAppNotice` only for eligible visitors, and the web Settings placeholder (`GameSettingsPlaceholder`) is a lazy
  per-section panel. The initial total has little headroom, so a new promo surface
  reachable from the entry follows the same pattern.
- **The Recap stays off the first paint.** Only `RecapStatusProvider`, the three routes and
  titles, the `Main.tsx` cases, the sidebar input and the two status reads in `AppLayout` and
  `Home` are eager. The banner and the popup host share one lazy chunk
  (`app/components/recap/recapEntryPoints.ts`, imported by both `Home.tsx` and `Main.tsx`, so
  two lazy imports cost one chunk), and Home imports it only while a year is featured. The
  profile chip and the privacy row ride in their pages' lazy chunks. The story is its own lazy
  chunk (`pages/recap/RecapPage.tsx` and everything under it, with Barlow Condensed through the
  broadcast fonts module), within the 120 KiB largest-lazy-chunk budget; the owner page is
  another (`RecapAdminPage`). Feature details: [recap.md](features/recap.md).
- **An `api.ts` fetcher first called from a lazy chunk moves into the entry.** `app/utils/api.ts`
  is in the entry, and Rollup keeps a fetcher there once anything imports it, lazy callers
  included. With little headroom, the Recap's lazy-only reads and writes are built on the
  already-exported `apiGet` / `apiRequest` inside their own chunks instead
  ([api.md](api.md#recap)). Do the same for a new call only a lazy surface makes. A whole
  domain only lazy surfaces call gets its own module, which `api.ts` re-exports so importers and
  tests stay unchanged: `app/utils/mapUploadsApi.ts` and `app/utils/rushApi.ts`.
  `app/utils/dailyMapApi.ts` isn't re-exported at all: its callers import it directly.
- **Home's Map of the Day card, Your Progress and closing-soon strip are lazy.** Home is in the
  entry, so `DailyMapCard`, `PersonalProgressSnapshot` and `ClosingSoonBanner` load as their own
  chunks and leave room for the rest. Home reserves the card's height while it loads
  ([home.md](features/home.md#map-of-the-day-card)), shows `ProgressPlaceholder` for Your Progress,
  and asks for that chunk as soon as a player is signed in.
- **A lazy chunk with CSS costs entry bytes too.** The entry's preload map names every
  dynamically imported chunk and its CSS, so a new lazy import (or a lazy file that gains a
  stylesheet) adds a few bytes to the entry, and hashed file names move its gzip size by roughly
  ±15 bytes between builds. A new Tailwind utility anywhere under `app/` lands in the initial
  stylesheet, lazy files included: lazy surfaces style with existing classes or their own lazy
  CSS ([styling.md](styling.md#story-palettes-recap)).
- **`vendor-react` chunk.** `manualChunks` in `vite.config.web.ts` pins `react`,
  `react-dom`, `scheduler` and `@radix-ui/*` into one chunk so it survives deploys in the
  browser cache. Do not widen it to all of `node_modules` (it would pull recharts,
  framer-motion and react-markdown onto the first-paint path), and do not split radix away
  from react-dom (risks a production-only "cannot access before initialization"). Smoke
  test chunking changes with `preview:web`; `dev:web` cannot reproduce a TDZ split
  failure.
- **Bundled art** in `app/assets/` ships as WebP; the PNGs beside it are the editable
  sources. Regenerate with `node scripts/optimize-assets.mjs` and commit both.
  `app/public/` stays PNG (favicons, PWA icons, OG card), which scrapers and manifests
  require.
- **CSS runtime cost** is a separate budget (compositor, RAM, CPU): no per-row
  `backdrop-blur`, no per-row infinite animations, and card faces mount only while DataTable
  shows cards. Rules in [styling.md](styling.md).

`npm run check:bundle` (`scripts/check-web-bundle.mjs`) reads
`dist-web/.vite/manifest.json` and measures the real initial payload (entry plus its
transitive static imports plus their CSS), gzip. Run it after touching imports or
platform gates.

| Budget | Limit |
|---|---|
| Initial JS | 200 KiB |
| Initial CSS | 40 KiB |
| Initial total | 234 KiB |
| Largest lazy chunk (and each stream scene chunk) | 120 KiB |
| App JS (every JS file except those only the stream scene pages load) | 1200 KiB |
| Stream scene JS (files reachable only from the scene root) | 120 KiB |

It also asserts `dist-web/index.html`: exactly one module script, at least one
`<link rel="stylesheet">`, an entry chunk of at least 50 KiB gzip, both
`<!--utbt-head-*-->` markers in order, and every `/assets/` tag after
`<!--utbt-head-end-->`.

## Entry wiring

One `app/index.html` serves both targets. It names `/renderer-web.tsx` directly; the
desktop build rewrites that `src` to `/renderer-desktop.tsx` with the `rendererEntry()`
plugin in `vite.entry.ts`, which throws if the expected string is missing.

Keep the entry statically named; do not reintroduce a dynamic-import dispatcher. Vite
finds the entry by parsing `index.html`, and only a statically named entry gets its
stylesheet `<link>` and modulepreload hints in the document. Behind a runtime `import()`
the browser sees neither until the shim has run: two extra serial round trips before
paint, and CSS injected by JavaScript. The 50 KiB entry floor in `check:bundle` exists to
catch that regression.

`index.html` also carries the inline pre-paint script, which runs before either entry and
sets the root's `data-theme`, `dark` and `data-season` from storage and the URL, so the first
frame is already in the right palette on both targets. Its season part (previews, the
`utbt:season:v2` cache, the month and hemisphere fallback, and the inline lists that
`app/prePaint.test.ts` holds to the registries) is in
[styling.md](styling.md#storage-pre-paint-and-the-e2e-pin). It skips the stream paths
([No seasonal look](#pre-shell-routes)). The logo is not pre-painted: React picks it from the
first render, and the web boot screen shows the holiday logo too.

## Home Screen app (PWA)

- `app/public/site.webmanifest`: `id: "/"` (stable, so a reinstall keeps the same app),
  `display: standalone`, `orientation: any`, the name, `#070b12` colours and the 192, 512
  and maskable icons.
- `app/index.html` declares `apple-mobile-web-app-capable`, `mobile-web-app-capable`,
  `apple-mobile-web-app-status-bar-style: black` (see Status bar above) and
  `apple-mobile-web-app-title` (`UTBT`). The viewport keeps `viewport-fit=cover` and allows
  pinch zoom: never add `maximum-scale` or `user-scalable=no`. No iOS launch-screen
  images.
- `e2e/mobile/shell.spec.ts` checks the served manifest and head tags.

## SEO and link previews

Crawlers, Discord's unfurler included, never run JavaScript. The deployed site serves each
HTML document with per-URL metadata already injected; the build ships the static half:

- **`app/public/`** (web only; `electron.vite.config.ts` sets `publicDir: false`):
  favicons, `apple-touch-icon`, maskable icon, `site.webmanifest`, `robots.txt`,
  `og-default.png` (the 1200×630 fallback card) and `route-contract.json`.
- **`route-contract.json`** is the path → entity table, generated from the same route list
  as `routes.ts` and shipped in the build so a frontend deploy keeps per-URL metadata in
  sync. `routes.contract.test.ts` fails if the two drift. The `compare` kind (`/compare`) is
  the one route whose preview depends on the query: it is built from the `runs` list alone,
  with the page title's label form but runs ordered fastest first, the map's preview image,
  and `noindex`.
- **`vite.config.web.ts`** has a `transformIndexHtml` plugin that grafts the icon links and
  a default tag block onto the head between `<!--utbt-head-start-->` and
  `<!--utbt-head-end-->`, lifting the shell's `<title>`, `description` and `theme-color`
  out of `app/index.html` so the document never carries duplicates. The deployed site
  replaces everything between the markers per URL and falls back to the plain
  `dist-web/index.html` when it cannot, so never remove the markers.

Client-side, `useDocumentMeta` (called from `Main.tsx`) keeps the tab title and
`<link rel="canonical">` in step with navigation (`canonicalPath`: the compare page's canonical
keeps only its `runs`, sorted, like the preview's), and detail pages call
`useDocumentTitle` to refine the title once their payload lands. `og:*` is deliberately not
updated client-side: crawlers never see it.

`VITE_SITE_ORIGIN` (default `https://utbt.net`) sets the origin baked into the default
canonical and image URLs at build time (`vite.config.web.ts`) and, through
`import.meta.env`, the origin of shareable links on both targets. `app/utils/siteOrigin.ts`
(`SITE_ORIGIN`, trailing slash dropped) is the one renderer helper for it: match links
(`matchLinks.ts`), scene links (`streamScenes.ts`), Compare links (`shareLink.ts`) and Recap
links all import it. `lib/main/app.ts`'s own `SITE_ORIGIN` is the main process's CSP frame
origin, a different thing.

### Recap routes

`/recap`, `/recap/<year>` and `/recap/<year>/<playerId>` are the contract kinds `recap`,
`recap-year` and `recap-player` (params `year`, `playerId`). As the launcher sees them:

- **Before a year is released** the deployed site answers these paths exactly as it answers any
  route it can't resolve: the generic shell meta and `og-default.png`. The launcher route still
  renders, finds no live status and returns Home.
- **Once released**, a player Recap link previews as "<alias>'s UTBT Recap <year>" with the
  headline numbers and a wide share card, and carries `noindex, follow` (it duplicates the
  profile, and players can hide it); `/recap` and `/recap/<year>` preview as "UTBT Recap
  <year>" and are indexable. The meta is the server's, never client-side.
- All three stay crawlable in `app/public/robots.txt` (`routes.contract.test.ts` checks it);
  the player link's `noindex` comes from the served meta, not from robots.
- The owner page `/admin/recap` is an `admin` path, kept off crawlers by `Disallow: /admin`.
- Don't paste a Recap link anywhere that unfurls before the release: an unfurler caches the
  generic preview for hours.

## Hosting and stale chunks

The web build is a SPA: unknown paths must resolve to the app (Vite dev/preview do this
locally). `.github/workflows/web.yml` builds `dist-web/` and publishes it; how production
serves it lives outside this repo.

Assets are content-hashed and pages lazy-load, so a tab opened before a deploy can ask for a
chunk the new release no longer has. Two layers cover that: the deploy copies the previous
release's `assets/` into each new release (no-clobber, pruned after 30 days), and
`renderer-web.tsx` listens for Vite's `vite:preloadError` and reloads once
(sessionStorage key `utbt:chunkReloadedAt`, at most once a minute) to pick up the fresh
`index.html`. It ignores failures of the seasonal decorations chunk
(`isSeasonalDecorChunkError` in `app/seasonal/lazyDecor.tsx`); those decorations just stay
away. The exemption covers every entry's ambient layer, glyph and burst, which all live in that
one chunk; the chunk is never modulepreloaded by `index.html`.
