// Small chart helpers for The Kitchen Table Ledger. Bars are plain HTML
// and CSS, so they print, scale and stay readable at any size, and a
// screen reader still gets the numbers as text.

'use strict';

// Escape text that goes into HTML.
function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// One horizontal bar row: a label, a bar filled to `pct` of the track,
// and a value shown at the right. `tone` picks the fill colour.
function barRow(label, pct, valueText, tone) {
  const clamped = Math.max(0, Math.min(100, pct));
  const toneClass = tone ? ' bar--' + tone : '';
  return '<div class="bar-row"><span class="bar-label">' + esc(label) +
    '</span><span class="bar-track"><span class="bar-fill' + toneClass +
    '" style="width:' + clamped.toFixed(1) + '%"></span></span>' +
    '<span class="bar-value">' + esc(valueText) + '</span></div>';
}

// A labelled group of bars with a heading and an optional note.
function barGroup(heading, rows, note) {
  let html = '<section class="bars" aria-label="' + esc(heading) + '"><h3>' +
    esc(heading) + '</h3>';
  for (const row of rows) {
    html += barRow(row.label, row.pct, row.value, row.tone);
  }
  if (note) html += '<p class="bars-note">' + esc(note) + '</p>';
  return html + '</section>';
}

// Format a dollar amount with no cents: 6545 -> "$6,545".
function money(amount) {
  const n = Math.round(amount);
  return '$' + Math.abs(n).toLocaleString('en-US');
}

// Format a dollar amount keeping its sign: -255 -> "−$255".
function moneySigned(amount) {
  const n = Math.round(amount);
  if (n < 0) return '−$' + Math.abs(n).toLocaleString('en-US');
  return '$' + n.toLocaleString('en-US');
}

// Format a share of a whole as a percentage with one decimal.
function pctOf(part, whole) {
  if (!whole) return '0.0%';
  return (100 * part / whole).toFixed(1) + '%';
}
