# Friends

The Friends dock, the signed-in player's sync data it reads and writes under `/sync/me`, the
Friends section of Settings, the profile's friend buttons and Block, the Friend icon and
Friends playing toggle on the Servers page, and Play together and Watch. Read it before touching any of them. The Servers page
itself, groups and the join path are in [game.md](game.md); profiles in [records.md](records.md);
the settings modal in [settings/README.md](../../app/components/pages/settings/README.md).

Friends are mutual. You send a request; they accept it here or in game; then you are both friends.
A pending request grants nothing. Removing a friend ends the friendship for both of you, and the
other side is never told about a decline or a block. Every change reaches the game at once, and the
game's own changes show here on the next read.

## Where the code lives

| Path | Holds |
|---|---|
| `app/utils/syncMe.ts` | the `/sync/me` types, `parseSyncMe`, the six fetchers, the silent heartbeat pair `markOnline` and `markOffline`, `SyncMeError` and the plain messages (`syncMe.test.ts`) |
| `app/utils/syncMeStore.ts` | the one shared store: reads, the live poll at its owners' shortest cadence, writes that answer the fresh body (`syncMeStore.test.ts`) |
| `app/hooks/useSyncMe.ts` | `useSyncMe(accessToken, { refreshMs })`: the store as `{ data, loaded, error, refresh, write }` |
| `app/hooks/useOnlineHeartbeat.ts` | `useOnlineHeartbeat(accessToken)`, mounted by the dock, over `createOnlineHeartbeat`: the desktop app's heartbeat that shows you online to your friends ([below](#online-in-the-launcher)) (`useOnlineHeartbeat.test.ts`) |
| `app/utils/friendRelations.ts` | your relation to a player, the add-by-name and Block/Unblock labels, the pill's counts and the playing / online / offline split (`friendRelations.test.ts`) |
| `app/components/friends/friendsDockState.ts` | the dock's open state and tab, shared by the shell, the dock and Settings (`friendsDockState.test.ts`) |
| `app/components/friends/FriendsDock.tsx` | the pill, the desktop card and the phone sheet; opens from an old `/friends` link |
| `app/components/friends/FriendsDockPanel.tsx` | the card's content: header, add by name, the three tabs and their rows (lazy, loaded on the first open) (`FriendsDockPanel.test.tsx`: the summary and the Friends tab's sections) |
| `app/components/friends/FriendSearch.tsx` | the players search: add by name with Block beside it, and the Blocked tab's "Block a player" |
| `app/components/friends/FriendBits.tsx` | the shared button styles, the ask-once line (`ConfirmLine`, `blockQuestion`) and the relation chip |
| `app/components/friends/ProfileFriendActions.tsx` | the profile buttons (`ProfileFriendActions.test.tsx`) |
| `app/components/pages/settings/FriendsSettings.tsx` | Settings › Friends (`FriendsSettings.test.tsx`) |
| `app/utils/playTogether.ts` | Play together's choices and the pick inside a region (`pickInRegion`), its lines and steps, who a Servers page button aims at and what it reads, the nonce (`playTogether.test.ts`) |
| `app/utils/regionPicker.ts` | the region picker's regions: grouping, "Other", counts, sort and preselection, and a region's servers from a wider list (`regionServers`) (`regionPicker.test.ts`) |
| `app/hooks/useRegionPicker.ts` | the region picker's state: the selected region, its specific servers, the specific server and the mode |
| `app/hooks/useFreshServers.ts` | the fresh server list and pings both region-picker windows read when they open |
| `app/components/shared/RegionPicker.tsx` | the region picker: the region list and the specific-server view in one component (`RegionPicker.test.tsx`) |
| `app/utils/syncHolds.ts` | the hold fetchers `createHold` and `readHold` (`syncHolds.test.ts`) |
| `app/utils/playTogetherFlow.ts` | `runPlayTogether`: hold, poll, launch, with every error and cancel; `runInRegion`: up to three servers in a region; `watchLink`: the confirmed last step (`playTogetherFlow.test.ts`) |
| `app/utils/syncAsks.ts` | the ask fetchers `createAsk`, `readAsk` and `cancelAsk` (`syncAsks.test.ts`) |
| `app/utils/askToPlayFlow.ts` | `runAsk`: ask, poll, and withdraw on cancel, with every outcome, and the ask lines (`askToPlayFlow.test.ts`) |
| `app/components/friends/playWithState.ts` | which "Play with" dialog is open (`playWithState.test.ts`) |
| `app/components/friends/PlayWithModal.tsx` | the "Play with" dialog (lazy, mounted by the dock); `PlayWithView.tsx` draws it (`PlayWithView.test.tsx`) |
| `app/components/friends/playWithGame.ts` | the launch and spectate calls, the dialog's pings (`playWithGame.test.ts`, with Play together's closed-game and open-game paths) |
| `app/components/friends/FriendPlayButtons.tsx` | the dock row's split button (`friendPlayActions`: Play, then Watch), and the Off hint (`FriendPlayButtons.test.tsx`) |
| `app/components/pages/servers/GroupActions.tsx` | a synced group header's one Play and one Watch, and which picker they open |
| `app/components/pages/servers/GroupPickers.tsx` | the group's player and server pickers' lists and lines (`GroupPickers.test.tsx`); `GroupPickerModal.tsx` holds them in a modal (lazy, loaded on the first open) |

