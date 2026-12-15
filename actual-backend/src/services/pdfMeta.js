const pdfParse = require('pdf-parse');

const DOI_RE = /\b(10\.\d{4,9}\/[^\s"'<>]+)\b/i;

// Only parses the first couple of pages (pagerender limit) so we never read the
// whole document - we only need title/authors/DOI/abstract for classification.
async function extractMeta(buffer) {
  const data = await pdfParse(buffer, {
    max: 2, // first 2 pages only
  });

  const text = data.text || '';
  const info = data.info || {};

  const doiMatch = text.match(DOI_RE);
  const doi = doiMatch ? doiMatch[1].replace(/[.,;]$/, '') : null;

  const title = (info.Title && info.Title.trim()) || guessTitle(text);
  const authors = (info.Author && info.Author.trim()) || guessAuthors(text);
  const publishedDate = guessYear(info.CreationDate, text);
  const abstract = guessAbstract(text);

  return { title, authors, publishedDate, abstract, doi };
}

function guessTitle(text) {
  const firstLine = text.split('\n').map(l => l.trim()).find(l => l.length > 8);
  return firstLine ? firstLine.slice(0, 300) : null;
}

function guessAuthors(text) {
  // Heuristic: line shortly after the title containing commas/"and", no sentence punctuation.
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 15);
  const candidate = lines.find(l => /,/.test(l) && l.length < 200 && !/\babstract\b/i.test(l));
  return candidate || null;
}

function guessYear(creationDate, text) {
  const fromMeta = (creationDate || '').match(/\d{4}/)?.[0];
  if (fromMeta) return fromMeta;
  const fromText = text.match(/\b(19|20)\d{2}\b/)?.[0];
  return fromText || null;
}

function guessAbstract(text) {
  const idx = text.search(/\babstract\b/i);
  if (idx === -1) return text.slice(0, 1200).trim(); // best-effort fallback
  const after = text.slice(idx + 8);
  const stopIdx = after.search(/\b(keywords|introduction|1\.\s?introduction)\b/i);
  const slice = stopIdx > -1 ? after.slice(0, stopIdx) : after.slice(0, 2000);
  return slice.trim();
}

module.exports = { extractMeta };
