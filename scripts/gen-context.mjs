#!/usr/bin/env node
// gen-context.mjs — READ-ONLY.
// Emits a Markdown snippet seeding Metadata + Environment & verify + File & artifact map.
// Never throws on a missing git binary or a non-repo.

import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

function tryGit(args, cwd) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trimEnd();
  } catch {
    return null;
  }
}

function isGitRepo(cwd) {
  const out = tryGit(['rev-parse', '--is-inside-work-tree'], cwd);
  return out === 'true';
}

function topLevelFileMap(cwd) {
  let entries;
  try {
    entries = readdirSync(cwd, { withFileTypes: true });
  } catch {
    return [];
  }
  const rows = [];
  for (const e of entries) {
    if (e.name === '.git') continue;
    let kind = 'file';
    try {
      kind = statSync(resolve(cwd, e.name)).isDirectory() ? 'dir' : 'file';
    } catch {
      kind = e.isDirectory() ? 'dir' : 'file';
    }
    rows.push({ name: e.name, kind });
  }
  rows.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return rows;
}

export function genContext(cwd = process.cwd()) {
  const repoPath = resolve(cwd);
  const repo = isGitRepo(cwd);

  const lines = [];
  lines.push('## 1. Metadata & how to resume');
  lines.push('');
  lines.push('> You are a fresh agent resuming this work. Read this file top-to-bottom, then start at Next actions.');
  lines.push('');
  lines.push(`- Repo path: ${repoPath}`);

  if (!repo) {
    lines.push('- Git: (not a git repository)');
    lines.push('- Branch: (not a git repository)');
    lines.push('- Last commit: (not a git repository)');
  } else {
    const branch = tryGit(['rev-parse', '--abbrev-ref', 'HEAD'], cwd) || '(unknown)';
    const hash = tryGit(['rev-parse', '--short', 'HEAD'], cwd) || '(none)';
    const subject = tryGit(['log', '-1', '--pretty=%s'], cwd) || '(no commits)';
    lines.push(`- Branch: ${branch}`);
    lines.push(`- Last commit: ${hash} ${subject}`);
  }
  lines.push('- Model: <fill model id used this session>');
  lines.push('');

  lines.push('## 10. Environment & verify');
  lines.push('');
  if (!repo) {
    lines.push('- Git status: (not a git repository)');
    lines.push('- Uncommitted changes: (not a git repository)');
  } else {
    const status = tryGit(['status', '--short'], cwd);
    const changed = status ? status.split(/\r?\n/).filter(Boolean) : [];
    lines.push(`- Uncommitted changes: ${changed.length} file(s)`);
    if (changed.length) {
      lines.push('');
      lines.push('```');
      for (const c of changed) lines.push(c);
      lines.push('```');
    }
  }
  lines.push('- Build/test status: <fill pass/fail counts>');
  lines.push('');

  lines.push('## 8. File & artifact map');
  lines.push('');
  const map = topLevelFileMap(cwd);
  if (!map.length) {
    lines.push('- (no files found)');
  } else {
    for (const row of map) {
      lines.push(`- \`${row.name}\`${row.kind === 'dir' ? '/' : ''} — <purpose>`);
    }
  }
  lines.push('');

  return lines.join('\n');
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const cwd = process.argv[2] ? resolve(process.argv[2]) : process.cwd();
  process.stdout.write(genContext(cwd) + '\n');
}
