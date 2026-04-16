let timerSeconds    = 0;
let timerInterval   = null;
let timerHasStarted = false;

function formatTime(s) {
  const m   = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

function updateDisplay() {
  document.getElementById('timer-display').textContent = formatTime(timerSeconds);
}

export function startTimer() {
  if (timerInterval) return;
  timerHasStarted = true;
  timerInterval = setInterval(() => {
    if (timerSeconds < 3600) {
      timerSeconds++;
      updateDisplay();
    } else {
      pauseTimer();
    }
  }, 1000);
}

export function pauseTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
}

export function resetTimer() {
  pauseTimer();
  timerSeconds    = 0;
  timerHasStarted = false;
  updateDisplay();
}

export function resumeTimer() {
  if (timerHasStarted) startTimer();
}
