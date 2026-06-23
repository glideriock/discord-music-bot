# Discord Music and Reminder Bot

This bot plays music in Discord voice channels, mainly from YouTube, and supports simple reminders.

## Why this stack

- `discord.js` is the main Discord API library. The current GitHub release shown during research was `14.26.4` on May 1, 2026.
- `@discordjs/voice` is the official Discord voice package for `discord.js`.
- `yt-dlp` is used as an external extractor/streamer instead of `ytdl-core`. YouTube changes often, and `yt-dlp` releases fixes quickly. The latest release found during research was `2026.06.09`.
- `@distube/ytdl-core` was not chosen because its GitHub repository is archived and its README says it will no longer be maintained.

## Requirements

- Node.js 22. Node 26 may have compatibility issues with Discord voice libraries.
- A Discord bot token.
- `yt-dlp` available on your `PATH`, or set `YT_DLP_PATH` in `.env`.
- `@noble/ciphers` is included so `@discordjs/voice` has an encryption backend.
- A bot invite with these permissions:
  - Use Slash Commands
  - Connect
  - Speak
  - Send Messages
  - View Channels

## Setup

This project includes a `.node-version` file pinned to Node 22. If you use `fnm`, open a new PowerShell window in this folder and check:

```powershell
node --version
```

It should print `v22.x`.

```bash
npm install
cp .env.example .env
```

On Windows PowerShell, if `npm` is blocked by the execution policy, use `npm.cmd` instead:

```powershell
npm.cmd install
```

Fill in `.env`:

```bash
DISCORD_TOKEN=your_bot_token_here
DISCORD_CLIENT_ID=your_application_client_id_here
DISCORD_GUILD_ID=your_test_server_id_here
YT_DLP_PATH=yt-dlp
```

For development, keep `DISCORD_GUILD_ID` set. Guild slash commands update almost instantly. If you remove it, commands are registered globally and can take longer to appear.

## Install or update yt-dlp

Windows with winget:

```bash
winget install yt-dlp.yt-dlp
winget upgrade yt-dlp.yt-dlp
```

Python/pipx:

```bash
pipx install yt-dlp
pipx upgrade yt-dlp
```

Manual install options are available in the official `yt-dlp` repository.

## Register commands

```bash
npm run deploy:commands
```

Windows PowerShell:

```powershell
npm.cmd run deploy:commands
```

## Run the bot

Development:

```bash
npm run dev
```

Windows PowerShell:

```powershell
npm.cmd run dev
```

Production:

```bash
npm run build
npm start
```

## Commands

- `/play query:<url or search text>` plays a YouTube URL or the first YouTube search result.
- `/skip` skips the current track.
- `/stop` stops playback and clears the queue.
- `/pause` pauses playback.
- `/resume` resumes playback.
- `/queue` shows the current queue.
- `/nowplaying` shows the current track.
- `/remind minutes:<number> message:<text>` creates a reminder.
- `/reminders` lists your pending reminders.

## Notes

- This bot streams audio through `yt-dlp`. If YouTube playback breaks, update `yt-dlp` first.
- The reminder data is stored in `data/reminders.json`.
- Code and identifiers are written in English, while bot messages are also English for consistency.
- Respect YouTube, Discord, and copyright rules in the server where you run this bot.

## Sources checked

- Discord.js GitHub release listing: https://github.com/discordjs/discord.js
- Discord.js voice package listing in the Discord.js repository: https://github.com/discordjs/discord.js
- yt-dlp releases: https://github.com/yt-dlp/yt-dlp/releases
- Archived `@distube/ytdl-core` repository and maintenance note: https://github.com/distubejs/ytdl-core
