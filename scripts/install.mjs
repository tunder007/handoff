#!/usr/bin/env node
// install.mjs — install the `handoff` skill into a target home's agent config.
//
// SELF-LOCATING: the skill dir is the parent of this scripts/ dir (via import.meta.url),
// so this works regardless of where the toolkit lives or what the cwd is.
//
// Maps (one source → three agents):
//   SKILL.md           → <home>/.claude/skills/handoff/SKILL.md     (Claude Code)
//   README.md          → <home>/.claude/skills/handoff/README.md    (reference, loaded on demand)
//   scripts/**         → <home>/.claude/skills/handoff/scripts/**   (impl travels with the skill)
//   cross-tool/handoff.mdc → <home>/.cursor/rules/handoff.mdc       (Cursor)
// (Codex AGENTS.md is merged by hand — see cross-tool/AGENTS.snippet.md; printed at the end.)
//
// DRY-RUN BY DEFAULT; pass --write to apply. Idempotent. Overwrites are backed up first.
//   node install.mjs                      # preview the plan (writes nothing)
//   node install.mjs --write              # install into $HOME
//   node install.mjs --home /tmp/h --write
//   flags: --home <dir>  --write  --no-backup
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';

const SELF_DIR = path.dirname(fileURLToPath(import.meta.url));
export const SKILL_DIR = path.dirname(SELF_DIR); // skill-handoff/
export const SLUG = 'handoff';

// Deterministic recursive file walk (sorted), relative to `base`. Skips node_modules.
function walk(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const e of entries) {
    if (e.name === 'node_modules') continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) walk(abs, base, out);
    else out.push(path.relative(base, abs));
  }
  return out;
}

// Build the copy plan: [{from, to, action}] where action ∈ copy|update|unchanged. Sorted by dest.
export function planInstall(skillDir, home) {
  const claudeSkill = path.join(home, '.claude', 'skills', SLUG);
  const cursorRules = path.join(home, '.cursor', 'rules');
  const plan = [];
  const add = (from, to) => {
    if (!fs.existsSync(from)) return;
    const next = fs.readFileSync(from);
    let action = 'copy';
    if (fs.existsSync(to)) {
      action = Buffer.compare(fs.readFileSync(to), next) === 0 ? 'unchanged' : 'update';
    }
    plan.push({ from, to, action });
  };

  add(path.join(skillDir, 'SKILL.md'), path.join(claudeSkill, 'SKILL.md'));
  add(path.join(skillDir, 'README.md'), path.join(claudeSkill, 'README.md'));
  for (const rel of walk(path.join(skillDir, 'scripts'))) {
    add(path.join(skillDir, 'scripts', rel), path.join(claudeSkill, 'scripts', rel));
  }
  // Copy the cross-tool sources into the installed skill so the install is self-contained
  // (a re-install / self-test from the installed copy works), then place the ACTIVE Cursor rule.
  for (const rel of walk(path.join(skillDir, 'cross-tool'))) {
    add(path.join(skillDir, 'cross-tool', rel), path.join(claudeSkill, 'cross-tool', rel));
  }
  add(path.join(skillDir, 'cross-tool', 'handoff.mdc'), path.join(cursorRules, `${SLUG}.mdc`));

  return plan.sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : 0));
}

// Apply the plan. Backs up overwritten files under <backupRoot>/<runId>/<rel-to-base>.
export function applyPlan(plan, { backup = true, backupRoot, base, runId } = {}) {
  const res = { copied: [], updated: [], unchanged: [] };
  for (const e of plan) {
    if (e.action === 'unchanged') { res.unchanged.push(e.to); continue; }
    if (e.action === 'update' && backup && fs.existsSync(e.to)) {
      const rel = base ? path.relative(base, e.to) : path.basename(e.to);
      const dest = path.join(backupRoot, runId, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(e.to, dest);
    }
    fs.mkdirSync(path.dirname(e.to), { recursive: true });
    fs.copyFileSync(e.from, e.to);
    (e.action === 'copy' ? res.copied : res.updated).push(e.to);
  }
  return res;
}

function parse(argv) {
  const a = { home: null, write: false, backup: true };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--home') a.home = argv[++i];
    else if (t === '--write') a.write = true;
    else if (t === '--no-backup') a.backup = false;
  }
  return a;
}

function main() {
  const opts = parse(process.argv.slice(2));
  const home = path.resolve(opts.home || process.env.HOME || os.homedir());
  const plan = planInstall(SKILL_DIR, home);

  const claudeTarget = path.join(home, '.claude', 'skills', SLUG);
  const cursorTarget = path.join(home, '.cursor', 'rules', `${SLUG}.mdc`);
  process.stdout.write(`\nInstall handoff skill → ${claudeTarget} + ${cursorTarget}${opts.write ? '' : '  (dry-run)'}\n\n`);

  const counts = { copy: 0, update: 0, unchanged: 0 };
  for (const e of plan) {
    counts[e.action]++;
    process.stdout.write(`  ${e.action.padEnd(9)} ${path.relative(home, e.to)}\n`);
  }
  process.stdout.write(`\n  ${counts.copy} new · ${counts.update} update · ${counts.unchanged} unchanged\n`);

  if (!opts.write) {
    process.stdout.write(`\n(dry-run — no files written. Re-run with --write to apply.)\n\n`);
    return;
  }
  const runId = new Date().toISOString().replace(/[:.]/g, '-');
  const res = applyPlan(plan, {
    backup: opts.backup, base: home, runId,
    backupRoot: path.join(home, '.claude', '.handoff-backup'),
  });
  process.stdout.write(`\nInstalled: ${res.copied.length} new, ${res.updated.length} updated, ${res.unchanged.length} unchanged.` +
    (opts.backup && res.updated.length ? `  Backups under .claude/.handoff-backup/${runId}/` : '') + '\n');
  process.stdout.write(`\nNext: in any project run /handoff before /clear. For Codex, merge cross-tool/AGENTS.snippet.md into AGENTS.md.\n\n`);
}

// Run main only when invoked directly (so self-test can import the functions safely).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
