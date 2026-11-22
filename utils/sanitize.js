// utils/sanitize.js - small text cleaners used by the validators.

// Remove HTML tags and control characters, and squash extra spaces.
// This stops people storing <script> tags in names, comments and addresses.
function cleanText(value) {
  return String(value)
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

// Escape characters that have a special meaning inside a regular expression
// (used when the search text goes into a database regex).
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { cleanText, escapeRegex };
