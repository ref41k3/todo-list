"use strict";

const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  today: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 3.5v5m8-5v5M4 10.5h16"/><circle cx="12" cy="15" r="1"/>',
  list: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8m-8 6h8"/>',
  calendar: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 3.5v5m8-5v5M4 10.5h16m4 0M8 15h2m4 0h2"/>',
  matrix: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 4v16M4 12h16"/>',
  folder: '<path d="M4 19V6a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1v11z"/>',
  left: '<path d="m14 7-5 5 5 5"/>',
  right: '<path d="m10 7 5 5-5 5"/>',
  down: '<path d="m7 10 5 5 5-5"/>',
  flag: '<path d="M6 20V4m0 1c5-4 8 4 13 0v9c-5 4-8-4-13 0"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5v5l3 2"/>',
  edit: '<path d="m14 6 4 4M5 19l4.8-.9L19 9a2 2 0 0 0-3-3L6 15z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  bolt: '<path d="m13 3-8 11h6l-1 7 9-11h-7z"/>',
  "arrow-up": '<path d="M6 18 18 6M8 6h10v10"/>',
  minus: '<path d="M6 12h12"/>',
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
};

function icon(name, css = "") {
  return `<svg class="icon ${css}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ""}</svg>`;
}
