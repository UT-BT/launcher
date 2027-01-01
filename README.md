<img src="./app/assets/logo.png" width="128" alt="UTBT logo"/>

# UTBT Launcher
[![stable](https://img.shields.io/github/v/release/UT-BT/launcher?sort=semver&label=stable)](https://github.com/UT-BT/launcher/releases/latest)

Gone are the days of finding ISOs, manually downloading and applying patches, and trying to figure out what settings you need to get involved in the BunnyTrack community.

The UTBT Launcher does all of this for you. It gets Unreal Tournament 1999 installed and patched, gets you onto our servers, and it's also where you'll find everything else happening on UTBT (maps, records, rankings, teams, cups, etc.).

It's built for the [UTBT](https://utbt.net) community and optimized for what we run, but obviously you're free to use it even if you don't play BT.

Most of it also runs in your browser at [utbt.net](https://utbt.net), so you can have a look around before installing anything. You only need the launcher for things that touch the game itself, like installing it, joining servers and changing your settings.

## Features

### Playing the game
- Download and install Unreal Tournament 1999 on Windows, using Epic Games' legal distribution. If you already have it installed, just point the launcher to your folder.
- Upgrade or downgrade your patch within seconds.
- Join or spectate any UTBT server directly from the server browser, and save your favorites.
- Add friends, see who's online, and use Play together to get your own server on the same map, linked with theirs.
- Change your graphics, audio, key binds and gameplay settings without having to dig through ini files. You can export your settings to share them with others too.
- Save different game profiles and switch between them.
- Automatic demo uploads for your certified runs. You can turn this on in the settings, for personal bests or only world records.

### Maps and records
- Browse every map with its leaderboard, medals and reviews, and download it straight into your game.
- Watch replays of verified runs, or compare up to 10 of them side by side to see exactly where you're losing time.
- World records for both solo and team maps.
- Player profiles with all your caps, personal bests, playtime and achievements.
- Medal Hunt, which shows you the medals you're closest to getting.
- Cap It All, for those of you trying to cap every single map.

### Rankings and challenges
- Rush Rating is our player ranking. Your certified times earn you points, and there are titles for the best players every month and year.
- Map of the Day gives everyone the same map to cap each day. Keep your streak going, help reach the shared goal and get some extra Rush points for it.
- Achievements to work towards, and titles to show off next to your name.
- UTBT Recap, a look back at your year on UTBT.

### Teams and events
- Create or join a team, with your own tag, logo and stats.
- Cups are run fully through the launcher: signups, brackets, match scheduling, map picks and bans, and stats.
- Predict who's going to win each match using coins (not real money) and climb the predictions leaderboard.
- Tools for streamers: match, lineup and score controls, scenes for OBS, an OBS kit to get you set up, and a cam tool which opens four spectator windows that follow your lineup (desktop only).

### Everything else
- Customized homepage showing what's happened since you last logged in.
- A bunch of themes, including a Seasonal one which changes throughout the year.
- The website works properly on your phone.
- The launcher keeps itself up to date, so you only have to install it once.

## Coming Soon
- Ability to start your own local UTBT server for testing

## Getting Started
1. Download and install the [latest version of the UTBT Launcher](https://github.com/UT-BT/launcher/releases/latest/download/utbt-launcher-setup.exe).
2. Login with Discord, this is what connects you to your UTBT account.
3. Go to Installation in the settings and download the game, or select the folder if you already have it. If you downloaded it, select the folder you installed it to once the setup is done.
4. Install the latest patch from the same page if you need it.
5. Pick a server and start playing!

## Requirements
- Windows 10/11. MacOS and Linux support _may_ come in the future, but you can use [utbt.net](https://utbt.net) until then.
- A Discord account.
- You don't need to have Unreal Tournament 1999 installed already, the launcher can do that for you.

## Community
- Website: [UTBT.net](https://utbt.net)
- Discord: [Join the UTBT Discord](https://discord.gg/utbt)
- YouTube: [UTBT on YouTube](https://youtube.com/@UTBTnet)
- Twitch: [UTBT on Twitch](https://twitch.tv/utbt)

## Contributing
Want to help out? Developer setup and build instructions are in [CONTRIBUTING.md](./CONTRIBUTING.md).

The website is built from the same code as the launcher, so you can also work on it in your browser:

- `npm run dev:web` starts the development server.
- `npm run build:web` creates the production build in `dist-web`.
- `npm run quality:web` runs typechecking, linting, unit tests, the production build and the bundle size check.
- `npm run test:e2e` runs the Playwright tests for desktop and mobile.
- `npm run test:e2e:live` runs a small smoke test against the real API.

It uses `https://gateway.utbt.net` and `https://api.utbt.net` by default. You can change these with `VITE_GATEWAY_BASE_URL` and `VITE_API_BASE_URL`.