`app/components/friends/removedFlows.test.ts` fails if anything brings back the old Friends page
or the friend Join it carried.

## The data: `/sync/me`

Every call sends the signed-in user's bearer and acts on that account only; the answers are
`Cache-Control: no-store`. The bodies are plain JSON, not the `{ success, data }` envelope.

`GET /sync/me` answers `SyncMe`:

| Field | Holds |
|---|---|
| `mode` | Sync Privacy: 1 Open, 2 Ask, 3 Friends only, 4 Off; missing or unknown reads as Ask |
| `max_list` | the cap on each list; `null` when absent |
| `friends` | `{ id, name, playing, online }`: mutual friends, playing first, then online, then the rest, each by name |
| `requests.received` | `{ id, name }`: requests sent to you, minus anyone you block |
| `requests.sent` | `{ id, name }`: your requests still waiting |
| `blocked` | `{ id, name }`: your blocks |
| `joinable` | `{ id, answer }`: who you can play with, sorted by id ([below](#who-you-can-play-with)) |

- `playing` is `null` or `{ server_id, map_name, spectator }`, with `server_id` the id of a row of
  the public server list. It is `null` when the friend isn't on a listed server, their setting is
  Off, or either of you blocks the other.
- `online` is `true` while the friend's desktop app is open and signed in (its heartbeat reached
  the service in the last three minutes), whether it is in front, hidden in the tray or minimised.
  The website never counts. It is `false` under the same rules that null `playing` (their setting
  is Off, or a block either way); anything but `true`, or a missing field, reads as `false`. A
  friend playing shows under Playing now whatever it says.
- `parseSyncMe` bounds what it reads: ids must be 1 to 20 digits with no leading zero, names are
  trimmed and cut to 64 characters (an empty name shows the id), lists stop at 1000 rows and
  repeat ids are dropped. `requests` that isn't an object reads as two empty lists. Fields of the
  first version of the body (`trusts_you`, `join`, `added_you`) are ignored.
- `joinable` covers the players on listed, `sync_ready` servers you could play together with: `answer` is
  `play` (link up without asking) or `ask` (ask first). A row with any other answer, or with a bad
  id, is dropped like the others; a missing list reads as nobody. Anyone not in it reads as not
  joinable, and the list never says why.

Writes answer the fresh `GET` body:

| Fetcher | Call | Means |
|---|---|---|
| `saveSyncMode(token, mode)` | `PUT /sync/me/mode` with `{ "mode": 1-4 }` | Sync Privacy |
| `addFriend(token, id)` | `PUT /sync/me/friends/<id>` | send a request, or accept theirs |
| `removeFriend(token, id)` | `DELETE /sync/me/friends/<id>` | cancel, decline or remove |
| `blockPlayer(token, id)` | `PUT /sync/me/blocks/<id>` | block; also ends any friendship or request |
| `unblockPlayer(token, id)` | `DELETE /sync/me/blocks/<id>` | unblock |

A target id that isn't a player id is refused before any request.

`friendRelation(data, id)` reads one player as `blocked` (you block them), `friends`, `received`,
`sent` or `none`, in that order.

### Online in the launcher

The desktop app tells the service it is open, so your friends see you under Online, "In the
launcher", while you aren't in game:

| Call | When | Answer |
|---|---|---|
| `markOnline(token, signal)`: `PUT /sync/me/online`, no body | at once, then every 60 s (`ONLINE_HEARTBEAT_MS`) | `204` |
| `markOffline(token)`: `DELETE /sync/me/online`, no body, `keepalive` | sign-out, and the window going away | `204` |

- `useOnlineHeartbeat(accessToken)` runs it, mounted by `FriendsDock` (so only while signed in).
  It runs on the desktop app only (`IS_WEB` from `app/platform`): the website sends neither call
  (`e2e/friends.spec.ts` checks it never does).
- The beat is a `createPoller` with `alwaysPoll`, so a window hidden in the tray or minimised keeps
  beating. A new access token restarts it at once with the new token, and sends no `markOffline`;
  so does React mounting it again straight away in development.
- `markOffline` goes when the dock unmounts (the token is gone) and on `pagehide`: signing out
  reloads the window, so its cleanups never run, and quitting the app closes it. Otherwise
  friends see you offline within three minutes of the last beat.
- Both calls never throw and their answers are never shown: they resolve `true` or `false`.

### Errors

Error bodies are `{ "message": "..." }` and the launcher shows the message as is (cut to 200
characters), in place: under the setting, in the dock tab or search the write came from, or under
the profile buttons. Without one it falls back by status: 400 "That change isn't valid.", 404
"That player wasn't found.", 409 "Your friends list or theirs is full.", 429 "Too many changes
at once. Try again in a minute.", 503 "Friends can't be changed right now. Try again in a
minute.". A 401 always says "Sign in again to manage your friends." A network failure or timeout
says "Friends can't be reached right now. Try again in a minute."; a 200 that isn't the contract
says "Friends couldn't be read. Try again in a minute.".

### The store

`syncMeStore` holds one account's data for every surface (the dock, Settings, the profile, the
server browser), so they agree after a write.

