#!/usr/bin/env node
// lint-handoff.mjs <file> — READ-ONLY.
// FAIL if any REQUIRED section missing, on any placeholder hit, or any secret hit.
// Prints a stable-sorted report. Exit 0 only if clean.

import { resolve } from 'node:path';
import { SECTIONS, SECRET_PATTERNS, PLACEHOLDER_PATTERN } from './lib/schema.mjs';
import { readText, h2Headings, normalizeTitle, findAll, redact, stableSortBy } from './lib/util.mjs';

export function lint(file) {
  const problems = [];
  let text;
  try {
    text = readText(file);
  } catch (e) {
    return { ok: false, problems: [{ kind: 'read-error', line: 0, message: `cannot read file: ${e.message}` }] };
  }

  // Required-section checks.
  const present = new Set(h2Headings(text).map((h) => normalizeTitle(h.title)));
  for (const s of SECTIONS) {
    if (!s.required) continue;
    if (!present.has(normalizeTitle(s.title))) {
      problems.push({
        kind: 'missing-section',
        line: 0,
        message: `missing REQUIRED section: ${s.n}. ${s.title}`,
      });
    }
  }

  // Placeholder checks.
  for (const hit of findAll(text, PLACEHOLDER_PATTERN)) {
    problems.push({
      kind: 'placeholder',
      line: hit.line,
      message: `placeholder "${hit.match}" at ${file}:${hit.line}`,
    });
  }

  // Secret checks (redacted in output).
  for (const { name, regex } of SECRET_PATTERNS) {
    for (const hit of findAll(text, regex)) {
      problems.push({
        kind: 'secret',
        line: hit.line,
        message: `possible secret (${name}) ${redact(hit.match)} at ${file}:${hit.line}`,
      });
    }
  }

  const sorted = stableSortBy(problems, (p) => `${p.kind}|${String(p.line).padStart(8, '0')}|${p.message}`);
  return { ok: sorted.length === 0, problems: sorted };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const fileArg = process.argv[2];
  if (!fileArg) {
    process.stderr.write('usage: lint-handoff.mjs <file>\n');
    process.exit(2);
  }
  const file = resolve(fileArg);
  const { ok, problems } = lint(file);
  if (ok) {
    process.stdout.write(`PASS: ${file} is clean\n`);
    process.exit(0);
  }
  process.stdout.write(`FAIL: ${file} has ${problems.length} problem(s)\n`);
  for (const p of problems) {
    process.stdout.write(`  [${p.kind}] ${p.message}\n`);
  }
  process.exit(1);
}
