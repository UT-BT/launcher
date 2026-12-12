# Friends

The Friends page, the signed-in player's sync data it reads and writes under `/sync/me`, the
profile's Add friend and Block, the friend marker and Friends filter in the server browser, and
Join a friend. Read it before touching any of them. The server browser itself, groups and the
join path are in [game.md](game.md); profiles in [records.md](records.md).

Friends are the player's trust list in game (`!sync trust`): a friend joins you without asking.
Every change here reaches the game at once, and the game's own changes show here on the next read.

## Where the code lives

| Path | Holds |
|---|---|
| `app/utils/syncMe.ts` | the `/sync/me` types, `parseSyncMe`, the six fetchers, `SyncMeError` and the plain messages (`syncMe.test.ts`) |
| `app/utils/syncMeStore.ts` | the one shared store: reads, the live 30 s poll, writes that answer the fresh body (`syncMeStore.test.ts`) |
| `app/hooks/useSyncMe.ts` | `useSyncMe(accessToken, { live })`: the store as `{ data, loaded, error, refresh, write }` |
| `app/utils/friendJoin.ts` | the server pick, the join option and its nonce, the lines Join shows (`friendJoin.test.ts`) |
| `app/hooks/useFriendJoin.ts` | Join a friend on desktop: pings the candidates, picks, joins through `useServerJoin` |
| `app/components/friends/` | `WhoCanJoinYou`, the three lists (`FriendsLists.tsx`), the Join button, status line, Off hint and friend marker (`FriendBits.tsx`), the profile buttons (`ProfileFriendActions.tsx`, `.test.tsx`) |
| `app/components/pages/FriendsPage.tsx` | the page (`FriendsPage.test.tsx` covers its states) |

## The data: `/sync/me`

Every call sends the signed-in user's bearer and acts on that account only; the answers are
`Cache-Control: no-store`. The bodies are plain JSON, not the `{ success, data }` envelope.

`GET /sync/me` answers `SyncMe`:

| Field | Holds |
|---|---|
| `mode` | "Who can join you": 1 Open, 2 Ask, 3 Friends only, 4 Off (`SYNC_MODES`); missing or unknown reads as Ask |
| `max_list` | the cap on each list; `null` when absent |
| `friends` | `{ id, name, trusts_you, playing, join }`, playing first, then by name |
| `added_you` | `{ id, name }`: players who have you as a friend, minus your friends and anyone you block |
| `blocked` | `{ id, name }`: your blocks |

- `playing` is `null` or `{ server_id, map_name, spectator }`, with `server_id` the id of a row of
  the public server list.
- `join` is `null`, `'join'` or `'ask'`: whether in-game discovery would let you join that friend
  on a Certified or Casual server, and whether they would be asked. Your own setting doesn't change
  it; the launcher handles your own Off (below).
- `parseSyncMe` bounds what it reads: ids must be 1 to 20 digits with no leading zero, names are
  trimmed and cut to 64 characters (an empty name shows the id), lists stop at 1000 rows and
  repeat ids are dropped. A `join` without `playing` reads as `null`.

Writes answer the fresh `GET` body:

| Fetcher | Call |
|---|---|
| `saveSyncMode(token, mode)` | `PUT /sync/me/mode` with `{ "mode": 1-4 }` |
| `addFriend` / `removeFriend(token, id)` | `PUT` / `DELETE /sync/me/friends/<id>` |
| `blockPlayer` / `unblockPlayer(token, id)` | `PUT` / `DELETE /sync/me/blocks/<id>` |

A target id that isn't a player id is refused before any request.

### Errors

Error bodies are `{ "message": "..." }` and the launcher shows the message as is (cut to 200
characters). Without one it falls back by status: 400 "That change isn't valid.", 404 "That
player wasn't found.", 409 "Your list is full.", 429 "Too many changes at once. Try again in a
minute.", 503 "Friends can't be changed right now. Try again in a minute.". A 401 always says
"Sign in again to manage your friends." A network failure or timeout says "Friends can't be
reached right now. Try again in a minute."; a 200 that isn't the contract says "Friends couldn't
be read.".

### The store

`syncMeStore` holds one account's data for every surface (the page, the profile, the server
browser), so they agree after a write.

- `attach(token, live)`: a live owner (the Friends page, the server browser) starts a
  `createPoller` read now and every 30 s while the document is visible; it rests while hidden, so
  nothing reads in the background. Any other owner (a profile) reads once on mount.
- A write sets the fresh body at once. A read that started before the write landed is dropped,
  so it can't bring back old lists.
- A failed read keeps the lists and sets `error` (a 503 leaves them as they were). A failed write
  changes nothing and returns its message to the caller, which shows it in place.
