# Game integration

How the desktop app works with the UT99 install: finding and validating it, patches,
launching and joining servers, map and demo files written into it, the demo watcher,
game profiles, and the custom window chrome. Read it before touching any of those flows.
Main-process mechanics (path safety, config storage, ini access, cams, CSP, close-to-tray)
are in [lib/main/README.md](../../lib/main/README.md), channels in
[lib/conveyor/README.md](../../lib/conveyor/README.md), the settings panels and ini keys in
[the settings README](../../app/components/pages/settings/README.md), and the demo upload
and map download endpoints in [api.md](../api.md). The old all-users launcher copy is
launcher packaging, not the game: lib/main/README.md.

## Where the code lives

| Path | Holds |
|---|---|
| `lib/main/game-service.ts` | install validation, standalone launch, `isGameRunning`, `joinRunningGame` (hands a link to the running game), game profiles; Vitest covers Browse profiles and reserved names |
| `lib/main/installation-service.ts`, `lib/main/patch-service.ts` | UT99 ISO download (cancel tested in Vitest) and setup, patch download, verify and extract |
| `app/utils/ut99Install.ts` | the download-then-install flow behind a `Ut99InstallPort`, the cancel error and `isUt99DownloadCancelled`; Vitest |
| `lib/main/demo-watcher-service.ts` | the demo watcher: detection, cap checks, upload, durable retry, upload log; Vitest covers the upload's sign-in refresh and outcome |
| `lib/main/game-processes.ts` | pure `tasklist` parsing that keeps cam PIDs out of `isGameRunning`, and `runningGameJoinUrl` for the running-game link; Vitest |
| `lib/conveyor/handlers/` | `game-handler.ts` (launch, running-game join, ping), `app-handler.ts` (install, patches, profiles, demo log), `maps-handler.ts` and `demos-handler.ts` (writes into the install), `window-handler.ts` |
| `app/components/main/Main.tsx` | `installationStatus`, `validateInstallation`, the install banner |
| `app/components/pages/GameInstallationSettings.tsx` | Settings → Installation: ISO installer, folder picker, patch list |
| `app/utils/serverJoin.ts` | pure Join/Spec/Play decisions (running check, `User.ini` class writes) behind a `GameLaunchPort`; Vitest |
| `app/hooks/useServerJoin.ts` | `useServerJoin` (Join/Spec for the server browser and Home, with the notice it shows) and `launchStandaloneGame` (sidebar Play) |
| `app/components/layout/sidebar/SidebarActions.tsx` | sidebar Join Server and Play |
| `app/components/pages/ServerBrowserPage.tsx`, `app/components/pages/servers/`, `app/utils/server-utils.ts` | the Servers page: its table and cards, cells, columns, synced group header and tutorial, and the pure sections, filters and labels (Vitest beside each) |
| `app/utils/joinEmpty.ts`, `pages/servers/JoinEmptyButton.tsx`, `JoinEmptyView.tsx`, `JoinEmptyModal.tsx` | Join empty server: which servers it counts, the random pick and the join (`joinEmpty.test.ts`), the button and the web count line (`JoinEmptyButton.test.tsx`), the window (`JoinEmptyView.test.tsx`; the modal is lazy) |
| `app/platform/` | capability flags, `saveMapZip` / `saveDemoFile` with their web fallbacks, the gateway server list (normaliser tested in `gateway.test.ts`) |
| `app/hooks/useMapDownload.ts`, `app/hooks/useDemoDownload.ts`, `app/components/shared/` | download state, and the `*DownloadStatusModal` reason → message tables |
| `app/components/window/` | titlebar, window controls, the Game Profiles and Demo Uploads modals; desktop only |

## The install

### Choosing and validating

- The path and the installed patch are launcher config (`ut99InstallPath`,
  `installedPatch`). Changing the path clears `installedPatch`, and an install without one
  is invalid, so set the path only through `validateAndSetInstallPath`, never the raw
  `setUt99InstallPath` channel.
- A folder is an install when it has `System`, `Textures`, `Maps`, `Music`, `Sounds` and
  `System/UnrealTournament.exe`, `User.ini`, `UnrealTournament.ini`.
- The version is the MD5 of `System/UnrealTournament.exe` matched against the gateway's
  active patches (`GET /patches`, `exe_md5` → `tag`, through the main-process
  `gatewayService`). No match is the tag `'Unsupported'`. `installedPatch.sha256` holds
  that MD5 despite its name.
- **Browse** (`selectInstallDirectory`, then `validateAndSetInstallPath(path)`) checks the
  layout, stores path and patch, restarts the demo watcher, makes sure the folder has its
  `Original` / `Default` profile pair (below), sends
  `installation-path-updated`, then downloads the custom announcer to
  `Sounds/Announcer.uax` from the gateway's `/assets/ut/Announcer.uax` with progress
  events. An announcer failure only logs.
- **The folder's profile pair.** Browse snapshots the ini files into an `Original` and a
  `Default` profile, named with the first free `Original`, `Original (1)`, … (the same for
  `Default`), and stamps each with `install.json` (`{ installPath, role }`) in its profile
  folder. Browse on a folder that already has a stamped pair (the path compared resolved,
  and case-insensitively on Windows) reuses it and recreates only a missing half. The
  folder's `Default` becomes active, without copying it over the install, unless the
  browsed folder is the current one and the active profile still exists; then the active
  profile stays. Profiles made before the stamp existed match no folder, so the first
  Browse after updating adds one stamped pair.