- `attach(token, refreshMs)`: a live owner reads on the shared `createPoller` at the shortest
  cadence of all live owners, and only while the document is visible, so nothing reads in the
  background. A live owner that joins a running poll reads at once (the dock's "refresh on open");
  one that starts or joins while the window is hidden waits for it to show.
  `refreshMs: null` reads once on mount (Settings, a profile).
- Cadences: the pill 60 s (`SYNC_ME_IDLE_REFRESH_MS`), the open dock and the server browser 30 s
  (`SYNC_ME_OPEN_REFRESH_MS`). When the dock closes, the poll goes back to 60 s. The server
  browser also calls `refresh` each time it reads the server list again (its refresh button and
  its 60 s auto-refresh, not the first read on open, which the attach already does), so its Play
  buttons follow both.
- A write sets the fresh body at once. A read that started before the write landed is dropped,
  so it can't bring back old lists.
- A failed read keeps the lists and sets `error` (a 503 leaves them as they were). A failed write
  changes nothing and returns its message to the caller.
- Another account (a sign-in change) starts from nothing.

## The dock

Signed in only, on every page, on the desktop app and the web. `AppLayout` lazy-loads
`FriendsDock` once there is an access token, and leaves a 4 rem spacer under the page content so
the pill never hides the end of a page. That one spacer covers every page with a table or list
that reaches the bottom: scrolled to the end, the last row and its buttons sit above the pill
(`e2e/servers-page.spec.ts` checks the Servers page at 1280×720 and 1920×1080, sidebar expanded
and collapsed). Signed out there is no dock.

- **Pill**, fixed bottom right (`DOCK_POSITION`: 1 rem from the edge, inside the safe area and
  above the tab bar): up to three avatars of friends playing, "Friends", "N playing", and a red
  badge with the number of requests received. Its accessible name says the same ("Friends,
  2 playing, 1 request"). It sits at `z-30`, above page content and below modals and the drawer.
- **Card** (desktop, a pointer device from `lg`): opened from the pill, in the pill's place,
  22 rem wide. Its height is `min(36rem, the window less the title bar and 2 rem)`, so it keeps its
  height inside a 720p window and never reaches the window's own controls. It takes focus when it
  opens; Escape or the collapse button closes it and gives focus back to the pill. It stays open
  while you move between pages.
- **Header**: "Friends", the summary (`dockSummary`, "2 playing · 1 online · 9 friends": the
  playing and online parts are left out at zero, the friends count always shows), a gear named "Sync Privacy" (its label and
  tooltip) that closes the dock and opens Settings on Friends, and the collapse button.
- **Add by name**: a players search (2 characters, 300 ms, six results, you left out). Each
  result has two visible buttons:
  - its relation: Add, Accept, Requested, Friends or Blocked (`addByName`); only Add and Accept act;
  - Block, or Unblock once you block them (`blockByName`). Blocking a friend asks once in the
    result ("Block Ann? They aren't told."), as the friend row's menu does; anyone else is blocked
    at once. A block drops their friendship or request, as every other Block does.

  Both buttons follow the write at once; a failed write shows its message under the search.
- **Tabs** (`role="tablist"`, arrow keys move between them; Requests carries the received count):
  - **Friends**: "Playing now" rows (avatar and name through `PlayerInfo`, the map under it),
    "Online" rows ("In the launcher" under the name) and "Offline" rows (name only), in that
    order, each section only when someone is in it (`splitFriends`). No server: the map is all a row says. Each row has a ⋯ menu
    with Remove friend and Block, and each asks once in the row ("Remove Ann from Friends?",
    "Block Ann? They aren't told."). On the desktop app a playing friend's row has Play and
    Watch before ⋯ ([Play together](#play-together)); a spectating friend has Watch only.
  - **Requests**: Received rows with Accept, Decline and Block, under "They aren't told if you
    decline or block."; Sent rows say "Waiting for them to accept", with Cancel.
  - **Blocked**: its own "Block a player" search first (the same `FriendSearch` with
    `purpose="block"`: Block or Unblock only, no relation button, results listed as "Players to
    block"), then "A blocked player isn't told." and each row with Unblock. Its errors show at the
    top of the tab.
- A row's name opens the player's profile.

`friendsDock` (`friendsDockState.ts`) holds `{ open, tab }`; `open(tab)` opens on a tab, and the
tab is kept between opens.

### An old `/friends` link

`pathToNav('/friends')` answers Home with `{ friendsDock: true }`; the address becomes `/`. The
dock opens on Friends and clears the parameter, so Back doesn't open it again. There is no
Friends page, route, sidebar entry or route contract row any more.

## Settings › Friends

`launcher-friends` in the Launcher group of Settings, on desktop (after Demos) and the web (after
Appearance), shown only while signed in. The gear in the dock opens Settings on it.

- **Sync Privacy** (the section and its radio group carry the name; it was "Who can join you"):
  four radio buttons, each with its own line: Open "Anyone can join you
  without asking.", Ask "Friends join without asking. Anyone else asks first.", Friends only
  "Only friends can see you and join you.", Off "Nobody can see you or join you.". Under them one
  line follows the setting:
  - Open: "Anyone in your synced group joins you straight away."
  - Ask: "Friends join you straight away. Anyone else asks, and you see it between runs."
  - Friends only: "Only your friends see you in the group, and they join you straight away."
  - Off: "Nobody in the group sees you or joins you, and friends don't see you online or in game."
  A click saves at once ("Saves at once and applies in game right away."); a failed save keeps the
  old choice and shows its message under the setting.
- **Blocked players**: the count ("You block 2 players.") and Manage in Friends, which closes
  Settings and opens the dock on Blocked.

## Player profiles

Signed in, on anyone else's profile, the hero shows one control from your relation:

| Relation | Shows | Writes |
|---|---|---|
| none | Add friend | `PUT friends` |
| received | Accept request | `PUT friends` |
| sent | "Requested" and Cancel (named "Cancel request") | `DELETE friends` |
| friends | "Friends" and Remove (named "Remove friend") | `DELETE friends` |
| blocked | "Blocked" | none |

A "More player actions" menu holds Block or Unblock. They read the store (one read on open) and
write through it; an error shows under them, and nothing shows until the first read lands.

## Servers page

Signed in, from the same store (30 s while open):

- **Friend icon.** A friend gets the friend icon after their name, in the name line where
  the "You" and Patreon badges go: `PlayerInfo`'s `friend` prop
  ([shared-components.md](../shared-components.md#playerinfo-every-player-display)), set from the
  page's `friendIds`. It is the icon only, named "Friend" with a "Friend" tooltip, so it takes
  little room, and a long name truncates before it. It shows everywhere the Servers page shows a player: single rows and group member
  rows in both tables and on the phone cards (`PlayerCell` in `pages/servers/ServerCells.tsx`),
  the Ask to play and Watch pickers (`GroupAskList`, `GroupWatchList` in
  `pages/servers/GroupPickers.tsx`, through `GroupActions` and `GroupPickerModal`), and the
  spectator list (`SpectatorRows` in `pages/servers/SpectatorList.tsx`, through `WatchingCell`).
  Nothing sits in front of the avatar, and there is no count. A synced group's header counts the
  friends on its servers, spectators included.
- **Friends playing.** A toggle next to "Synced" (`FilterState.friendsOnly`) keeps only the
  servers with a friend on them, players or spectators, matched by player id. It is saved with
  the other filters and presets; a saved state without it loads with it off, and signed out it
  does nothing. Until the first read of your friends lands, or while it fails, the page
  behaves as signed out: no toggle, no tag, no friends count, and a saved `friendsOnly` does nothing.

- **Sync Privacy in Join empty server.** Signed in, the Join empty server window
  ([game.md](game.md)) ends with one row: "Sync Privacy", its four choices as a radio group (each
  choice's line is its tooltip) and "Choose who can join you on this server." (`SyncPrivacyRow` in
  `pages/servers/JoinEmptyView.tsx`). A click saves at once with the same call and store write as
  Settings › Friends (`saveSyncMode` through `useSyncMe().write`), so the dock and the page follow;
  the choices lock while it saves, and a failed save keeps the old choice and shows its message
  under the row. It is never a question or a step: Join never waits on it, and signed out, or
  before the first read lands, the row isn't there.

Signed out, neither the tag nor the toggle shows. Only mutual friends count; a request doesn't.

On the desktop app, occupied rows outside a synced group carry Play together, Ask to play or
Not joinable, and a synced group's header carries one such button and one Watch for the whole
group ([below](#the-buttons)).

### Who you can play with

`joinable` answers, for each player on a listed server you could play together with, whether you
link up without asking (`play`: they are Open, or a friend who isn't Off) or ask first (`ask`:
they are Ask and not your friend). Anyone else (Off, Friends only without friendship, a block
either way, a spectator, a server that doesn't group, a server that isn't `sync_ready`) is left
out, so the launcher reads them as not joinable and never learns why. `playAnswers(data)` turns the list into a map by id; it is
`null` until the first read lands.

## Play together

Play together gives you your own empty server on another player's map, linked with theirs. It
replaces the old friend Join. Desktop app only (`capabilities.game`); the web and phones show
none of its buttons.

### The buttons

| Where | Buttons | Aimed at |
|---|---|---|
| Dock, a friend playing | Play, or Not joinable when they aren't in `joinable`, with Watch in its menu | that friend |
| Dock, a friend spectating | Watch | that friend |
| Servers page, an occupied row outside a synced group | Play together, Ask to play or Not joinable, with Watch in its menu | its best player (`rowPick`) |
| Servers page, a synced group header | Play together, Ask to play or Not joinable, with Watch in its menu | the best player in the group (`groupPick`); [A synced group](#a-synced-group) |

Wherever a row has two or more of these, they are one split button (`shared/SplitActionButton.tsx`,
F81): the first that can run leads, and the arrow beside it opens a menu of all of them, a
disabled one with its reason under it. A Not joinable row or a friend you can't play with (your
own Sync Privacy Off) leads with Watch. One action alone is a plain button.
| Servers page, a member row of a synced group | none, only the star | |

- A target is a player, never a spectator, never you, and only with an account id. A row or
  header without one has no button.
- **The best player** is a friend in `joinable` first, then anyone answered `play`, then anyone
  answered `ask`; ties go to the first in the list (a group walks its servers in order). Players
  missing from `joinable` never count.
- **The three states** (`togetherButton`), the same on rows and headers:
  - `play`: **Play together**, opens the [dialog](#the-play-with--dialog) on the picker;
  - `ask`: **Ask to play**, opens the dialog [asking first](#ask-to-play);
  - nobody qualifies: **Not joinable**, disabled. The label says it, so nothing hides behind
    hover; its tooltip only repeats "Nobody here can be joined right now.". It reads the same for
    every reason.
- A free row outside a group keeps its own Play: an empty server asks nobody. Watch stays on
  every occupied row outside a group.
- **Your own Sync Privacy Off** disables Play and Play together ("Your Sync Privacy is Off, so
  you can't play together." as the tooltip), and one hint with "Change it in Settings › Friends" shows once:
  above the Playing now rows in the dock, above the table on the Servers page. Watch stays. On
  the Servers page the button then reads Play together, disabled, whatever the answers say.
- Until the first `/sync/me` read lands, the Servers page's button reads Play together,
  disabled ("Checking who you can play with").
- A missing or unsupported install disables them all with the row Play's reason
  (`gameDisabledReason`); Play together and Ask to play keep their label. Signed out, the
  Servers page's button reads Play together and says "Sign in to play together.".
- The dock's friend rows show Play (Watch in its menu) for a friend playing who is in `joinable`.
  A friend playing who isn't gets **Not joinable**, disabled with "Nobody here can be joined right
  now." under it in the menu, and Watch leads, as on the Servers page (`friendPlayActions`). Your
  own Off comes first (Play, disabled with its reason); a missing install comes last. A friend who
  is Off already shows as not playing.

### A synced group

Joining a synced group links you with everyone in it, so member rows carry no Play, Play
together, Ask to play, Not joinable or Watch (only the star), and the header carries one of each
(`GroupActions` in `pages/servers/GroupActions.tsx`). Servers outside a group keep their per-row
buttons.

- **Play together** when anyone in the group is answered `play`: the button goes straight into
  the dialog through that player, a friend first (`groupPick`'s order), with no player choice. A
  group where some answer `play` and others `ask` goes straight in too: admission only needs the
  player you link through, and nobody else is asked.
- **Ask to play** when nobody is `play` and someone is `ask`. Its tooltip is "Choose a player in
  the group to ask."; it opens the **player picker** ("Ask to play", `GroupAskList`) instead of
  asking anyone. The picker starts with "Joining a synced group links you with everyone in it.
  Select a player below to ask if you can join." Then every player in the group (`groupPlayers`:
  never a spectator or you), each with their name (`PlayerInfo`), map and the server's flag, and
  their state: Ask to play, or Not joinable, greyed and disabled (anyone missing from `joinable`
  or without an account id). The ones you can choose come first, each part in the group's order.
  Choosing one closes the picker and opens the dialog [asking first](#ask-to-play) with that
  player. Once they accept, the dialog's ready servers are this group's free ones, as for any
  player in a group. Someone who turned `play` while the picker is open reads Play together there
  and goes straight in.
- **Not joinable,** disabled, when nobody qualifies (`groupButton` and `groupPlayOpen` in
  `playTogether.ts`; the signed-out, own Off, Checking and install states are the
  [same as a row's](#the-buttons)).
- **Watch** opens the **server picker** ("Watch the group", `GroupWatchList`): "You can follow
  every player in the group from whichever server you pick.", then each occupied server of the
  group (also those the filters hide) with its player, map and flag, and a Watch. Picking one
  closes the picker and spectates that server through the page's own Watch path
  (`useServerJoin`), with the game open or not, following its player when it lists exactly one
  ([Watch](#watch)). A group with no occupied server has no Watch; a
  missing install disables it with the install reason.
- Both pickers use `ui/modal.tsx` and load on the first open (`LazyModalGate`); they read the
  group live, so a refresh updates them. Desktop app only, like every Play button.
- The Servers page tutorial has a step for it (`GROUP_STEP` in `serversTutorialSteps.ts`, desktop
  app only), pointing at the first group header's buttons: "Joining a synced group links you with
  everyone in it. If someone in the group lets you join, Play together takes you straight in. If
  not, Ask to play lets you pick a player to ask." then "Watch lets you pick one of the group's
  servers. From there you can follow every player in the group."
- **Plain copy:** the window, the pickers and the tutorial use short sentences and no semicolons.
  Unit tests check every line of them for a semicolon.

### The "Play with <name>" dialog

`playWith.open(target, servers?, { ask })` opens it; the dock mounts `PlayWithModal` through
`LazyModalGate`, so its code loads on the first open; Play in the dock's sheet closes the sheet
first. The Servers page passes its list (with its pings); the dialog always reads the server list
fresh, keeps known pings and pings the rest (`useFreshServers`, also used by Join empty server). When that read fails with nothing to show, it says
"The server list can't be read right now. Try again in a minute."

- **Header:** their map's square screenshot, the map name, and one line under it
  (`relationLine`): "<name> accepted your request! Select a server below to link up." after an
  accepted ask, else "You will get your own server to play this map together with them." (a
  friend, someone answered `play`, and while an ask waits). No other paragraph follows.
- **Their server** is the one they play on in the fresh list (by player id), else the one the
  button named; the map follows it.
- **The choices** (`playChoices`):
  - first, free servers in their synced group, by ping, marked "Ready: already linked with their
    group";
  - then empty servers in no group, by ping (an unknown ping last), marked "Already on <map>" or
    "Switches to <map>".
  - A choice is `sync_ready` (it can take a hold right now), has no players (spectators are
    fine), no password, isn't in tournament mode and is the same type as their server. A server
    that isn't `sync_ready` is never offered, not even in their group or on their map, so a region
    whose servers are none of them ready doesn't show at all, and a mixed region holds only its
    ready ones.
  - With none: "No free server right now. Watch them instead, or try again in a minute."
- **Pick a region** (`RegionPicker`, `regionGroups`): the choices grouped by `server.region`
  (trimmed, case-insensitive), a server with no region under "Other". Radio rows under the legend
  "Pick a region", each with the region's flag image (`regionFlagUrl`, the Servers page's flag;
  "Other" and an unmapped region show a globe), its name, "<N> free" and its best known ping
  (`PingCell`, desktop only). Sorted by best ping, regions without a ping last, then by name; the
  first is preselected. Play together then takes a server in that region (`pickInRegion`): one
  already linked with their group first (lowest ping), then one already on their map (lowest
  ping), then a random free one (the random source is a parameter; the dialog passes
  `Math.random`).
- **Choose a specific server** under the regions lists every free server in the selected region,
  in the choices' order: its label, its line ("Ready…", "Already on <map>", "Switches to <map>")
  and its ping, the lowest ping preselected. "Choose a region instead" goes back. A server picked
  here gets one try, with no retry, as before. The view stays on the region it was opened for
  (`pickerMode`); if that region drops out, the dialog goes back to the region list.
- **One component for both windows:** `RegionPicker` takes `useRegionPicker(choices, failed,
  listed?)`, a `renderLine` for each server's line, and optionally `renderMarks` (extra marks after
  a server's label) and `above` (a switch above the regions). It knows nothing about holds or
  links. `listed` is a wider list for "Choose a specific server": the view then shows the selected
  region's servers from it, in its order (`regionServers`), while the regions still count
  `choices`. Join empty server ([game.md](game.md)) uses all three: the Certified / Casual switch
  in `above`, the type label, lock and favourite star in `renderMarks`, and every free server of
  the region, tournament and password ones included, in `listed`. Play with passes no `listed`, so
  its specific view lists the region's choices as before.
- **Footer:** "Watch <name> instead", Cancel, Play together.

### After Play together

`runPlayTogether` (`playTogetherFlow.ts`) runs, and the dialog ticks each step. The current step
ends in "…"; done and waiting steps show their text without it (`playSteps`, `stepText`).

1. "Putting a hold on the server for you": `POST /sync/me/holds {"server_id", "map_name"}` answers
   `{ hold, state }` (`switching` or `ready`); the hold id is 16 lowercase hex characters.
2. "Switching the server to <map>", or "The server is already on <map>" (never with "…", and
   ticked at once, since the server answers `ready` straight away): while `switching`,
   `GET /sync/me/holds/<hold id>` once a second for at most 60 s, until `ready`.
3. "Starting Unreal Tournament" with the game closed, "Switching your game to the server" with it
   open (`isGameOpen` in `playWithGame.ts`, which asks `isGameRunning` once when Play together
   starts; a failed check reads as closed): `joinServer(…, { syncHold, syncJoin })` starts the game
   on the server, or hands the running game the link, with `SyncHold=<hold id>` and
   `SyncJoin=<their id>-<nonce>` ([game.md](game.md)). The running game is never closed. The nonce
   is 1 to 999 999 999 from `crypto.getRandomValues`, never the same twice in a row.
4. "Linking together with the group": the link itself happens in game once you spawn, so the
   launcher confirms it from the server list (`watchLink`, `linkConfirmed`). It reads the same list
   the dialog opened with (`fetchGatewayServers`) every 5 s (`LINK_POLL_MS`), the first read 5 s
   after the launch, for at most 2 minutes (`LINK_WAIT_MS`), and only while the dialog is open.
   - **Linked** when the chosen server lists your account as a player (not a spectator) and its
     `sync_group` id equals the group of their server (found by their player id, else the server
     the button named), both present. All four steps are ticked and the dialog says "You're linked
     with the group. Have fun!".
   - **Still waiting** while you are missing, the chosen server is in another group or none, or
     their server has no group. A failed read just waits for the next one.
   - **Time runs out:** step 4 stops being current (no "…", no tick) and the dialog says "Unreal
     Tournament has the link. You link up once you spawn."
   - The footer says Close from step 4 on, and the backdrop closes it too. Closing stops the reads.

**The Map of the Day uses the same flow** ([map-of-the-day.md](map-of-the-day.md#play-button)):
`runPlayTogether` also takes a target without a partner (`id: null`), which launches with the hold
and no `SyncJoin`. A caller can pass `partnerStays`, asked just before the launch. If it says no,
you play alone, except on a server that belongs to a sync group: that run ends as `partner_left`,
and `runInRegion` tries another server. The "Play with" dialog passes no `partnerStays`. The other
dialog also draws `Header`, `Steps` and `ErrorLine` from `PlayWithView.tsx`.

The web build can't open the dialog, so `e2e/play-together.spec.ts` drives it on
`e2e/playWithHarness.html`, which mounts `PlayWithModal` with a stand-in game that records each
start or switch. It checks a Play together run through a region with the game closed (the regions
with their flag and count, the group's server taken in the preselected region) that starts the game
on the held server with `SyncHold` and `SyncJoin` and ends linked once the list shows you on the
server, the same run with the game open switching the running game instead (no ini write), a run
through a specific server (only the selected region's servers, both ways between the views), a
taken hold that tries the other server in the region and then drops the region with the error,
servers that aren't `sync_ready` (a region of only such servers gone, a mixed region holding its
ready one), a refused hold whose error names the server, a Close during step 4 that stops the list
reads, and an ask that waits with the spinner and is withdrawn on Cancel.

The dock's Play buttons are desktop-only too, so `e2e/friends.spec.ts` checks them on
`e2e/friendRowsHarness.html`, which mounts `FriendsTab` with a stand-in Play and a Watch that runs
`watchFriend` against a stand-in game: a friend in `joinable` gets Play, which runs; one who isn't
gets Not joinable, disabled with its reason in the menu, behind Watch. Watch starts the closed game,
or moves the open one, on the friend's server as a spectator that follows them.

Errors stay in the dialog, above the pick shown again:

| Cause | Says |
|---|---|
| 409, or the hold failed `taken` | "That server was just taken. Pick another one." |
| 404, or the hold failed `offline` | "<server> isn't available right now.", the server by its label (`serverLabel`, e.g. "NO 1 isn't available right now."); "That server isn't available right now." for a row with no name (`offlineMessage`) |
| the hold failed `unknown_map` | "That server can't load <map>. Pick another one." |
| `expired` | "The hold ran out before the game started. Try again." |
| still switching at 60 s | "That server didn't get ready in time. Pick another one." |
| 400, 429, 503 | the body's `message` (as the other `/sync/me` errors), 401 as there |
| no answer | "Play together can't be reached right now. Try again in a minute." |
| the launch throws, or another Join is starting | its message, or "Another Join is still starting. Try again in a moment." |
| the region has no free server left | "No free server is left in that region. Pick another one." |

**Trying again by itself** (`runInRegion`; a specific server gets a single try through it): when the hold fails `taken`,
`offline`, `unknown_map`, `partner_left` or with the 60 s timeout, that server is marked failed and the flow runs
again on another server in the same region (`pickInRegion` past the failed ones), up to three
servers in all (`REGION_TRIES`). The steps restart for the new server under a quiet line, "Trying
another server in <region>…". After the third failure, or when the region has no other server,
the dialog shows the last error over the region list. Any other error stops at once. Cancel stops
it at once.

A server that was taken, offline, can't load the map or didn't get ready in time drops out of the
lists for the rest of the dialog, and a region whose servers all failed drops out with it. A network blip
while polling doesn't stop the wait. Cancel, Escape or closing the dialog aborts the run: polling
stops and nothing launches; the hold then expires on its own. The backdrop doesn't close the
dialog while the steps run.

### Ask to play

Ask to play opens the same dialog in an asking state, under their map and "You will get your own
server to play this map together with them.", with no picker yet, and `runAsk` (`askToPlayFlow.ts`)
runs. While the ask is sent and while it waits, the `role="status"` line starts with the app's
spinner (`ui/spinner.tsx`), which stands still under reduced motion like every animation:

- `POST /sync/me/asks {"target": "<id>"}` answers `202 {"ask", "state"}`; the ask id is 16
  lowercase hex characters, and `state` is `waiting`, `accepted` or `declined`. While it is sent
  the dialog says "Asking <name>…". The `POST` goes out a tick after the dialog mounts, so a
  development double mount still sends one ask.
- **Waiting:** "The player has been sent your join request. They will be given the message at
  their next death. Please wait…", with Cancel.
  `GET /sync/me/asks/<ask id>` answers `{"state"}` (`waiting`, `accepted`, `declined` or
  `expired`), once every 2 s (`ASK_POLL_MS`) for at most 2 minutes (`ASK_WAIT_MS`), and only
  while the dialog is open. A network blip doesn't stop the wait.
- **Accepted:** the dialog moves straight on to the picker, under "<name> accepted your request!
  Select a server below to link up.", with the steps of Play together; no second ask happens.
- **Declined, expired, gone (a 404 while waiting), or still waiting after 2 minutes:**
  "<name> can't play right now.", with Close. They all look the same.
- An immediate `accepted` (they changed to Open meanwhile) skips the waiting; an immediate
  `declined` shows the same line.
- **Cancel, Escape, the backdrop or closing the dialog** stops the polling and withdraws the ask:
  `DELETE /sync/me/asks/<ask id>` answers 204. An ask that lands after the dialog closed is
  withdrawn too; a failed withdrawal is ignored (the ask then expires on its own). The 2-minute
  stop and a refusal while waiting also withdraw it.
- **Errors** show in the dialog, in place, with Close:

| Cause | Says |
|---|---|
| 404 | "That player isn't on a server right now." |
| 400, 429, 503 | the body's `message`, else as the other `/sync/me` errors |
| 401 | "Sign in again to manage your friends." |
| a body that isn't the contract | "That answer couldn't be read. Try again in a minute." |
| no answer | "Play together can't be reached right now. Try again in a minute." |

A target that isn't a player id, or an ask id that isn't 16 lowercase hex characters, is refused
before any request.

### Watch

Watch spectates through the existing Spec path (`joinServer(…, asSpectator: true)`), with no hold
and no join option. A Watch that starts from a person also sends that person's account id as the
follow option (`{ follow: id }`, [game.md](game.md#launching-and-joining)), so the game views them
and keeps finding them again, also on another server of their sync group, until you pick another
view yourself. The id is the one the server list shows for them (a friend's `id` is a
`ServerPlayer.id`, as in `friendServerOf`); `playWithGame.test.ts` locks that.

- **The dock** (`watchFriend` in `playWithGame.ts`) reads the server list for the friend's
  `server_id` first ("That server isn't listed right now." when it is gone) and follows the friend;
  its error shows in the Friends tab.
- **"Watch <name> instead"** in the dialog spectates their server, follows them and closes the
  dialog.
- **A synced group's server picker** follows the row's player when the server lists exactly one
  (`personToWatch` in `GroupPickers.tsx`); a server with more players is watched with no follow
  ([A synced group](#a-synced-group)).
- **A Servers page row's** Watch is the server's own and sends no follow.

## Phones and the web

- **Phones and touch screens** (touch, or below `lg`): the pill sits above the bottom tab bar and
  opens a bottom sheet (`ui/modal.tsx`, full screen below `sm`) with the same content; the sheet's
  own header holds the title and close. Every control is 44 px on touch, and at 380 px and
  narrower a received request's buttons show their icons only. Moving to another page (a row's name opens the profile) closes the sheet.
- **The web** has everything above. Neither the web nor phones can start the game, so they have
  no Play, Play together, Ask to play, Not joinable or Watch, and no Off hint;
  `e2e/play-together.spec.ts` checks the Servers page (with your own setting Off, and with a
  `joinable` list), the dock card and the phone sheet.
- The mobile crawl covers the dock's sheet as the `friends-dock` modal of `home:signed-in`, with
  the synthetic `/sync/me` body in `e2e/mobile/fixtures/synthetic/friends.ts`. Settings › Friends
  is a section of the Settings modal the crawl already opens, like Privacy; `e2e/friends.spec.ts`
  checks it on a phone (fits, 44 px controls), along with the dock, the profile buttons, the old
  link and the phone sheet. The synthetic body has a friend online, so the sheet shows all three
  sections.
