#!/usr/bin/env node
// new-handoff.mjs [path] [--force] — WRITE.
// Scaffold a blank handoff.md from SECTIONS. Refuses to overwrite without --force.

import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SECTIONS, SECTION_GUIDANCE } from './lib/schema.mjs';

export function scaffold() {
  const out = [];
  out.push('# Handoff');
  out.push('');
  for (const s of SECTIONS) {
    out.push(`## ${s.n}. ${s.title}`);
    const guide = SECTION_GUIDANCE[s.title] || '';
    out.push('');
    out.push(`<!-- ${s.required ? 'REQUIRED' : 'optional'}: ${guide} -->`);
    out.push('');
  }
  return out.join('\n');
}

function parseArgs(argv) {
  const args = argv.slice(2);
  let force = false;
  let path = null;
  for (const a of args) {
    if (a === '--force') force = true;
    else if (!path) path = a;
  }
  return { force, path: path || './handoff.md' };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const { force, path } = parseArgs(process.argv);
  const target = resolve(path);
  if (existsSync(target) && !force) {
    process.stderr.write(`refusing to overwrite existing file: ${target} (use --force)\n`);
    process.exit(1);
  }
  writeFileSync(target, scaffold(), 'utf8');
  process.stdout.write(`wrote ${target}\n`);
}
