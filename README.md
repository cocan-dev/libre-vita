# LibreVita

A private gym, cardio and body log. Open source. Version 0.1.

- **Your data stays on your phone.** No account, no server, no tracking, no outside requests.
- Works offline once opened. Install steps for Android and iPhone are below.
- Optional passphrase encryption. If you forget the passphrase, nobody can open the data.
- Updates wait until you tap **Update** (Settings → Updates).
- Backup: Settings → Backup → Export / Import. The file is a plain `.json` (encrypted if you turned encryption on).

## What is in 0.1

Workouts (your own sessions, several per day, start time per day), daily bike minutes, body log
(weight, waist, neck, hips, chest, arm, thigh, resting heart rate), exercise library, suggestions after each workout,
metric / imperial, dark / light / auto, accent colors, Christmas and New Year's Eve themes.
Food comes later.

## Install on your phone

Open the app link (below) in your phone's browser, then add it to the home screen. After that it opens like a normal app and works with no internet.

App link: **https://cocan-dev.github.io/libre-vita/**

### Android (including GrapheneOS)

Best browsers: **Vanadium** (GrapheneOS), **Chrome**, **Brave**, **Edge**, **Vivaldi**.

1. Open the app link.
2. Menu (three dots) → **Install app** or **Add to Home screen** → **Install**.
3. If no icon appears on GrapheneOS, press and hold the install notice or icon and drag it onto the home screen.

Firefox may only make a plain shortcut instead of a real install. It works, but opens with the browser around it.

### iPhone and iPad

Use **Safari** (iOS 16.4 or newer also lets Chrome, Edge and others do it).

1. Open the app link.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open it from the new icon, not from Safari.

Apple can clear a website's saved data when it is not used for a long time. Export a backup now and then (Settings → Backup).

### Good to know

- Open it from the home screen icon. Do not use a private or incognito tab: nothing is saved there.
- Turn on **Remind me to back up** (Settings). Clearing the browser's site data or uninstalling the app erases your data, unless you exported a backup.
- Data lives per browser. If you install it again in another browser, it starts empty. Use Export, then Import.

## Put it online (GitHub Pages)

1. Create a public repository named `libre-vita` in the `cocan-dev` organization.
2. Upload everything in this folder to it (keep the folders).
3. Repository → Settings → Pages → Source: **Deploy from a branch** → Branch: `main`, folder `/ (root)` → Save.
4. After a minute the app is at `https://cocan-dev.github.io/libre-vita/`.

## Release a new version

1. Change the number in `version.js` (for example `0.1.1`). This is the only thing that tells phones "there is something new".
2. If you add or rename a file under `js/`, `css/` or `icons/`, add it to the `FILES` list in `sw.js`.
3. Commit and push. Phones see it, and wait for the person to tap **Update**.

To undo a bad release, publish the old code again with a higher version number.

## Run it on your computer

```
python3 -m http.server 8000
```
Open `http://localhost:8000`. (It must be served, not opened as a file.)

## Tests

```
node tests/engine.test.mjs          # training rules
```
Browser tests (`tests/*.py`) use Playwright and Chrome.

## Safety rules the app follows

- A strict Content Security Policy in `index.html`: only its own files, no inline scripts, no outside connections.
- No libraries, no fonts, no analytics. Plain HTML, CSS and JavaScript.
- Encryption: AES-256-GCM, key from your passphrase with PBKDF2-SHA256 (600,000 rounds), done by the browser's own crypto.

How the suggestions work, and where each rule comes from: [docs/science.md](docs/science.md).

LibreVita gives training ideas, not medical advice. If something hurts, stop and ask a doctor.
