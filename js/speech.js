// Pure navigation helpers — no DOM access, no side effects.

export function isSkippable(line) {
  return line.trim() === '' || line.startsWith('# ');
}

// Returns the index of the first content line in the section containing lineIdx.
// If no section header exists above, returns the first content line of the speech.
// Returns -1 if no content line can be found.
export function currentSectionStart(lines, lineIdx) {
  for (let i = lineIdx; i >= 0; i--) {
    if (lines[i].startsWith('# ')) {
      let target = i + 1;
      while (target < lines.length - 1 && isSkippable(lines[target])) target++;
      return isSkippable(lines[target]) ? -1 : target;
    }
  }
  return lines.findIndex(l => !isSkippable(l));
}

// Returns the first content line of the section before the one containing lineIdx.
// Searches backward from before the current section's own header so it never
// resolves to the current section. Returns the first content line of the speech
// if there is no previous section.
export function prevSectionStart(lines, lineIdx) {
  let headerIdx = -1;
  for (let i = lineIdx; i >= 0; i--) {
    if (lines[i].startsWith('# ')) { headerIdx = i; break; }
  }
  const searchFrom = headerIdx >= 0 ? headerIdx - 1 : lineIdx - 1;
  for (let i = searchFrom; i >= 0; i--) {
    if (lines[i].startsWith('# ')) {
      let target = i + 1;
      while (target < lines.length - 1 && isSkippable(lines[target])) target++;
      return isSkippable(lines[target]) ? i : target;
    }
  }
  return lines.findIndex(l => !isSkippable(l));
}

// Returns the first content line of the next section after lineIdx, or -1 if none.
export function nextSectionStart(lines, lineIdx) {
  for (let i = lineIdx + 1; i < lines.length; i++) {
    if (lines[i].startsWith('# ')) {
      let target = i + 1;
      while (target < lines.length - 1 && isSkippable(lines[target])) target++;
      return isSkippable(lines[target]) ? i : target;
    }
  }
  return -1;
}

// Returns the next non-skippable line index after fromIdx, or -1 if none.
export function nextContentIdx(lines, fromIdx) {
  let idx = fromIdx;
  do { idx++; } while (idx < lines.length - 1 && isSkippable(lines[idx]));
  return isSkippable(lines[idx]) ? -1 : idx;
}

// Returns the previous non-skippable line index before fromIdx, or -1 if none.
export function prevContentIdx(lines, fromIdx) {
  let idx = fromIdx;
  do { idx--; } while (idx > 0 && isSkippable(lines[idx]));
  return isSkippable(lines[idx]) ? -1 : idx;
}

// Returns the active section title for the given line, or '' if unsectioned.
export function getActiveSection(lines, lineIdx) {
  for (let i = lineIdx; i >= 0; i--) {
    if (lines[i].startsWith('# ')) return lines[i].slice(2).trim();
  }
  return '';
}
