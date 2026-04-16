import { cloudLoad, cloudSave, cacheData, getCachedData, storeCreds, getStoredCreds, getPin } from './storage.js';
import { startTimer, pauseTimer, resetTimer, resumeTimer } from './timer.js';
import {
  isSkippable,
  currentSectionStart,
  prevSectionStart,
  nextSectionStart,
  nextContentIdx,
  prevContentIdx,
  getActiveSection,
} from './speech.js';

// ── Constants ──────────────────────────────────────────────────────────────

const UNLOCKED_KEY = 'tp_unlocked';

// ── State ──────────────────────────────────────────────────────────────────

let creds            = null;  // { binId, apiKey }
let data             = null;  // { speeches: [...] }
let currentSpeechIdx = -1;
let currentLineIdx   = 0;
let currentView      = 'password';

// ── UI helpers ─────────────────────────────────────────────────────────────

function showLoading(msg) {
  document.getElementById('loading-msg').textContent = msg || 'Loading...';
  document.getElementById('loading').classList.remove('hidden');
}

function hideLoading() {
  document.getElementById('loading').classList.add('hidden');
}

let toastTimer;
function showToast(msg, isError = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.borderColor = isError ? 'var(--danger)' : 'var(--border)';
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function escHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function speechPreview(speech) {
  const first = speech.content.split('\n').find(l => l.trim() && !l.startsWith('# '));
  return first ? first.trim() : 'Empty speech';
}

function speechLineCount(speech) {
  return speech.content.split('\n').filter(l => !isSkippable(l)).length;
}

// ── View switching ─────────────────────────────────────────────────────────

function switchView(name) {
  currentView = name;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + name).classList.add('active');
  renderTopBar();
}

// ── Top bar ────────────────────────────────────────────────────────────────

function renderTopBar() {
  const backBtn    = document.getElementById('btn-back');
  const newBtn     = document.getElementById('btn-new-speech');
  const editBtn    = document.getElementById('btn-edit-speech');
  const titleEl    = document.getElementById('topbar-title');
  const progressEl = document.getElementById('progress-label');

  backBtn.classList.add('hidden');
  newBtn.classList.add('hidden');
  editBtn.classList.add('hidden');
  progressEl.textContent = '';

  if (currentView === 'password' || currentView === 'setup') {
    titleEl.textContent = 'Teleprompter';
  } else if (currentView === 'home') {
    titleEl.textContent = 'My Speeches';
    newBtn.classList.remove('hidden');
  } else if (currentView === 'prompter') {
    const speech = data && data.speeches[currentSpeechIdx];
    backBtn.classList.remove('hidden');
    titleEl.textContent = speech ? speech.name : '';
    editBtn.classList.remove('hidden');
    if (speech) {
      const allLines     = speech.content.split('\n');
      const contentLines = allLines.filter(l => !isSkippable(l));
      const passedCount  = allLines.slice(0, currentLineIdx + 1).filter(l => !isSkippable(l)).length;
      progressEl.textContent = `${passedCount} / ${contentLines.length}`;
    }
  } else if (currentView === 'edit') {
    backBtn.classList.remove('hidden');
    titleEl.textContent = 'Edit Speech';
  }
}

// ── PIN ────────────────────────────────────────────────────────────────────

function checkPin() {
  const val = document.getElementById('pin-input').value;
  if (val === getPin()) {
    sessionStorage.setItem(UNLOCKED_KEY, '1');
    init();
  } else {
    document.getElementById('pin-error').textContent = 'Incorrect PIN';
    document.getElementById('pin-input').value = '';
  }
}

document.getElementById('btn-pin').addEventListener('click', checkPin);
document.getElementById('pin-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') checkPin();
});

// ── Setup ──────────────────────────────────────────────────────────────────

document.getElementById('btn-connect').addEventListener('click', async () => {
  const binId  = document.getElementById('input-bin-id').value.trim();
  const apiKey = document.getElementById('input-api-key').value.trim();
  if (!binId || !apiKey) { showToast('Please fill in both fields', true); return; }

  showLoading('Connecting...');
  try {
    creds = { binId, apiKey };
    data  = await cloudLoad(creds);
    storeCreds(creds);
    cacheData(data);
    hideLoading();
    switchView('home');
    renderHome();
  } catch {
    hideLoading();
    creds = null;
    showToast('Connection failed — check your Bin ID and Master Key', true);
  }
});

// ── Home view ──────────────────────────────────────────────────────────────

