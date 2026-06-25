// Small zero-dependency helpers shared across scripts.
import { readFileSync } from 'node:fs';

export function readText(file) {
  return readFileSync(file, 'utf8');
}

// Split text into lines preserving 1-based line numbers.
export function lines(text) {
  return text.split(/\r?\n/);
}

// Extract H2 headings ('## ...') with their 1-based line numbers.
export function h2Headings(text) {
  const out = [];
  const ls = lines(text);
  for (let i = 0; i < ls.length; i++) {
    const m = /^##\s+(.+?)\s*$/.exec(ls[i]);
    if (m) out.push({ title: m[1], line: i + 1 });
  }
  return out;
}

// Normalize a heading title for tolerant matching:
// strip a leading 'N.' prefix, lowercase, collapse whitespace.
export function normalizeTitle(title) {
  return title
    .replace(/^\s*\d+\.\s*/, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// Find all regex matches across text, returning {line, col, match} (1-based line).
export function findAll(text, regex) {
  const out = [];
  const ls = lines(text);
  for (let i = 0; i < ls.length; i++) {
    const re = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g');
    let m;
    while ((m = re.exec(ls[i])) !== null) {
      out.push({ line: i + 1, col: m.index + 1, match: m[0] });
      if (m.index === re.lastIndex) re.lastIndex++;
    }
  }
  return out;
}

// Redact a secret-looking string for safe reporting.
export function redact(s) {
  if (s.length <= 4) return '****';
  const head = s.slice(0, 2);
  return `${head}${'*'.repeat(Math.min(s.length - 2, 12))}[REDACTED]`;
}

// Stable sort by a key-producing function (string comparison).
export function stableSortBy(arr, keyFn) {
  return arr
    .map((v, i) => [v, i])
    .sort((a, b) => {
      const ka = keyFn(a[0]);
      const kb = keyFn(b[0]);
      if (ka < kb) return -1;
      if (ka > kb) return 1;
      return a[1] - b[1];
    })
    .map(([v]) => v);
}
