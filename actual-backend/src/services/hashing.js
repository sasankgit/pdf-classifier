const crypto = require('crypto');

function hashBuffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

// Fallback logical key used when a PDF has no extractable DOI: normalized
// title + first author surname + year. Catches the same paper re-uploaded
// as a different file (re-scanned/re-exported) even though its byte hash differs.
function buildFallbackKey({ title, authors, publishedDate }) {
  const norm = (s) => (s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const t = norm(title).slice(0, 80);
  const firstAuthor = norm((authors || '').split(/,| and /i)[0]);
  const year = (publishedDate || '').match(/\d{4}/)?.[0] || '';

  if (!t) return null;
  return `${t}|${firstAuthor}|${year}`;
}

module.exports = { hashBuffer, buildFallbackKey };
