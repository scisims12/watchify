[![Watchify — Movie night, sorted. Watch in sync with friends. Open Watchify.](docs/readme/cover.png)](https://watchify.mixify.co.in/)

<p align="center">
  <a href="#inside-a-room"><strong>Inside a room</strong></a> &nbsp; · &nbsp;
  <a href="#features"><strong>Features</strong></a> &nbsp; · &nbsp;
  <a href="#local-setup"><strong>Local setup</strong></a> &nbsp; · &nbsp;
  <a href="#guides"><strong>Guides</strong></a> &nbsp; · &nbsp;
  <a href="https://mixify.co.in/"><strong>Mixify</strong></a>
</p>

## Inside a room

Choose **Create room**, share the invite link, and pick a video. Friends can join with a nickname and a room code. No Watchify account required.

![Watchify room with three ways to add a video, two viewers and a sample conversation](docs/readme/room.png)

## Features

| In the room | What you can do |
| :--- | :--- |
| **Synced playback** | Play, pause or skip ahead together. Use **Resync** if someone falls behind. |
| **Host controls** | Let everyone control playback, keep the remote or pass it to a friend. Set a room password or a member limit. |
| **Chat and reactions** | Reply to friends, react to a scene and jump back to a timestamped note. |
| **Video sources** | Paste a YouTube, Vimeo or direct video link, upload a file or connect Google Drive. |
| **Movie night** | Schedule a start time, queue the next video and check that everyone is ready before the countdown. |
| **Audio and captions** | Choose an available Drive audio track for your device. Add SRT or VTT captions to supported videos. |

### When someone starts buffering

The host can change the room’s buffering mode in **Menu › Room settings**.

| Smart | Together | Uninterrupted |
| :--- | :--- | :--- |
| Wait up to five seconds, then resume. | Wait until everyone is ready. | Keep playing for the rest of the room. |

Google Drive buffering only affects the viewer whose stream is loading.

## Local setup

Install [Node.js 20+](https://nodejs.org/) and npm. Run these commands in the folder containing `package.json`.

```sh
npm install
npm start
```

Open [localhost:3000](http://localhost:3000). Use `Ctrl+C` to stop the server. Run `npm test` to check your changes.

For Google Drive audio conversion and track detection, install [FFmpeg and FFprobe](https://ffmpeg.org/) and check that both are on your PATH. Personal Drive access also requires Google sign-in.

## Guides

<details>
<summary><strong>Test on your phone</strong></summary>

1. Keep `npm start` running on your laptop.
2. Connect phone and laptop to the **same local network/Wi-Fi**.
3. Run `ipconfig` on Windows and find the laptop's **IPv4 Address** (e.g. `192.168.1.49`).
4. On your phone open `http://YOUR_LAPTOP_IP:3000` (for example, `http://192.168.1.49:3000`).
5. If the connection fails, check that Windows Firewall allows Node.js on your trusted **Private** network and that Wi-Fi client isolation is disabled.

On your phone, `localhost` points to the phone itself. Use the laptop’s IP address instead. Google OAuth on the LAN IP is a separate limitation. Use the registered localhost callback on your laptop or the deployed HTTPS site for Drive sign-in.

</details>

<details>
<summary><strong>Supported video sources</strong></summary>

- **YouTube** and **Vimeo** using their respective embeds
- **Direct links** · MP4, WebM, Ogg, MOV and HLS where the browser supports them
- **Uploaded videos** · stored temporarily for the room
- **Google Drive public links** · only if Google permits direct download. A playable Drive preview is not proof of direct stream access
- **Google Drive account** · optional OAuth connection for authorized files
- **Other public websites** · optional `yt-dlp` where supported. Availability varies by source

DRM-protected subscription platforms (such as Netflix, Prime Video or Disney+ Hotstar) **cannot** be streamed through Watchify.

</details>

<details>
<summary><strong>Connect Google Drive</strong></summary>

1. In [Google Cloud Console](https://console.cloud.google.com/), enable **Google Drive API**, configure the OAuth consent screen and create a **Web application** OAuth client.
2. Set the local **Authorized redirect URI** to `http://localhost:3000/google-drive/callback`.
3. Copy `.env.example` to `.env` beside `server.js`, then add these values to the file.

   ```dotenv
   GOOGLE_CLIENT_ID=your-client-id
   GOOGLE_CLIENT_SECRET=your-client-secret
   GOOGLE_REDIRECT_URI=http://localhost:3000/google-drive/callback
   ```

4. Restart `npm start`. Your credentials load from `.env` automatically, so there is **no need to type them again in PowerShell**.

On production, register `https://watchify.mixify.co.in/google-drive/callback` and configure the matching host environment variables. Google `drive.readonly` is a **restricted scope** and may require Google verification for public use. Apps in Testing mode may be limited to test users.

**Never commit `.env`, credentials or access tokens.** Google Drive authorization tokens live in server memory and may require signing in again after restart.

</details>

<details>
<summary><strong>Audio tracks and streaming</strong></summary>

- Google Drive audio conversion starts **only when needed**. An FFmpeg codec probe (`/drive-probe`) checks the first soundtrack, and conversion runs when it is AC-3, E-AC-3, DTS or TrueHD, or when a viewer picks another audio language. AAC, MP3 and Opus movies play natively with zero conversion. Without FFmpeg, the browser must support the original audio codec.
- Resolved Drive URLs and DNS lookups are cached (faster seeks), the Drive relay uses a 4 MB buffer, `preload` is `auto`, watched ranges are browser-cacheable, upload `requestTimeout` is disabled (long uploads were cut at 5 minutes), keep-alive is 65 s for Cloudflare/Render, and the picture is never held more than 7 s waiting for converted audio or when compatible audio fails.
- FFmpeg must be installed on the server. Set `FFMPEG_PATH` if it is not on PATH.
- For Google Drive movies with **two or more detectable audio tracks**, open **More (...) › Audio language** to select a language. The list comes from the movie's track metadata. When language information is missing it shows a generic track label.
- Audio-track discovery uses **FFprobe** (`ffprobe` on PATH or the `FFPROBE_PATH` environment variable). When probing is unavailable or fails, the movie keeps playing its default soundtrack and the language selector remains hidden.
- Each viewer can choose a different soundtrack. Switching tracks restarts that viewer's compatible audio at the current movie timestamp, so a brief loading pause may occur.
- The language selector is available for **Google Drive compatibility streams**.
- Conversion can start separate jobs per viewer. `MAX_AUDIO_JOBS` defaults to `2` (capped at `4`).
- Audio and video are synchronized after starting and seeking, but network buffering or low-CPU hosting can still cause short delays.
- For most reliable playback, use H.264/AAC MP4 when possible. For larger deployments, consider shared adaptive-bitrate transcoding.

</details>

<details>
<summary><strong>Mini-player and chat alerts</strong></summary>

- **Auto mini-player** is on by default. When a video is playing, supported browsers can open Picture-in-Picture on a tab switch. Watchify also requests it when a mobile browser goes into the background, including on Home. Browser and OS permissions still apply. Some browsers require a tap or fullscreen playback. Paused videos stay paused. The desktop **Tools** menu includes the automatic playback window preference.
- Use **Mini-player** before switching apps when automatic PiP is unavailable. Uploaded, Google Drive and direct/HLS HTML5 videos support this where the browser exposes standard PiP or Safari presentation mode. YouTube and Vimeo embeds use their own browser/provider controls.
- Incoming messages appear over the movie for eight seconds, with at most three previews. Tap a preview to open chat. On iPhone, Watchify's fullscreen button uses the screen-filling page layout so chat remains visible. Native video fullscreen and native PiP cannot display HTML chat overlays.
- Tap the bell in **Room chat** on mobile or **Enable chat alerts** on desktop to request notification permission. Tap again to turn alerts off. On mobile, system notifications hide the message text by default and respect any saved preference. While the party remains open, messages received in another tab/window or native PiP can appear as system notifications. Clicking one focuses the matching room and opens chat. Turning alerts off leaves fullscreen previews enabled.
- HTTPS and browser notification support are required for system alerts. Device focus modes, denied permissions and mobile background suspension can prevent alerts. This is not push messaging after the page closes. Mobile operating systems may also suspend playback, sockets or the separate converted Drive soundtrack. Uninterrupted background playback cannot be guaranteed on every device.

Before releasing, test a direct MP4 and Drive video on desktop Chrome/Edge and mobile Safari/Chrome. Try tab/app switching, manual PiP, fullscreen chat, notification allow/deny, notification clicks and host pause/seek while a viewer uses PiP.

</details>

<details>
<summary><strong>Deploy on Render</strong></summary>

1. Connect the GitHub repository to a **Render Web Service**.
2. Use build command `npm install` and start command `npm start`.
3. Set Google OAuth values in **Render › Environment**, never in public files.
4. Ensure FFmpeg is available in your deployment environment for automatic audio conversion.
   Install **FFprobe** as well to enable multi-language track detection.
5. Connect your domain and check `/healthz` (returns `{"ok":true}`).

By default, room state is in memory. Uploads are temporary. **End party** removes that room's uploads, and abandoned rooms are cleaned up after the reconnect grace period. Redeploys/restarts end active rooms. Use **one instance** and configure disk, bandwidth and upload limits (`MAX_MB`, `MAX_ROOM_MB`, `MAX_TOTAL_MB`) for your host. Configure `TRUST_PROXY` only for your actual trusted proxy setup.

</details>

<details>
<summary><strong>Privacy and room data</strong></summary>

- Guest joining does not require registration.
- Keep a separate copy of your files. Room uploads are temporary.
- Deletion cannot remove files already downloaded or cached outside Watchify.
- Stream only content you have permission to use.
- Anyone with a full media or subtitle link can access it while the room is active. Share links only with people you trust.
- Room passwords are stored as keyed digests. The room keeps up to 150 chat messages in memory.
- The optional external video resolver requires `yt-dlp`. Only set `ENABLE_EXTERNAL_RESOLVER=1` in a network-isolated deployment.

</details>

<details>
<summary><strong>Experimental features and recovery</strong></summary>

The optional **More features** panel offers room-local WebRTC voice/video (up to six participants), per-device audio ducking, chat edit/delete/reactions/read indicators, local friend requests, per-device public-video watch history, player diagnostics, and manual HLS quality levels where exposed by hls.js. These features require browser testing on real devices. Enabling a microphone/camera is opt-in. Use HTTPS in production. Calls are peer-to-peer and can fail across restrictive networks. Configure `TURN_URL` and `TURN_SECRET` to provide a relay. Prefer short-lived TURN credentials in production. Google Drive and other private uploads cannot be permanently restored, and native browser picture-in-picture/background playback restrictions still apply.

Set `ROOM_STATE_FILE` to a **durable, writable, private filesystem path** (for example `/data/watchify/rooms.json`) to preserve limited non-private room metadata, chat and supported public media links during restarts on a single server instance. This single-instance setup cannot restore active playback, Drive OAuth tokens, private uploads, live calls, or notifications. Saved rooms resume paused, and only snapshots less than two hours old are restored. Avoid placing the file inside the public directory, back it up appropriately, and restrict filesystem access. Restart-resume tokens and room HMAC secrets are persisted there. Protect them carefully. With no ROOM_STATE_FILE the original temporary-memory behavior remains.

Test playback and peer calls on multiple devices before deployment.

### TURN credential security
The `/rtc-config` route requires membership in an active room and uses `TURN_SECRET` to generate coturn-compatible, time-limited HMAC-SHA1 REST credentials (username expires in 30 minutes). Configure coturn with `use-auth-secret` and `static-auth-secret` matching `TURN_SECRET`, and provide `TURN_URL`. A relay connection may need refreshing for calls lasting beyond credential expiry. This feature does not guarantee continuous multi-hour relay connections.

</details>

---

<p align="center">
  <img src="docs/readme/friends.png" width="340" alt="Watchify friends"><br>
  Made by <a href="https://portfolio.mixify.co.in/"><strong>Priyanshu Sharma</strong></a><br>
  <a href="https://watchify.mixify.co.in/">Watchify</a> · <a href="https://mixify.co.in/">Mixify</a> · <a href="https://portfolio.mixify.co.in/">Portfolio</a>
</p>
