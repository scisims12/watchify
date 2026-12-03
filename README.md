<div align="center">

<img src="public/logo.svg" alt="Watchify logo" width="112" height="112">

# Watchify

### Movies are better together. 🍿

**Create a room. Invite your friends. Watch in sync.**

A real-time watch-party website with synchronized playback, live chat, host controls, and Google Drive video support.

[![Live Website](https://img.shields.io/badge/Watchify-Live%20Website-0A84FF?style=for-the-badge&logo=googlechrome&logoColor=white)](https://watchify.mixify.co.in/)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-Realtime-111111?style=for-the-badge&logo=socketdotio&logoColor=white)](https://socket.io/)

[**🌐 Open Watchify**](https://watchify.mixify.co.in/) · [**💜 Mixify**](https://mixify.co.in/) · [**👨‍💻 Developer Portfolio**](https://portfolio.mixify.co.in/)

</div>

---

## ✨ Features

| Feature | Description |
| --- | --- |
| 🎬 Synced playback | Play, pause, seek and resync across viewers. |
| 👑 Host controls | Everyone / host-only / request-remote, member management and host transfer. |
| 💬 Chat & reactions | Live chat, reactions and timeline reaction markers. |
| ☁️ Google Drive | Optional Google login to select Drive files, plus public Drive links where accessible. |
| 🔊 Automatic audio compatibility | FFmpeg-based compatible audio for Google Drive videos with unsupported soundtracks; no manual Audio Fix button. |
| 🌐 Multi-language audio | Choose from detected Hindi, English or other embedded audio tracks for supported Google Drive movies; each viewer chooses independently. |
| 📺 Video sources | YouTube, Vimeo, direct video links, uploads and HLS where supported. |
| 🔐 Private rooms | Invite codes, optional passwords, room settings and moderation. |
| 🍿 Movie night extras | Queue, captions for HTML5 videos, BRB, countdown, glow, vibes, notes and recap. |
| 📱 Responsive UI | Watch together on desktop and mobile browsers. |

> Playback depends on browser codecs, Google Drive access, network speed and available server resources. Automatic audio conversion does **not** guarantee support for every possible media format.

## 🚀 Try Watchify online

Open **[watchify.mixify.co.in](https://watchify.mixify.co.in/)**, enter your nickname, and press **Create new room**. Send the invite link or room code to friends. **No Watchify account is required.** Google login is only needed if you choose to connect your personal Drive.

## 💻 Run on localhost

### Requirements

- [Node.js 20+](https://nodejs.org/) and npm
- [FFmpeg](https://ffmpeg.org/) on PATH for automatic Google Drive audio conversion
- **FFprobe** (typically included with FFmpeg) on PATH for detecting embedded audio languages
- Optional: `yt-dlp` on PATH for supported third-party public video links

### Windows / PowerShell

1. Download/clone the repository and open PowerShell in the folder containing `package.json`.
2. Install dependencies once:

   ```powershell
   npm install
   ```

3. Check FFmpeg:

   ```powershell
   ffmpeg -version
   ```

4. Run the app:

   ```powershell
   npm start
   ```

5. Open **http://localhost:3000** on your laptop.

Press **Ctrl+C** to stop the server. Restart it after changing server code.

### 📱 Test localhost on your phone

1. Keep `npm start` running on your laptop.
2. Connect phone and laptop to the **same local network/Wi-Fi**.
3. Run `ipconfig` on Windows and find the laptop's **IPv4 Address** (e.g. `192.168.1.49`).
4. On your phone open `http://YOUR_LAPTOP_IP:3000` (example: `http://192.168.1.49:3000`).
5. If the connection fails, check that Windows Firewall allows Node.js on your trusted **Private** network and that Wi-Fi client isolation is disabled.

Do **not** use `localhost` in the phone browser: that points to the phone itself. Google OAuth on the LAN IP is a separate limitation; use the registered localhost callback on your laptop or the deployed HTTPS site for Drive sign-in.

## ☁️ Optional Google Drive OAuth setup

1. In [Google Cloud Console](https://console.cloud.google.com/), enable **Google Drive API**, configure the OAuth consent screen and create a **Web application** OAuth client.
2. Add this exact local **Authorized redirect URI**: `http://localhost:3000/google-drive/callback`.
3. Copy `.env.example` to `.env` beside `server.js`, then set:

   ```dotenv
   GOOGLE_CLIENT_ID=your-client-id
   GOOGLE_CLIENT_SECRET=your-client-secret
   GOOGLE_REDIRECT_URI=http://localhost:3000/google-drive/callback
   ```

4. Restart `npm start`. Your credentials load from `.env` automatically, so there is **no need to type them again in PowerShell**.

On production, register `https://watchify.mixify.co.in/google-drive/callback` and configure the matching host environment variables. Google `drive.readonly` is a **restricted scope** and may require Google verification for public use. Apps in Testing mode may be limited to test users.

**Never commit `.env`, credentials or access tokens.** Google Drive authorization tokens live in server memory and may require signing in again after restart.

## 🎧 Audio compatibility and buffering

- Google Drive audio conversion starts **only when needed**: an FFmpeg codec probe (`/drive-probe`) checks the first soundtrack, and conversion runs when it is AC-3, E-AC-3, DTS or TrueHD, or when a viewer picks another audio language. AAC, MP3 and Opus movies play natively with zero conversion. If FFmpeg is missing the movie simply plays its original sound.
- **Streaming stability v5:** resolved Drive URLs and DNS lookups are cached (faster seeks), the Drive relay uses a 4 MB buffer, `preload` is `auto`, watched ranges are browser-cacheable, upload `requestTimeout` is disabled (long uploads were cut at 5 minutes), keep-alive is 65 s for Cloudflare/Render, and the picture is never held more than 7 s waiting for converted audio or when compatible audio fails.
- FFmpeg must be installed on the server; set `FFMPEG_PATH` if it is not on PATH.
- For Google Drive movies with **two or more detectable audio tracks**, open **More (⋯) → Audio language** to select a language. The list comes from the movie's track metadata; when language information is missing it shows a generic track label.
- Audio-track discovery uses **FFprobe** (`ffprobe` on PATH or the `FFPROBE_PATH` environment variable). When probing is unavailable or fails, the movie keeps playing its default soundtrack and the language selector remains hidden.
- Each viewer can choose a different soundtrack. Switching tracks restarts that viewer's compatible audio at the current movie timestamp, so a brief loading pause may occur.
- This selector currently applies to **Google Drive compatibility streams**, not to YouTube, Vimeo or all uploaded/direct files.
- Conversion can start separate jobs per viewer. `MAX_AUDIO_JOBS` defaults to `2` (capped at `4`).
- Audio and video are synchronized after starting and seeking, but network buffering or low-CPU hosting can still cause short delays.
- For most reliable playback, use H.264/AAC MP4 when possible. Larger production deployments should consider shared adaptive-bitrate transcoding rather than per-viewer FFmpeg.

## 🎥 Video source support

- **YouTube** and **Vimeo** using their respective embeds
- **Direct links:** MP4, WebM, Ogg, MOV and HLS where the browser supports them
- **Uploaded videos:** stored temporarily for the room
- **Google Drive public links:** only if Google permits direct download; a playable Drive preview is not proof of direct stream access
- **Google Drive account:** optional OAuth connection for authorized files
- **Other public websites:** optional `yt-dlp` where supported; availability varies by source

DRM-protected subscription platforms (such as Netflix, Prime Video or Disney+ Hotstar) **cannot** be streamed through Watchify.

## 🚀 Deploy on Render

1. Connect the GitHub repository to a **Render Web Service**.
2. Use build command `npm install` and start command `npm start`.
3. Set Google OAuth values in **Render → Environment**, never in public files.
4. Ensure FFmpeg is available in your deployment environment for automatic audio conversion.
   Install **FFprobe** as well to enable multi-language track detection.
5. Connect your domain and check `/healthz` (returns `{"ok":true}`).

Room state is in memory; uploads are temporary. **End party** removes that room's uploads, and abandoned rooms are cleaned up after the reconnect grace period. Redeploys/restarts end active rooms. Use **one instance** and configure disk, bandwidth and upload limits (`MAX_MB`, `MAX_ROOM_MB`, `MAX_TOTAL_MB`) for your host. Configure `TRUST_PROXY` only for your actual trusted proxy setup.

## 🔒 Privacy and responsible use

- Guest joining does not require registration.
- Rooms and server uploads are temporary, not permanent cloud storage.
- Deletion cannot remove files already downloaded or cached outside Watchify.
- Stream only content you have permission to use.


## Mini-player and chat alerts

- **Auto mini-player** is on by default. Supported browsers can open video Picture-in-Picture when you switch tabs, subject to their site permissions and playback requirements. The app never forces playback or opens a new window from a visibility-change event.
- Use **Mini-player** before switching apps when automatic PiP is unavailable. Uploaded, Google Drive and direct/HLS HTML5 videos support this where the browser exposes standard PiP or Safari presentation mode. YouTube and Vimeo embeds use their own browser/provider controls.
- Incoming messages appear over the movie for eight seconds, with at most three previews. Tap a preview to open chat. On iPhone, Watchify's fullscreen button uses the screen-filling page layout so chat remains visible; native video fullscreen and native PiP cannot display HTML chat overlays.
- Press **Enable chat alerts** once to grant notification permission. While the party remains open, messages received in another tab/window or native PiP can appear as system notifications. Clicking one focuses the matching room and opens chat. Turning alerts off leaves fullscreen previews enabled.
- HTTPS and browser notification support are required for system alerts. Device focus modes, denied permissions and mobile background suspension can prevent alerts. This is not push messaging after the page closes. Mobile operating systems may also suspend playback, sockets or the separate converted Drive soundtrack; uninterrupted background playback cannot be guaranteed on every device.

Validation before release: test a direct MP4 and Drive video on desktop Chrome/Edge and mobile Safari/Chrome; try tab/app switching, manual PiP, fullscreen chat, notification allow/deny, notification clicks and host pause/seek while a viewer uses PiP.


## Watchify 2.0 development branch
- Room-lifetime capability links protect uploaded media and subtitles; anyone with the full link can use it while the room is active. They are not individual user authentication.
- Room passwords are stored as keyed digests, and chat history is limited to 150 messages in RAM until the room ends. Replies and timestamps are supported.
- The external yt-dlp resolver is disabled by default. Enable `ENABLE_EXTERNAL_RESOLVER=1` only in a network-isolated deployment.
- Periodic viewer resync includes server timestamps. YouTube loading failures now reject with a timeout.
- PWA manifest and install affordance, metadata, dark violet UI and chat notification privacy toggle added. Installation depends on browser support; no offline media or background push is promised.
- Still pending: Redis and persistent storage, WebRTC/TURN, cross-device profiles, shared transcoding, full end-to-end browser verification and remaining roadmap items. This branch is not a production release.

## Experimental Watchify feature suite
The optional **More features** panel offers room-local WebRTC voice/video (up to six participants), per-device audio ducking, chat edit/delete/reactions/read indicators, local friend requests, per-device public-video watch history, player diagnostics, and manual HLS quality levels where exposed by hls.js. These features require browser testing on real devices. Enabling a microphone/camera is opt-in; use HTTPS in production. Calls are peer-to-peer and can fail across restrictive networks. Configure `TURN_URL`, `TURN_SECRET`, `TURN_SECRET` to provide a relay; prefer short-lived TURN credentials in production. Google Drive and other private uploads cannot be permanently restored, and native browser picture-in-picture/background playback restrictions still apply.

Set `ROOM_STATE_FILE` to a **durable, writable, private filesystem path** (for example `/data/watchify/rooms.json`) to preserve limited non-private room metadata, chat and supported public media links during restarts on a single server instance. This is *not Redis, not a multi-instance store*, and does not restore active playback, Drive OAuth tokens, private uploads, live calls, or notifications. Saved rooms resume paused, and only snapshots less than two hours old are restored. Avoid placing the file inside the public directory, back it up appropriately, and restrict filesystem access. Restart-resume tokens and room HMAC secrets are persisted there; protect them carefully. With no ROOM_STATE_FILE the original temporary-memory behavior remains.

Live deploy and multi-device end-to-end verification were not performed as part of this branch. Do not merge until all critical playback paths and peer calls have passed device tests.

### TURN credential security
The `/rtc-config` route requires membership in an active room and uses `TURN_SECRET` to generate coturn-compatible, time-limited HMAC-SHA1 REST credentials (username expires in 30 minutes). Configure coturn with `use-auth-secret` and `static-auth-secret` matching `TURN_SECRET`, and provide `TURN_URL`. A relay connection may need refreshing for calls lasting beyond credential expiry; this feature does not guarantee continuous multi-hour relay connections.

---

<div align="center">

**Made with ❤️ by [Priyanshu Sharma](https://portfolio.mixify.co.in/)**

[Watchify](https://watchify.mixify.co.in/) · [Mixify](https://mixify.co.in/) · [Portfolio](https://portfolio.mixify.co.in/)

</div>
