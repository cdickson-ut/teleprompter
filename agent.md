# Teleprompter — AI Agent Context

Paste this file into Claude (or any AI assistant) to give it full context about this project before asking questions or requesting changes.

---

## What this project is

A minimal, mobile-first browser teleprompter. No framework, no build step, no backend. Plain HTML + CSS + vanilla JS (ES modules). Speeches are stored in [JSONBin](https://jsonbin.io) (a free cloud JSON API), with localStorage used for offline caching and credential storage.

## File map

| File | Purpose |
|------|---------|
| `index.html` | App shell. All views (`view-password`, `view-setup`, `view-home`, `view-prompter`, `view-edit`) are defined here as hidden `<div class="view">` blocks. |
| `css/styles.css` | All styles. Mobile-first, dark theme, no external dependencies. |
| `js/app.js` | Main controller. Owns all state (`creds`, `data`, `currentSpeechIdx`, `currentLineIdx`). Handles view switching, event listeners, PIN auth, prompter rendering, scrubber logic, edit/save flow. |
| `js/speech.js` | Pure functions only — no DOM. Handles line/section traversal: `nextContentIdx`, `prevContentIdx`, `nextSectionStart`, `prevSectionStart`, `currentSectionStart`, `getActiveSection`, `isSkippable`. |
| `js/storage.js` | JSONBin API calls (`cloudLoad`, `cloudSave`) and localStorage helpers (`cacheData`, `getCachedData`, `storeCreds`, `getStoredCreds`, `getPin`). |
| `js/timer.js` | Session timer. Exports `startTimer`, `pauseTimer`, `resetTimer`, `resumeTimer`. Tracks elapsed seconds; max 1 hour. |

## State model

All mutable state lives in `app.js`:
- `creds` — `{ binId, apiKey }` — loaded from localStorage on init
- `data` — `{ speeches: [{ id, name, content }] }` — the full dataset, synced to JSONBin
- `currentSpeechIdx` — index into `data.speeches`, or `-1` when no speech is open
- `currentLineIdx` — index into the active speech's `content.split('\n')` array

## Views and flow

```
[password] → (correct PIN) → init()
                                ↓
                    getStoredCreds() in localStorage?
                       ↙ yes              ↘ no
               [home]                  [setup]
                 ↓                        ↓
              open speech            enter Bin ID + Master Key
                 ↓                        ↓
             [prompter] ←→ [edit]     storeCreds() → [home]
```

## Speech format

Content is a plain string stored in `speech.content`. Rules:
- Lines starting with `# ` are **section headers** (skipped in display, used for navigation)
- Blank lines are **skipped** (act as pauses between content lines)
- All other lines are **content lines** — shown one at a time in the prompter

`isSkippable(line)` returns `true` for blank lines and section headers.

## Storage layer

JSONBin API:
- Load: `GET https://api.jsonbin.io/v3/b/:binId/latest` with `X-Master-Key` header
- Save: `PUT https://api.jsonbin.io/v3/b/:binId` with `X-Master-Key` + JSON body

LocalStorage keys:
- `tp_cache` — last successful JSON payload (for offline fallback)
- `tp_creds` — `{ binId, apiKey }` (set after first successful connect)
- `tp_pin` — numeric PIN string (defaults to `'0000'` if not set)

## Common tasks

**Add a new view:**
1. Add a `<div class="view" id="view-myview">` block in `index.html`
2. Call `switchView('myview')` from `app.js` to show it
3. Update `renderTopBar()` in `app.js` to handle the new view name

**Add a new speech field:**
1. Add the field to the speech object when created in `btn-save` handler (`app.js`)
2. Render it in `renderHome()` (speech card) and/or `renderPrompter()`
3. The full data object is synced to JSONBin on every save — no schema migration needed

**Change navigation behaviour:**
- All navigation logic is in `js/speech.js` — pure functions, easy to unit test
- `app.js` calls these functions and passes `data.speeches[currentSpeechIdx].content.split('\n')` as `lines`

**Offline support:**
- `cacheData(data)` is called after every successful cloud operation
- `getCachedData()` is checked at startup; if present, the home view shows immediately while the fresh fetch runs in the background

## Known constraints

- JSONBin free tier has rate limits — not designed for high-frequency saves
- No conflict resolution — last write wins if the same bin is open on two devices simultaneously
- PIN is stored in localStorage in plaintext — it's a convenience lock, not real security
- Timer caps at 1 hour (`timerSeconds < 3600` check in `timer.js`)