function renderHome() {
  const list = document.getElementById('speeches-list');
  list.innerHTML = '';

  if (!data || !data.speeches.length) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🎙</div>
        <p>No speeches yet.<br>Tap + to add your first one.</p>
      </div>`;
    return;
  }

  data.speeches.forEach((speech, i) => {
    const card = document.createElement('div');
    card.className = 'speech-card';

    const del = document.createElement('button');
    del.className = 'speech-delete-btn';
    del.textContent = '✕';
    del.addEventListener('click', e => { e.stopPropagation(); confirmDelete(i); });

    const body = document.createElement('div');
    body.className = 'speech-card-body';
    body.innerHTML = `
      <div class="speech-card-name">${escHtml(speech.name || 'Untitled')}</div>
      <div class="speech-card-preview">${escHtml(speechPreview(speech))} · ${speechLineCount(speech)} lines</div>`;
    body.addEventListener('click', () => openSpeech(i));

    const arrow = document.createElement('span');
    arrow.className = 'speech-card-arrow';
    arrow.textContent = '›';
    arrow.addEventListener('click', () => openSpeech(i));

    card.appendChild(del);
    card.appendChild(body);
    card.appendChild(arrow);
    list.appendChild(card);
  });
}

function confirmDelete(idx) {
  const name = (data.speeches[idx] && data.speeches[idx].name) || 'Untitled';
  if (!confirm(`Delete "${name}"?\n\nThis cannot be undone.`)) return;
  deleteSpeech(idx);
}

async function deleteSpeech(idx) {
  data.speeches.splice(idx, 1);
  showLoading('Deleting...');
  try {
    await cloudSave(creds, data);
    cacheData(data);
  } catch {
    showToast('Delete failed — check your connection', true);
  }
  hideLoading();
  renderHome();
}

document.getElementById('btn-new-speech').addEventListener('click', () => {
  currentSpeechIdx = -1;
  currentLineIdx   = 0;
  document.getElementById('speech-name-input').value = '';
  document.getElementById('speech-editor').value     = '';
  switchView('edit');
});

// ── Open / exit speech ─────────────────────────────────────────────────────

function openSpeech(idx) {
  currentSpeechIdx = idx;
  currentLineIdx   = 0;
  resetTimer();
  const lines = data.speeches[idx].content.split('\n');
  while (currentLineIdx < lines.length - 1 && isSkippable(lines[currentLineIdx])) {
    currentLineIdx++;
  }
  switchView('prompter');
  renderPrompter();
  requestAnimationFrame(buildScrubberMarkers);
}

function exitSpeech() {
  currentSpeechIdx = -1;
  currentLineIdx   = 0;
  resetTimer();
  switchView('home');
  renderHome();
}

document.getElementById('btn-back').addEventListener('click', () => {
  if (currentView === 'prompter') {
    exitSpeech();
  } else if (currentView === 'edit') {
    resumeTimer();
    switchView('prompter');
    renderPrompter();
  }
});

document.getElementById('btn-edit-speech').addEventListener('click', () => {
  pauseTimer();
  openEdit();
  switchView('edit');
});

// ── Prompter ───────────────────────────────────────────────────────────────

function moveToIdx(idx) {
  currentLineIdx = idx;
  renderPrompter();
}

function renderPrompter() {
  if (currentSpeechIdx < 0 || !data) return;
  const lines = data.speeches[currentSpeechIdx].content.split('\n');

  document.getElementById('current-line').textContent = lines[currentLineIdx] || '';
  document.getElementById('section-name').textContent = getActiveSection(lines, currentLineIdx);

  // Section arrows
  const secStart    = currentSectionStart(lines, currentLineIdx);
  const midSection  = secStart >= 0 && currentLineIdx !== secStart;
  let   hasPrevSec  = midSection;
  if (!hasPrevSec) {
    const prev = prevSectionStart(lines, currentLineIdx);
    hasPrevSec = prev >= 0 && prev !== currentLineIdx;
  }
  const hasNextSec = nextSectionStart(lines, currentLineIdx) >= 0;
  document.getElementById('btn-sec-prev').disabled = !hasPrevSec;
  document.getElementById('btn-sec-next').disabled = !hasNextSec;

  // Prev / Next line buttons
  const firstContent = lines.findIndex(l => !isSkippable(l));
  const lastContent  = lines.length - 1 - [...lines].reverse().findIndex(l => !isSkippable(l));
  document.getElementById('btn-prev').disabled = currentLineIdx <= firstContent;
  document.getElementById('btn-next').disabled = currentLineIdx >= lastContent;

  renderTopBar();
  updateScrubberThumb();
}

function stepForward() {
  if (!data || currentSpeechIdx < 0) return;
  const lines = data.speeches[currentSpeechIdx].content.split('\n');
  const next  = nextContentIdx(lines, currentLineIdx);
  if (next >= 0) { startTimer(); moveToIdx(next); }
}

function stepBack() {
  if (!data || currentSpeechIdx < 0) return;
  const lines = data.speeches[currentSpeechIdx].content.split('\n');
  const prev  = prevContentIdx(lines, currentLineIdx);
  if (prev >= 0) moveToIdx(prev);
}

document.getElementById('btn-prev').addEventListener('click', stepBack);
document.getElementById('btn-next').addEventListener('click', stepForward);

document.getElementById('btn-sec-prev').addEventListener('click', () => {
  if (!data || currentSpeechIdx < 0) return;
  const lines    = data.speeches[currentSpeechIdx].content.split('\n');
  const secStart = currentSectionStart(lines, currentLineIdx);
  if (secStart < 0 || currentLineIdx === secStart) {
    const prev = prevSectionStart(lines, currentLineIdx);
    if (prev >= 0 && prev !== currentLineIdx) moveToIdx(prev);
  } else {
    moveToIdx(secStart);
  }
});

document.getElementById('btn-sec-next').addEventListener('click', () => {
  if (!data || currentSpeechIdx < 0) return;
  const lines = data.speeches[currentSpeechIdx].content.split('\n');
  const next  = nextSectionStart(lines, currentLineIdx);
  if (next >= 0) moveToIdx(next);
});

// Swipe left/right and up/down
let touchStartX = 0, touchStartY = 0;
document.getElementById('view-prompter').addEventListener('touchstart', e => {
  if (e.target.closest('#scrubber')) return;
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: true });
document.getElementById('view-prompter').addEventListener('touchend', e => {
  if (e.target.closest('#scrubber')) return;
  if (!data || currentSpeechIdx < 0) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) >= 40) {
    // Vertical swipe → prev/next + show scrubber
    if (dy < 0) stepForward();
    else         stepBack();
    updateScrubberThumb();
    showScrubber();
  } else if (Math.abs(dx) >= 60) {
    // Horizontal swipe → prev/next (no scrubber)
    if (dx < 0) stepForward();
    else         stepBack();
  }
}, { passive: true });

// Scroll wheel → prev/next + show scrubber
document.getElementById('view-prompter').addEventListener('wheel', e => {
  e.preventDefault();
  if (!data || currentSpeechIdx < 0) return;
  if (e.deltaY > 0) stepForward();
  else               stepBack();
  updateScrubberThumb();
  showScrubber();
}, { passive: false });

// ── Scrubber ──────────────────────────────────────────────────────────────

let scrubberHideTimer;
let scrubberDragging = false;

function showScrubber() {
  document.getElementById('scrubber').classList.add('visible');
  clearTimeout(scrubberHideTimer);
  scrubberHideTimer = setTimeout(() => {
    document.getElementById('scrubber').classList.remove('visible');
  }, 2500);
}

function updateScrubberThumb() {
  if (!data || currentSpeechIdx < 0) return;
  const lines        = data.speeches[currentSpeechIdx].content.split('\n');
  const contentLines = lines.map((text, idx) => ({ idx, text })).filter(l => !isSkippable(l.text));
  if (!contentLines.length) return;

  const pos   = contentLines.findIndex(l => l.idx === currentLineIdx);
  if (pos < 0) return;
  const ratio  = contentLines.length > 1 ? pos / (contentLines.length - 1) : 0;
  const track  = document.getElementById('scrubber-track');
  document.getElementById('scrubber-thumb').style.top = (ratio * track.offsetHeight) + 'px';
}

function buildScrubberMarkers() {
  if (!data || currentSpeechIdx < 0) return;
  const lines        = data.speeches[currentSpeechIdx].content.split('\n');
  const contentLines = lines.map((text, idx) => ({ idx, text })).filter(l => !isSkippable(l.text));
  const track        = document.getElementById('scrubber-track');

  track.querySelectorAll('.scrubber-mark, .scrubber-label').forEach(el => el.remove());

  const trackH = track.offsetHeight;
  lines.forEach((line, lineIdx) => {
    if (!line.startsWith('# ')) return;
    let firstContent = lineIdx + 1;
    while (firstContent < lines.length && isSkippable(lines[firstContent])) firstContent++;
    if (firstContent >= lines.length || isSkippable(lines[firstContent])) return;

    const posInContent = contentLines.findIndex(l => l.idx === firstContent);
    if (posInContent < 0) return;
    const ratio = contentLines.length > 1 ? posInContent / (contentLines.length - 1) : 0;
    const y     = ratio * trackH;

    const mark = document.createElement('div');
    mark.className    = 'scrubber-mark';
    mark.style.top    = y + 'px';
    track.appendChild(mark);

    const label = document.createElement('div');
    label.className   = 'scrubber-label';
    label.style.top   = y + 'px';
    label.textContent = line.slice(2).trim();
    track.appendChild(label);
  });

  updateScrubberThumb();
}

function scrubberSeekToRatio(ratio) {
  if (!data || currentSpeechIdx < 0) return;
  const lines        = data.speeches[currentSpeechIdx].content.split('\n');
  const contentLines = lines.map((text, idx) => ({ idx, text })).filter(l => !isSkippable(l.text));
  if (!contentLines.length) return;
  const clampedPos = Math.max(0, Math.min(contentLines.length - 1, Math.round(ratio * (contentLines.length - 1))));
  startTimer();
  moveToIdx(contentLines[clampedPos].idx);
}

// Scrubber track: click to seek
document.getElementById('scrubber-track').addEventListener('click', e => {
  const track = e.currentTarget;
  const rect  = track.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  scrubberSeekToRatio(ratio);
  showScrubber();
});

// Scrubber thumb: drag to seek
const scrubberThumb = document.getElementById('scrubber-thumb');
scrubberThumb.addEventListener('pointerdown', e => {
  scrubberDragging = true;
  scrubberThumb.setPointerCapture(e.pointerId);
  e.stopPropagation();
});
scrubberThumb.addEventListener('pointermove', e => {
  if (!scrubberDragging) return;
  const track = document.getElementById('scrubber-track');
  const rect  = track.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  scrubberSeekToRatio(ratio);
  showScrubber();
});
scrubberThumb.addEventListener('pointerup',     () => { scrubberDragging = false; });
scrubberThumb.addEventListener('pointercancel', () => { scrubberDragging = false; });

// ── Edit ───────────────────────────────────────────────────────────────────

function openEdit() {
  if (currentSpeechIdx >= 0 && data) {
    const s = data.speeches[currentSpeechIdx];
    document.getElementById('speech-name-input').value = s.name    || '';
    document.getElementById('speech-editor').value     = s.content || '';
  }
}

document.getElementById('btn-save').addEventListener('click', async () => {
  const name    = document.getElementById('speech-name-input').value.trim() || 'Untitled';
  const content = document.getElementById('speech-editor').value;
  const isNew   = currentSpeechIdx === -1;

  if (isNew) {
    data.speeches.push({ id: uid(), name, content });
    currentSpeechIdx = data.speeches.length - 1;
  } else {
    data.speeches[currentSpeechIdx].name    = name;
    data.speeches[currentSpeechIdx].content = content;
  }

  const lines = content.split('\n');
  if (currentLineIdx >= lines.length) currentLineIdx = lines.length - 1;

  showLoading('Saving...');
  try {
    await cloudSave(creds, data);
    cacheData(data);
    hideLoading();
    showToast('Saved');
  } catch {
    hideLoading();
    cacheData(data);
    showToast('Could not reach cloud — saved locally', true);
  }

  if (isNew) {
    openSpeech(currentSpeechIdx);
  } else {
    resumeTimer();
    switchView('prompter');
    renderPrompter();
    requestAnimationFrame(buildScrubberMarkers);
  }
});

document.getElementById('btn-cancel').addEventListener('click', () => {
  if (currentSpeechIdx === -1) {
    exitSpeech();
  } else {
    resumeTimer();
    switchView('prompter');
    renderPrompter();
  }
});

// ── Init ───────────────────────────────────────────────────────────────────

async function init() {
  creds = getStoredCreds();
  if (!creds) {
    switchView('setup');
    return;
  }

  const cached = getCachedData();
  if (cached) {
    data = cached;
    switchView('home');
    renderHome();
  } else {
    showLoading('Loading speeches...');
  }

  try {
    data = await cloudLoad(creds);
    cacheData(data);
    hideLoading();
    if (!cached) switchView('home');
    renderHome();
  } catch {
    hideLoading();
    if (cached) {
      showToast('Offline — showing cached speeches');
    } else {
      showToast('Could not connect — check credentials', true);
      switchView('setup');
    }
  }
}

// Auto-unlock if already authenticated this session, otherwise show PIN screen
if (sessionStorage.getItem(UNLOCKED_KEY)) {
  init();
} else {
  switchView('password');
}
