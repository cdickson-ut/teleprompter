const CACHE_KEY    = 'tp_cache';
const CREDS_KEY    = 'tp_creds';
const PIN_KEY      = 'tp_pin';
const JSONBIN_BASE = 'https://api.jsonbin.io/v3/b';

export async function cloudLoad(creds) {
  const res = await fetch(`${JSONBIN_BASE}/${creds.binId}/latest`, {
    headers: { 'X-Master-Key': creds.apiKey },
  });
  if (!res.ok) throw new Error(res.status);
  const json = await res.json();
  return json.record;
}

export async function cloudSave(creds, payload) {
  const res = await fetch(`${JSONBIN_BASE}/${creds.binId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Master-Key': creds.apiKey,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(res.status);
}

export function cacheData(d) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(d)); } catch {}
}

export function getCachedData() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { return null; }
}

export function storeCreds(creds) {
  try { localStorage.setItem(CREDS_KEY, JSON.stringify(creds)); } catch {}
}

export function getStoredCreds() {
  try { return JSON.parse(localStorage.getItem(CREDS_KEY)); } catch { return null; }
}

// PIN defaults to '0000' on first use. Change it via localStorage key 'tp_pin'.
export function getPin() {
  return localStorage.getItem(PIN_KEY) || '0000';
}