- **`validateCurrentInstallation()`** re-checks the stored path: `{ valid: false }` when
  the path, the patch or a required file is missing; `{ valid: true, version:
  'Unsupported' }` (and stored) when the hash matches no active patch; the stored tag when
  the gateway is unreachable, so offline launches stay valid. Every call hashes the exe and
  asks the gateway.

### `installationStatus`

`Main.tsx` turns the answer into `'valid'`, `'unsupported'` (version `'Unsupported'`) or
`'no-install'` (not valid, or the call threw). It validates on mount and 500 ms after a
patch `complete` or `installation-path-updated`; nothing polls, so an install removed
while the app runs reads valid until then. On web it stays `null`: `validateInstallation`
returns early without `capabilities.install`, so no banner shows.

| | `valid` | `unsupported` | `no-install` |
|---|---|---|---|
| Join, Spec, sidebar Play, Join empty server | enabled; Join also needs a free slot | disabled, tooltip "Unsupported game version" | disabled, "No valid UT99 installation found" |
| `InstallationBanner` (opens Settings at `game-installation`) | hidden | shown | shown |
| Game settings sections, titlebar Game Profiles | enabled | disabled | disabled |
| Map and demo saves (main side, re-validated per call) | written | written (`valid: true`) | refused `no-install` |

Settings → Demos uses its own rule: disabled while no path is stored or the stored patch
is `'Unsupported'`.

### Installing UT99 and patches

- **Download & Install UT99** shows `GameInstallLegalModal`, then `downloadUt99Iso`
  fetches the GOTY CD1 ISO from archive.org into `{temp}/utbt-ut99/` and checks its MD5
  (a cached ISO that matches skips the download; progress on `iso-download-progress`).
  `mountAndRunUt99Iso` mounts it with PowerShell `Mount-DiskImage`, runs `Setup.exe`,
  waits, and always unmounts. The installer never sets the path: the user browses to the
  folder afterwards.
- **Cancel.** `cancelUt99Download` aborts only the download (the request, or the check of
  a cached ISO) and removes the partial ISO; `downloadUt99Iso` then rejects with an
  `AbortError` whose message is `UT99 download cancelled`. Across IPC only the message
  survives, so the renderer tests it with `isUt99DownloadCancelled`. Settings →
  Installation runs the flow through `runUt99Install`, which ends idle with "Cancelled",
  the error, or the browse hint, and never mounts after a cancel. Cancel shows only while
  downloading; the installer step can't be cancelled.
- **Patches.** `fetchPatches` lists the active gateway patches. `installPatch` reuses
  `{userData}/patch-cache/<asset_name>` when its SHA-256 matches, else downloads and
  verifies it, extracts over the install root (an entry escaping the root fails the
  install), then stores the new exe MD5 and tag. Status arrives on `patch-install-status`
  (`verifying`, `downloading`, `extracting`, `complete`, `error`), progress on
  `patch-install-progress`. A patch with `channel === 'rc'` asks for confirmation first.

## Launching and joining

- Every entry point goes through `app/utils/serverJoin.ts`: the server browser and Home
  (with its favorite servers card) call `useServerJoin().join`, the sidebar Play calls
  `launchStandaloneGame`. Both return early without `capabilities.game`, and the buttons
  render only with it, so web shows no Join, Spec or Play. Add a new launch entry point
  through them, never with direct `window.conveyor` calls.
- **Play** (sidebar) first resets `User.ini` `[DefaultPlayer]` to a player (below), then
  `game.launchGameStandalone()` spawns `System/UnrealTournament.exe` detached, with
  `System` as the working directory. A launch failure only logs.
