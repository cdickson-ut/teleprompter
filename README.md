# Teleprompter

A minimal, mobile-first teleprompter app that runs entirely in the browser — no server, no account, no install required. Speeches are stored in [JSONBin](https://jsonbin.io), a free cloud JSON storage service, so they sync across any device you connect.

Built as a personal tool and shared as an example of what you can build quickly with plain HTML, CSS, and vanilla JS.

---

## What it does

- **Store and manage speeches** — create, edit, and delete named speeches from a clean list view
- **Prompter view** — displays one line at a time in large, readable text
- **Section navigation** — mark sections with `# Section Name` to jump between them using arrows
- **Scrubber** — drag or click a vertical track to jump anywhere in the speech
- **Timer** — starts automatically when you advance past the first line
- **Sync across devices** — all data lives in your personal JSONBin, so any device with your credentials sees the same speeches
- **Offline fallback** — the last successful load is cached in localStorage so the app still works without a connection
- **PIN lock** — a simple numeric PIN prevents casual access if you leave the app open (default: `0000`)

### Controls

| Action | How |
|--------|-----|
| Next line | Tap **Next →**, swipe up, or scroll down |
| Previous line | Tap **← Prev**, swipe down, or scroll up |
| Jump to section | Tap the `‹` `›` arrows in the section indicator |
| Seek anywhere | Drag or tap the scrubber (right edge of prompter) |
| Edit speech | Tap the pencil icon (top right) |

### Speech format

One line per entry. Rules:
- **Blank lines** are skipped (pauses in the flow)
- Lines starting with `# ` mark a new section — e.g. `# Introduction`
- Everything else is displayed as a line to read

---

## Getting started

The app needs two things: a **JSONBin Bin ID** and a **Master Key**. This is all free and takes about 2 minutes.

### 1. Create a JSONBin account

Go to [jsonbin.io](https://jsonbin.io) and sign up for a free account.

### 2. Create a Bin

1. In the left sidebar, click **+ New Bin**
2. Paste this as the initial content:
   ```json
   {"speeches":[]}
   ```
3. Give it a name (e.g. `Teleprompter`) and click **Create**
4. The URL will change to something like `/b/abc123...` — copy the ID after `/b/`. That's your **Bin ID**.

### 3. Get your Master Key

1. Click your profile icon (top right) → **API Keys**
2. Under *Master Key*, click **Show Key** and copy it — it starts with `$2a$10$...`

### 4. Connect the app

1. Open the app in your browser (see [Running locally](#running-locally) below)
2. Enter your PIN (default: `0000`)
3. On the Setup screen, paste in your **Bin ID** and **Master Key** and tap **Connect**

Your credentials are saved to your browser's localStorage — you only need to do this once per device. To use the same speeches on another device, just enter the same Bin ID and Master Key on that device too.

---

## Running locally

The app is plain static files — no build step, no dependencies.

The only requirement is serving it over HTTP (not opening `index.html` directly as a file), because ES modules require a server.

**Quickest way with Python:**
```bash
cd teleprompter
python3 -m http.server 8080
```
Then open [http://localhost:8080](http://localhost:8080).

**Or with Node:**
```bash
npx serve .
```

**Or deploy to any static host** — GitHub Pages, Netlify, Vercel, Cloudflare Pages — just point it at the repo root.

---

## Changing your PIN

The PIN defaults to `0000`. To change it, open your browser's DevTools console and run:

```javascript
localStorage.setItem('tp_pin', 'YOUR_NEW_PIN');
```

Then reload the page. The new PIN will be required on your next visit.

---

## Project structure

```
teleprompter/
├── index.html          # Single-page app shell, all views defined here
├── css/
│   └── styles.css      # All styles
└── js/
    ├── app.js          # Main controller — state, views, event handlers
    ├── speech.js       # Pure navigation helpers (no DOM) — line/section traversal
    ├── storage.js      # JSONBin API calls + localStorage helpers
    └── timer.js        # Session timer module
```

### Architecture

- **No framework, no bundler** — ES modules loaded directly by the browser
- **Single HTML file** — all views are `<div class="view">` blocks; only one is `.active` at a time
- **Cloud storage via JSONBin** — all writes go to `PUT /v3/b/:binId`, reads from `GET /v3/b/:binId/latest`
- **LocalStorage** — used for offline cache (`tp_cache`), credentials (`tp_creds`), and PIN (`tp_pin`)

---

## Deploying to GitHub Pages

1. Fork or clone this repo
2. Go to **Settings → Pages**
3. Set source to **Deploy from a branch**, select `main`, folder `/` (root)
4. Your app will be live at `https://<your-username>.github.io/<repo-name>/`

---

## Questions or ideas?

This is a personal tool, but if you have questions or want to extend it, the [agent.md](agent.md) file contains a prompt you can paste into Claude (or any AI assistant) to get context-aware help with the codebase.