- Another account (a sign-in change) starts from nothing.

## The Friends page

Route `friends` (`/friends`), sidebar entry "Friends" in the UTBT.net group. Signed out, it shows
one line and Continue with Discord, which opens the usual sign-in prompt. Signed in:

- **Who can join you**: four radio buttons, each with its line ("Anyone joins without asking",
  "Friends join; others ask", "Only friends see and join you", "Nobody sees or joins you"),
  under "Saves at once and applies in game right away.". A click saves at once.
- **Friends**: "Friends can join you without asking.", Add friend (the shared
  `PlayerSearchInput`, your friends and you left out), then one row per friend: the name through
  `PlayerInfo` (it links to the profile), "Added you too" when `trusts_you`, and where they are:
  "Playing <map> on <server>", "Spectating …", or "Not playing now" (the server name comes from the
  server list; without it only the map shows). Desktop adds Join or Ask (below). Remove asks to
  confirm in the row. "N of max" shows beside the title from 90 % of `max_list`.
- **Added you**: each with Add back.
- **Blocked**: "A blocked player isn't told.", each with Unblock.
- Errors: a failed read shows its message above the sections; a failed write shows its message in
  the section it came from.
- Refresh: on open, after each write (from the write's answer), every 30 s while visible, and from
  the Refresh button or a pull. The page also reloads the public server list on the same cadence,
  keeping each address's last ping, and shares it with the server browser's cache.

Phones: the sections stack in one column, rows wrap their buttons under the name, and every
button is 44 px on touch. The mobile manifest crawls `friends` (signed out) and
`friends:signed-in` (the synthetic `friends-signed-in` set). The signed-out page reads nothing of
its own, so its recorded `friends` set holds only the shell's Patreon list.

## Player profiles

Signed in, on anyone else's profile, the hero shows Add friend or Remove friend, and a "More
player actions" menu with Block or Unblock. They read the store (one read on open) and write
through it; an error shows under them.

## Server browser

Signed in, from the same store:

- **Friend marker.** A server with friends on it (players or spectators, matched by player id)
  shows a line under its name: a friend icon with the count ("2 friends" for screen readers) and
  the friends' names, in the table row and on the phone card face.
- **Friends filter.** A "Friends" checkbox next to "Synced" (`FilterState.friendsOnly`) keeps
  only those servers. It is saved with the other filters and presets; a saved state without it
  loads with it off, and signed out it does nothing. Signed in, it lists no server until the
  first read of your friends lands.
- **Full groups.** When no member of a group has a free slot, the group detail shows Join or Ask
  for each group player who is your friend with `join` set, named ("Join Ann"). The line after the
  click shows only in the group of the friend it is about. The plain
  `!sync join` line stays when the group has other players. A group with a free slot is unchanged.

Signed out, neither the marker nor the filter shows.

## Join a friend

Desktop only: the web shows no Join or Ask, as it hides Join today. A friend with `join` set gets
Join (`'join'`) or Ask (`'ask'`).

- **Your own Off** disables every Join and Ask and shows "Set Who can join you to anything but Off
  to join friends". A missing install disables them too, like the browser's Join.
- **The pick** (`pickFriendServer`), from the current server list, lowest ping first among equals.
  Servers that need a password are skipped, and so are servers in tournament mode, which never
  group.
  1. A server of the friend's group, or the friend's own server when they are in no group, with a
     free player slot: connect with no option.
  2. A server of the same type (Certified or Casual) on the friend's map with a free slot and no
     group: connect with the option.
  3. An empty server of the same type (no players, no spectators, no group): connect with the
     option.
  4. Nothing fits: "No free Certified server right now. Try again in a minute." (or Casual). When
     the friend's server isn't in the list: "No free server right now. Try again in a minute."
- **Ping order.** Known pings first, lowest first; unknown pings (none, 0, or the failed 999)
  last; then by server name. Before picking, the launcher pings the friend's type's servers that
  have no ping yet (6 at a time, each address cached for a minute).
- **The option** is `SyncJoin=<friend id>-<nonce>`: the nonce is 1 to 9 digits, drawn from
  `crypto.getRandomValues` and never the same twice in a row. It goes through
  `joinServer(…, { syncJoin })` to both the launch and the running-game link
  ([game.md](game.md#launching-and-joining)); main refuses any other shape.
- **After the click** one line says what happens next: "Joining Ann", or for Ask with the option
  "Asking Ann: they'll see it between runs". A pick by rule 1 says "Joining Ann" for Ask too, since
  joining a group's server puts you in the group. A launch error shows the usual Launch Error.

## Web differences

The web has the page, the lists, the setting, the profile buttons, the marker and the filter. It
has no Join or Ask, no pings and no group Join buttons, because it can't start the game.