- **Join / Spec** (Play and Watch on the Servers page rows, Home's favorite servers card)
  hand the link to the game when it runs (below). With the game closed, they write
  `User.ini` `[DefaultPlayer]`, then call `game.launchGame(ip, hostport)`:
  - Spec sets `OverrideClass=Botpack.CHSpectator`.
  - Join and Play clear `OverrideClass`, and clear `Class` when it is `Botpack.CHSpectator`,
    so a Spec never carries over into a later Join or Play.
- **`launchGame`** (main) checks the stored path and exe, requires `ip` to match
  `^[a-zA-Z0-9.-]+$`, and spawns the exe with `unreal://<ip>:<port>` as its only argument.
  The schema requires a positive integer port, so a server whose `hostport` normalised to
  `0` fails before main runs. Join passes no password or URL options except the hold and join
  options (below), which only Play together and the Map of the Day's Play button send, and the follow option, which only a Watch on a
  person sends; the stream cams are the only launch that sends a server password
  (lib/main/README.md).
- **The hold and join options.** `joinServer(port, server, asSpectator, { syncJoin, syncHold })`
  passes `syncJoin` (`<account id>-<nonce>`) and `syncHold` (the hold id, 16 lowercase hex
  characters), each `null` when absent, to both `launchGame` and `joinRunningGame`, so they reach
  the game whether it runs or not. Main appends `?SyncHold=<id>` then `?SyncJoin=<value>` after any
  class option, so the join option stays last, and refuses any other shape. Play together sends
  both ([friends.md](friends.md#play-together)). The Map of the Day sends both with a partner and
  the hold alone without one ([map-of-the-day.md](map-of-the-day.md#play-button)). Watch sends neither.
- **The follow option.** `joinServer(…, true, { follow })` passes `follow` (a player's account id,
  digits only, up to 25) as the last argument of `launchGame` and `joinRunningGame`, or `null`; a
  Join as a player always passes `null`. Main appends `?UTBTFollow=<id>` last, and refuses any other
  shape. The game then views that player as a spectator and finds them again when they come back,
  also on another server of their sync group, until the spectator picks another view. A Watch that
  starts from a person sends it: the Friends dock, "Watch <name> instead" and a synced group's
  server picker on a one-player server ([friends.md](friends.md#watch)). The Servers page row's
  Watch sends none. The closed-game path still writes the spectator class to `User.ini`, and no
  Watch sends `UTBTSpectator=True`, which marks a stream cam.
- **Play together always lands you in the game.** With the game closed it starts Unreal Tournament
  on the held server as a player; with it open it switches the running game to that server with no
  ini write and never closes it. Both carry the hold and the link request. Its third step reads
  "Starting Unreal Tournament" or "Switching your game to the server" from one `isGameRunning`
  check when Play together starts. `playWithGame.test.ts` locks both paths through
  `runPlayTogether` and `joinServer`, and `e2e/play-together.spec.ts` (on
  `e2e/playWithHarness.html`) through the dialog.
- `joinServer` returns `launched` (game was closed), `joined` (link handed to the running
  game) or `busy` (another Join or Spec is still in flight). `useServerJoin` shows no notice
  for any of them. It holds one `notice` (`{ title, message }`) for a thrown error only
  ("Launch Error"). The Servers page shows it in its `ErrorModal`, Home in a `Modal`.
- **Ping.** `pingServer` accepts IPv4 only (schema) and runs one `ping` with a 1 s
  timeout; `999` means failed. The server browser pings unique IPs six at a time after
  each fetch, behind `capabilities.ping`.
- **The Servers page** (`ServerBrowserPage.tsx`, cells in `pages/servers/ServerCells.tsx`,
  table rows in `pages/servers/ServerTableRow.tsx`, columns in `pages/servers/serverColumns.ts`,
  spectator list in `pages/servers/SpectatorList.tsx`, rules in `app/utils/server-utils.ts`). It is built
  for one-slot certified servers. One dense table, Playing now (below), rows about 48 px. Empty
  servers aren't listed: Join empty server (below) takes their place.
  - Columns: a square map thumbnail (decorative), the map, the server, the player, watching,
    ping (desktop only, `capabilities.ping`) and the actions. There is no column menu and no
    sort header; the sections set the order.
  - **Server**: the region's flag (`ServerFlag`), an image from `regionFlagUrl(region)`, never an
    emoji (Windows draws flag emoji as two letters). `regionFlagCode` reads the country at the
    start of `region`, so a city after it ("US Miami", "United States, Miami") gets the country's
    flag. Its tooltip and accessible name are the full name, `serverFullName(server)`: the region,
    then the name from the hostname ("Germany · Certified Server #1"); on touch a tap shows the
    tooltip. A region with no flag (unknown, missing, or "Middle East") shows the short label as
    before: `serverLabel(server)`, the region code and the number from the name ("ATL 4",
    "US-MIA 2"; `regionCode` maps the `region` field, a city after a country, also a two-word one,
    gets three letters), else `displayServerName`, which is also its tooltip. `serverLabel` still
    names the favourite star ("Favorite DE 7") and stays searchable. `getRegionFlag` (Home's
    favourite servers card, the cap page) keeps its Antarctica fallback. A server that isn't one-slot certified (`isOneSlotServer`: certified, not
    tournament, `max_players` 1) gets a small type label from `getServerType` (Certified, Duel or
    Casual), read from `ruleset` and `tournament`, never from the name. A lock labelled
    "Password required" follows when `password_protected` is true: an icon with a tooltip on a
    mouse, the words on touch.
  - **Player**: the player through `PlayerInfo`, with the friend icon after a friend's name
    (below), or "Free" on an empty member of a synced group. A server that isn't one-slot lists its first player
    (a friend first), then "+N", then its slots ("3/12").
  - **Watching**: the spectator count with an eye ("2 watching"), empty when nobody watches.
    When the row lists spectators (`spectatorsOf`: players with `is_spectator`, by name), the
    count is a button (`SpectatorList`, a non-modal dropdown menu) that opens their names under
    "N spectators", each through `PlayerInfo`. A mouse opens it on hover (it closes 150 ms after
    the pointer leaves both) and pins it with a click; a second click, Escape or a click outside
    closes it; touch and the keyboard open it like any menu. The UTBT Spectator Bot
    (`SPECTATOR_BOT_ID`) shows as "UTBT Spectator Bot" with the Twitch mark, a menu item that
    opens its stream (`SPECTATOR_BOT_STREAM`) through `openExternal`. A count with no names is the
    plain eye and count.
  - **Ping**: three bars and the ms. A failed (`999`) or missing ping is unknown ("—").
  - **Actions**: one button and the favourite star. The row's actions (`serverRowActions`) are
    Play on a server with a free slot, then, on an occupied one, an action that follows the
    player's Sync Privacy towards you (`togetherAction`: Play together, Ask to play, or a disabled
    Not joinable; `rowPick` and `togetherButton`, [friends.md](friends.md#the-buttons)), then
    Watch. A single action is a plain button. Two or more become one split button
    (`shared/SplitActionButton.tsx`, F81): the first action that can run leads, and the arrow
    beside it ("Join options for <server>") opens a menu of every action, a disabled one with its
    reason under it. So a duel server with a free slot shows Play, with Play together and Watch
    in its menu, and an occupied row where nobody is joinable leads with Watch. Play and Watch
    need `capabilities.game` and a valid install, and say why in their tooltip when disabled
    (the arrow is disabled too when nothing can run). The web and the phone cards show only the
    star. A member row of a synced group shows only the star (`ServerRowActions` drops its
    actions on any server with a `sync_group`): its group's header carries the group's split
    button. The together action's label and tooltip come from `RowTogether.label` and
    `RowTogether.tooltip`.
  - **Fit.** The Actions column is `ACTIONS_WIDTH_REM` (12 rem): the widest split button
    ("Play together" and its arrow), then the star, with the cell's padding, so they never
    overlap at 1280×720 or 1920×1080 with the sidebar expanded or collapsed. Watching is 5.5 rem
    and the map's floor (`MAP_FLOOR_REM`) 8 rem; ping keeps 6 rem for "998 ms". Row buttons never
    wrap their label, and the actions never wrap: every row and group header keeps its buttons
    on one line (F81).
- **One table.** `buildServerSections(servers, filters, friendIds)` returns Playing now
  (synced groups first, ordered by their best ping, then the other occupied servers by ping) and
  `free` (empty servers outside a synced group, by ping), which only Join empty server counts. An
  unknown ping sorts last, then the server label. A server counts as occupied when
  `player_count` is above 0; spectators alone leave it free. `playingRows(sections)` gives the
  rows (a group header, a server), which the table and its cards both render, so card N always
  matches row N. The table sits in `section[data-server-table="playing"]` under an `h2`
  (`data-server-section`): a tinted icon, the name and muted counts (`playingCounts`), then a
  hairline rule. It counts players and servers ("Playing now · 13 players on 11 servers", group
  members included), singular for one; empty, its heading is its name alone. There are no
  divider rows and no Free table. Filters and search apply to it. Empty, it shows one line
  (`playingEmptyLine`): "No servers with players match your filters." with a filter on, else
  "Nobody is playing right now." The Join empty server row sits right above it, so the empty
  table doesn't repeat the button. The tutorial's sections step points at
  the Playing now heading. In the table every row has one cell per column, never a spanning cell,
  because the mobile crawl compares only full rows with the cards.
- **Join empty server** (desktop app, signed in or not). A button on its own row directly above
  Playing now, below the search and filter chips (`JoinEmptyBar`), the page's primary action. It
  takes the accent tint of the other join actions (`JOIN_EMPTY_BUTTON_CLASS`, as the sidebar's
  Join Server). The free count follows it in muted text, the web's line ("32 servers free right now",
  `freeServers(servers).length`: `buildServerSections` with no filters, so the page's filters
  never change it; hidden until the first list read). It is disabled with the install reasons
  above (`gameDisabledReason`) or with "No server is free right now." at 0
  (`joinEmptyReason`). It opens a window (`JoinEmptyModal`, lazy) that reads the server list
  fresh and pings the rest (`useFreshServers`, shared with the Play with window), and shows the
  region picker ([friends.md](friends.md#play-together), "One component for both windows") without any hold or link:
  - **Simple view:** regions with flag, name, "<N> free" and best ping, the best preselected.
    They count the free certified servers with no tournament or password (`emptyChoices`). When
    casual servers are free too, a Certified / Casual switch ("Server type") shows above the
    regions, Certified first; only casual servers free lists them with no switch (`firstKind`).
    Join picks a random server of the region (`pickEmptyServer`, the random source a prop).
  - **Choose a specific server** lists every free server of the selected region
    (`useRegionPicker`'s third argument, `regionServers`), tournament, casual and password ones
    included, with their type label, lock and map, favourites first with a star
    (`specificChoices`), each part by ping. "Choose a region instead" goes back.
  - **Joining** goes through `joinEmptyServer`, which is `joinServer(port, server, false)` with
    no hold or join option, the same call as a row's Play: the game starts on the server when
    closed, or the running game switches to it. A password server is joined the same way and
    the game asks for the password, as a row's Play did. The window closes once the game has the
    server; a failed launch shows its message in the window, a second Join while one starts says
    "Another Join is still starting. Try again in a moment."
  - **Sync Privacy**, signed in, at the bottom ([friends.md](friends.md#servers-page)).
- **The web and phones** have no button and no window. The same row shows the count line alone
  (`FreeNowLine`): "32 servers free right now", "1 server free right now", "No servers free
  right now".
- **Synced groups.** Servers whose rows share a `sync_group` ([api.md](../api.md)) form one
  block in Playing now, never a map grouping. The header row (`pages/servers/ServerGroup.tsx`)
  has no map. In the table the sync icon and "Synced group" (`SyncedGroupTitle`) sit in the Map
  column, the servers count in Server and the other counts in Player, and the Actions cell holds
  the group's split button (`groupActions`): the together action (the same three states, for
  the best player in the group: `groupPick`; Ask to play opens a picker of the group's players)
  and Watch (a picker of its occupied servers), on the desktop app (`GroupActions`,
  [friends.md](friends.md#a-synced-group)); the member rows have only the star; a card shows the
  same as one line (`SyncedGroupHeader`), with no action. `syncedGroupCounts(group)` gives two
  texts: its servers ("3 servers", `member_count` raised to the listed count) and
  "<N> playing (<M> friends)", "(1 friend)" for one, or just "<N> playing" with no friends or
  signed out (players, never spectators; friends are players or spectators). There is no free
  count and no dots. Each count stays on one line (`SyncedGroupCounts` never wraps); in the table
  the Server and Player cells of a group row let it run into the empty Watching and Ping cells
  beside them rather than wrap. The counts cover
  every listed member, also those the filters hide. The member rows follow, occupied first, each
  part by ping, tinted and edged, each showing its own map. A group whose members all fail the
  filters shows nothing; a partly filtered one shows the members that pass. There is no group
  detail.
- **Filters** (`FilterState`): one search over maps, server names and labels, regions and
  player names (`searchTerm`, at most 64 characters, case ignored); a Region chip row (All and
  each region present, labelled by code with the region as the tooltip; one region at a time);
  and two toggles, "Friends playing" (signed in only, below) and "Synced". The chips scroll
  sideways on a narrow screen. Saved filters (presets) store the filters only.
  `sanitizeServerFilters` loads any saved state: the old type, capacity and favourites filters
  and the sort are dropped, regions are bounded (32, each 1-64 characters), and a toggle is on
  only when it is exactly `true`.
- **Friends.** Signed in, a friend's name is followed by the friend icon (`PlayerInfo`'s `friend`)
  in the rows, cards, group pickers and spectator list, and "Friends playing" (`friendsOnly`) keeps the servers with
  a friend on them. Signed out, or before the first read of your friends lands, neither shows
  and a saved `friendsOnly` does nothing. The page
  reads `/sync/me` every 30 s through `useSyncMe`, and again each time it reads the server list
  (the refresh button and the 60 s auto-refresh), so the row buttons follow both
  ([friends.md](friends.md#servers-page)).
- **Phone cards.** On touch, each table shows only when every non-decorative column fits;
  otherwise each row is a stacked card: the thumbnail, the map over the player or Free, the
  flag (with its type label and lock; a tap shows the full name) over the ping and watching (a
  tap opens the spectator list), and the star. Playing now stays one card list under the same
  heading; group headers span the card grid. There is no expand panel, no sort control and
  no Play, Watch or Join empty server. The body has no tap action, as there is no server page.
- **Tests.** `server-utils.test.ts` (the one table, its title and empty line, the free list, grouping and
  its counts with 0, 1 and several friends, sort, region, toggles, search, old saved filters,
  labels, flags and full names, spectators), `pages/servers/ServerCells.test.tsx` (Play and Watch
  per row, the Play together slot's labels and tooltips, the Friend icon after the name, multi-slot players, the
  flag with its full name and the unknown-region fallback, the watching count and its list
  button), `pages/servers/SpectatorList.test.tsx` (the names, the Friend icon, the bot and its stream),
  `playTogether.test.ts` (each button state on rows and group headers, the group's
  best-player order, a mixed group going straight in, and what the group pickers list),
  `pages/servers/GroupPickers.test.tsx` (the group header's buttons, the player picker's states
  and the server picker, the Friend icon in both), `pages/servers/serversTutorialSteps.test.ts` (the group step, the Join empty server step where the Free step was),
  `joinEmpty.test.ts`, `pages/servers/JoinEmptyButton.test.tsx` and `JoinEmptyView.test.tsx` (Join empty server, above),
  `pages/servers/ServerGroup.test.tsx` (the counts, no map),
  `pages/servers/serverColumns.test.ts` (every desktop column fits 1280 px with the sidebar
  expanded); `e2e/servers-page.spec.ts` (the one table with its heading and counts, no Free table,
  the web's count line and no button, the empty line, groups, flags and their tooltip, the unknown region, the spectator list on hover and
  click with the bot's stream, filters, the Friend icon after the name, a friend's long name, title
  and tag fitting at 1280×720 and 1920×1080, the 1280×720 and 1920×1080 fit of the
  table, a 360 px phone (also a friend's card with its tag), and "the page fits": at both sizes with the sidebar expanded and
  collapsed, the group counts stay on one line and the friends pill clears the last row; then
  `e2e/serverRowsHarness.html` renders the desktop app's rows in one table, with Play together,
  Ask to play, Not joinable, Watch, the star, flags, spectator lists, Friend icons after long names
  with titles and a multi-slot row, the
  group header's split button and its member rows with only the star, at the table's real
  width, and no two row or header buttons overlap or stack on two lines and nothing leaves its
  cell),
  `e2e/play-together.spec.ts` (on `e2e/groupPickersHarness.html`: the group button's three
  states, both pickers with their help line, the Ask tooltip and a friend's tag, choosing a player
  into the ask and a server to watch),
  `e2e/desktop-promo-servers.spec.ts` (type label and lock),
  `e2e/join-empty-server.spec.ts` (on `e2e/joinEmptyHarness.html`: Join through a region with the
  game closed and open, the Casual switch, a specific server with the favourite star, the
  tournament and password marks and the password server's join, Sync Privacy saving and its
  error, and the window at 1280×720) and
  `e2e/mobile/player-server-cards.spec.ts` (the cards: flags with a tap tooltip, the spectator
  list on tap, Playing now only and the count line).

### The game already running

- `gameService.isGameRunning()` lists `UnrealTournament.exe` with `tasklist` and ignores
  stream-cam PIDs (`game-processes.ts`), so cams never count as the player's game.
- The server browser's 60 s auto-refresh skips while the game runs.
- `startBackgroundGamePoller` (`favorites-handler.ts`, every 5 s from main) sends
  `favorites:game-closed` on a running → stopped edge; map favorites re-read the ini then
  ([api.md](../api.md)).
- Join and Spec check it first. While the game runs, they write no ini and call
  `game.joinRunningGame(ip, hostport, asSpectator, syncJoin, syncHold, follow)`, which hands the running game the link
  and starts no second client (lib/main/README.md). The link carries the class: Spec joins
  as a spectator, Join as a player, even in a game that started as a spectator.
- Limit: the link sends only `OverrideClass` (and `SyncHold` and `SyncJoin` for Play together and the Map of the Day, `UTBTFollow` for a Watch on a person). A game that holds `Class=Botpack.CHSpectator`
  keeps it on a running-game Join; only the closed-game path resets `Class`.
- The channel refuses while stream cams run, since the link could reach a cam instead of
  the player's game; its error shows as the "Launch Error" notice.
- While another Join or Spec is still in flight, a click returns `busy` and does nothing.
- Nothing checks it before Play, a profile switch or a settings write, so a second Play
  still starts a second client.

## Files written into the install

Map ZIPs and downloaded demos go through `app/platform/downloads.ts`, which carries the web
fallback; call it, not the `maps` / `demos` channels.

| Function | Desktop | Web |
|---|---|---|
| `saveMapZip(mapName, bytes)` | `extractMapToInstall`: unzip into the install root (the ZIP is laid out like an install); existing files are never overwritten and come back in `skipped` | browser download `<map>.zip`, `ok` with empty lists |
| `saveDemoFile(filename, bytes)` | `saveDemoToSystem`: write `{install}/System/<name>.dem` (`/\:*?"<>\|` → `_`, `.dem` appended), replacing a same-named file | browser download |

- Both handlers re-validate the install and refuse `no-install`; `'Unsupported'` passes.
  Other reasons: map `empty-zip`, `extract-error` (zip-lib also refuses entries outside the
  folder); demo `empty`, `write-error`. `useMapDownload` adds `fetch-error`, `timeout` and
  `http-<status>`; `useDemoDownload` reports any thrown error as `fetch-error`. Give every
  new reason a line in the matching status modal.
- `useDemoDownload` names files `<map>__<time>__<alias>.dem` (time like `01-23-456`). The
  demo watcher's filename pattern never matches that, so a downloaded demo is never
  uploaded.

## Demo watcher

`demoWatcherService` runs in main. `createAppWindow` starts it; it restarts whenever the
install path or the Demos settings change. Settings → Demos stores
`autoUpload` (`Never` | `Personal Bests Only` | `World Records Only`, default `Never`)
and `postUploadAction` / `discardDemoAction` (`Do Nothing` | `Move to Folder` | `Delete`)
through `app.setDemoWatcherConfig`, and the game's own recording switch `AutoDemoRec` in
`UTBT_UserSettings.ini`.

### Detection

- chokidar watches `{install}/System` (depth 0, initial files ignored, `awaitWriteFinish`
  2 s). Under OneDrive or a `\Desktop\` folder it polls every second instead, because
  native events are unreliable there.
- Only the game recorder's names count:
  `CTF-BT…__<MMm_SSs_mmmms | HHHh_MMm_SSs_mmmms>__YYYY-MM-DD-HHhMMm_Run<N>.dem`
  (`DEMO_REGEX` in `handleNewFile`). The map is the first `__` part, the time the second.
- A demo's identity is the fingerprint `lowercased path|size|mtime`. A fingerprint that
  finished (`uploaded`, `discarded`, `rejected`) is skipped for 24 h. Duplicate `add`
  events within 3 s and a file already in flight are dropped.
- Every start and restart rescans `.dem` files in `System` modified in the last 24 h, so
  demos recorded while the launcher was closed or upload was `Never` are picked up.
- `UTBT_DEMO_DIAG=1` in the environment logs every chokidar event under `DemoDiag`.

### Decision

1. `Never`: nothing happens.
2. Read the BTPog ID with `resources/bin/ut99-strings.exe` (unpacked from the asar): the
   most frequent id on lines containing `BTPOG`, which must appear at least twice. None
   yet → retry.
3. Look the cap up on the gateway: `GET /caps?btpog_ids=<id>&columns=cap_type,team_run_id`.
   No row → retry (the server may not have registered the cap yet). No row with
   a certified `cap_type` (`isCertifiedCap`) → `rejected`, file left alone. A failed lookup retries.
4. Team run (`team_run_id` set) → upload whatever the PB/WR setting: every certified
   member demo is evidence for the team run.
5. Solo: `Personal Bests Only` compares with the signed-in user's best verified time
   (`GET /caps/leaderboard/map/<map>?user=<discordId>&unverified_limit=0&verified_limit=1&columns=cap_time_seconds`;
   no desktop login → retry), `World Records Only` with the map's best (the same query
   without `user`). No previous time counts as a record. Strictly faster uploads;
   otherwise `discardDemoAction` runs (`System/Discarded`) and the demo is `discarded`. A
   failed check retries.

### Upload

- `uploadDemo` is imported from `app/utils/api.ts` into main, so keep it free of DOM and
  renderer-only APIs.
- The token comes from `authService.getProfile()`, which refreshes it within 5 minutes of
  expiry. No sign-in → retry. A token still expired after that (the refresh failed) →
  retry, without sending it.
- `401` → one forced refresh (`authService.refreshNow()`) and one immediate retry with the
  new token, at most once per upload. A failed refresh or a second `401` sends the demo to
  the durable retry; it is never marked `rejected` for its sign-in.
- In place it tries up to 5 times, `attempt × 2 s` apart, but repeats only file locks
  (`EBUSY`, `EPERM`, `EACCES`, `EIO`), cloud-file errors, "no matching cap found" and
  "network error". After the fifth attempt, or at once for any other failure, the demo
  goes to the durable retry.
- A demo the server already has is answered with success like a new one, so it counts as
  uploaded. Error messages are never read as success.
- `422` → `rejected`, never retried (contract in [api.md](../api.md)).
- Success → `uploaded`, then `postUploadAction` (`System/Uploaded`, delete, or leave).

### Durable retry

- Jobs are keyed by filename and persisted with the finished fingerprints to
  `{userData}/demo-watcher-state.json` (tmp file + rename), so they survive restarts.
- Backoff starts at 5 s and doubles to 10 min. 24 h after first sight the job is dropped,
  the demo stays where it is and a failed log entry says so. A job whose file is gone is
  dropped.
- While upload is `Never`, due jobs are pushed back 10 min instead of running.

### Upload log and manual upload

- The log is in memory only: newest first, 50 entries, gone on restart.
- The titlebar Demo Uploads button polls `getUploadLogs` every 2 s and pulses while an
  entry is `uploading`. Its modal lists the log and takes dropped or picked `.dem` files:
  it gets the path from `app.getPathForFile`, reads the BTPog ID through
  `extractBtpogId` (main runs the tool only on an existing `.dem` path, via `execFile`),
  and calls `uploadDemo` from the renderer. That path has no cap or certification check,
  no 422 rule and no retry.

## Game profiles

- A profile is a copy of `System/UnrealTournament.ini` and `User.ini` in
  `{userData}/profiles/<name>/` (names contained with `resolveWithin`); the active name is
  config `activeProfile`. The titlebar Game Profiles modal is the only UI.
- Create, and Overwrite (the same `createProfile` call on an existing name), copy install
  → profile and make it active; Switch copies profile → install. Both send
  `profile-changed`, on which the game settings panels re-read (`window.utProfile.onChanged`).
- `checkProfileSync(active)` reports unsaved changes by comparing tracked sections:
  `User.ini` `DefaultPlayer`, `Engine.Player`, `Engine.PlayerPawn` (plus `Engine.Input` and
  `Aliases` when present); `UnrealTournament.ini` `Engine.Engine`, `Engine.GameEngine`,
  `WinDrv.WindowsClient`, `Engine.Player`, `Engine.GameInfo` and every `*RenderDevice` /
  `*AudioSubsystem` section, ignoring `RunCount` and `LocalTime`. The modal asks before
  switching away from a dirty profile.
- `Original` and `Original (n)` are reserved: main refuses to create, overwrite, rename to
  or from, or delete them (case-insensitive, trailing dots and spaces ignored, as Windows
  folder names are), and the modal disables those row buttons. Only Browse writes them
  ([the folder's profile pair](#choosing-and-validating)).
- A refused or failed create, overwrite, rename, delete or switch shows main's message under
  the create field (`runProfileAction` in `app/components/window/profileAction.ts` strips
  Electron's IPC wrapper). A failed rename keeps its field open. Escape closes an open
  confirm first, then an open rename, then the modal.

## Window chrome (desktop only)

- The window is frameless (`frame: false` in `lib/main/app.ts`, minimum 1280 × 720), so
  the renderer draws the titlebar. `app/renderer-desktop.tsx` wraps the app in
  `WindowContextProvider`; the web entry does not ([web-target.md](../web-target.md)).
- The window `icon` is `resources/build/icon.ico` on Windows, so the taskbar preview header
  and Alt+Tab get a pre-sized frame instead of a downscaled PNG; other platforms use
  `icon.png`. The taskbar button itself shows the exe icon. The window title is `UTBT`;
  `page-title-updated` is cancelled so the shared `index.html` title (`UTBT.net`, the
  website's) never reaches the taskbar.
- `WindowContextProvider` asks `window-init` for `{ width, height, minimizable,
  maximizable, platform }`, renders `TitlebarContextProvider` + `Titlebar` above
  `.window-content`, and marks the parent `.window-frame`. The titlebar sits outside
  `App`: it has no navigation context, user profile or updater state.
- `Titlebar`: no logo or title text, by design; on the right `.window-titlebar-actions` holds
  Links, About, Settings, Game Profiles, Demo Uploads and, in dev builds, Impersonate.
  Minimise / maximise / close render only on `win32` and call `window-minimize`,
  `window-maximize-toggle`, `window-close`. The maximise icon guesses the state from the
  window size against `screen.availWidth` / `availHeight`.
- **Drag region.** `.window-titlebar` is `-webkit-app-region: drag`, which swallows
  clicks. Put interactive titlebar content inside a `no-drag` container
  (`.window-titlebar-actions`, `.window-titlebar-controls`); anywhere else a click drags
  the window.
- **Titlebar state** arrives as CustomEvents dispatched on the `#titlebar-context`
  element, not `window`. Senders look the element up and skip when it is absent (web).

  | Event | Detail | Sent by | Effect |
  |---|---|---|---|
  | `set-titlebar-global-disabled` | `{ disabled }` | `app/app.tsx`: true until the app phase is `main` | disables Game Profiles and Demo Uploads |
  | `set-titlebar-game-profiles-disabled` | `{ disabled }` | `Main.tsx`: true unless `installationStatus === 'valid'` | disables Game Profiles |
  | `toggle-app-info` | none | About button | toggles the `AppInfo` overlay |

  Both disabled flags start `true`.
- Buttons that open UI living under `App` dispatch a `window` event instead: Settings sends
  `open-settings` ([navigation.md](../navigation.md)), Impersonate sends
  `DEV_IMPERSONATE_EVENT` for `DevImpersonateModal`. Game Profiles and Demo Uploads render
  their own `ui/modal.tsx` modals (`offsetSidebar`), which portal to `document.body` like
  every shared modal; Game Profiles' `ConfirmModal`s (`.modal-overlay`, z-index 1000) still
  stack above it. Links and the About page open URLs through `web-open-url`.
- `--window-titlebar-height` (26 px in `app/styles/window.css`, 0 px on web) is the top
  offset of full-window overlays (`top-[var(--window-titlebar-height)]` in
  `app/components/ui/modal.tsx`, `ErrorModal`, the settings fallback), which keeps the
  titlebar usable.
  Titlebar colours and the scope of `window.css`: [styling.md](../styling.md).

## Platform notes

- The app ships for Windows only (`npm run build:win`). The ISO installer (PowerShell),
  `ut99-strings.exe` and the window controls are Windows-only; the `pgrep` and Unix `ping`
  branches exist for development on other systems.
- Paths are built with `path.join` on the stored install path. Containment checks are
  case-insensitive on Windows (lib/main/README.md), and the demo fingerprint lowercases
  the path for the same reason.
- Web hides launching, ping, the install flow and the titlebar through `app/platform/`
  capabilities and turns map and demo saves into browser downloads; the full table is in
  [web-target.md](../web-target.md).
- On the web, a successful map download says "Map Downloaded" and "Downloaded as
  `<map>`.zip. Unzip it into your UT99 folder to play it.", never install wording:
  `MapDownloadStatusModal` takes its success copy from `mapDownloadSuccessCopy` in
  `shared/mapDownloadCopy.ts`, chosen by `capabilities.install`. The error branch still
  reads "Install Failed" on both targets.
- The website's desktop promotion ([web-target.md](../web-target.md#desktop-promotion))
  adds three lines here, never in the desktop app: the server browser's strip above the
  table ("Join servers in one click with the desktop app", dismissible), and on a
  successful map or demo download a `DownloadResultPromo` line ("The desktop app installs
  maps straight into UT" / "The desktop app downloads demos directly into your Unreal
  Tournament install, and uploads demos automatically").

## Adding a file that installs into the game folder

Modelled on map downloads.

1. Add the fetcher to `app/utils/api.ts`: return an `ArrayBuffer`, abort after a timeout
   and throw `http-<status>` on a non-2xx (copy `downloadMapZip`, [api.md](../api.md)). A
   new remote host also goes into the desktop CSP `connect-src`, in both lists
   (lib/main/README.md).
2. Add an IPC channel with the
   [`add-ipc-channel` skill](../../.claude/skills/add-ipc-channel/SKILL.md), returning
   `{ ok: true, … } | { ok: false, reason }`. In the handler refuse empty bytes, call
   `gameService.validateCurrentInstallation()` and refuse `no-install`, keep every write
   inside the install (`resolveWithin`, or zip-lib's containment for archives) and decide
   the overwrite rule. Copy `maps-handler.ts` for an archive, `demos-handler.ts` for a
   single file.
3. Add the platform function to `app/platform/downloads.ts` (desktop calls the channel,
   web calls `triggerBrowserDownload`) and export it from `app/platform/index.ts`, both
   as a named export and under `platform.downloads`. Copy `saveMapZip`.
4. Add a hook in `app/hooks/` holding `downloading | success | error` and sending
   `trackOutcome` events. Copy `useMapDownload`.
5. Add a status modal in `app/components/shared/` with a message for every reason the
   handler and the hook return. Copy `MapDownloadStatusModal`.
6. Wire the trigger on the page and leave it visible on web.
7. Verify: `npm run typecheck:web` and `npm run lint` pass; in `npm run dev` with a valid
   install the file lands under the install, and with no install the modal shows the
   `no-install` message; in `npm run dev:web` the browser downloads the file.

## Adding a titlebar button

Modelled on Game Profiles and Impersonate.

1. Create `app/components/window/<Name>Button.tsx`: a
   `<button className="titlebar-action-button" aria-label=…>` with a `react-icons/fa`
   icon inside `<Tooltip side="bottom">`. Copy `SettingsButton` when it opens UI under
   `App`, `GameProfilesButton` when it owns a modal.
2. When the action needs the app past splash and login, disable it on
   `useTitlebarContext().areButtonsDisabled`, as `UploadLogButton` does. A narrower gate
   gets its own flag and event in `TitlebarContext.tsx`, sent from where the state lives
   (copy `set-titlebar-game-profiles-disabled`).
3. To open UI that needs navigation or the user, dispatch a `window` CustomEvent and
   handle it under `App`: `open-settings` is handled in `AppLayout`,
   `DEV_IMPERSONATE_EVENT` by `DevImpersonateModal`, mounted in `Main.tsx`.
4. Render the button in `Titlebar.tsx` inside `.window-titlebar-actions`; wrap a dev-only
   button in `import.meta.env.DEV`. An action web users also need gets a second entry
   point outside the titlebar.
5. Verify: `npm run typecheck:web` and `npm run lint` pass; in `npm run dev` the tooltip
   shows and a click acts instead of dragging the window.
