#!/usr/bin/env node
// self-test.mjs — OFFLINE, DETERMINISTIC, runs in an OS temp dir and cleans up.

import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SECTIONS } from './lib/schema.mjs';
import { scaffold } from './new-handoff.mjs';
import { lint } from './lint-handoff.mjs';
import { genContext } from './gen-context.mjs';
import { planInstall, applyPlan, SKILL_DIR } from './install.mjs';

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, pass: !!cond, detail });
}

const dir = mkdtempSync(join(tmpdir(), 'handoff-selftest-'));

try {
  // (a) new-handoff scaffolds a file containing every section title.
  const scaffoldPath = join(dir, 'handoff.md');
  writeFileSync(scaffoldPath, scaffold(), 'utf8');
  const scaffoldText = readFileSync(scaffoldPath, 'utf8');
  const missingTitles = SECTIONS.filter((s) => !scaffoldText.includes(`${s.n}. ${s.title}`));
  check('(a) scaffold contains every section title', missingTitles.length === 0,
    missingTitles.map((s) => s.title).join(', '));

  // (b) lint PASSES on a known-good fixture generated here (scaffold + fill required).
  const goodPath = join(dir, 'good-handoff.md');
  const good = [];
  good.push('# Handoff');
  good.push('');
  for (const s of SECTIONS) {
    good.push(`## ${s.n}. ${s.title}`);
    good.push('');
    if (s.required) {
      good.push(`Concrete content for the ${s.title} section describing the real work in plain prose.`);
    } else {
      good.push(`Optional notes for ${s.title}.`);
    }
    good.push('');
  }
  writeFileSync(goodPath, good.join('\n'), 'utf8');
  const goodResult = lint(goodPath);
  check('(b) lint passes on known-good fixture', goodResult.ok,
    JSON.stringify(goodResult.problems));

  // (c) lint FAILS on a broken fixture: missing a required section + [TODO] + fake secret.
  const badPath = join(dir, 'bad-handoff.md');
  const bad = [];
  bad.push('# Handoff');
  bad.push('');
  for (const s of SECTIONS) {
    // Omit a required section: "Objective" (n=2).
    if (s.title === 'Objective') continue;
    bad.push(`## ${s.n}. ${s.title}`);
    bad.push('');
    if (s.title === 'Next actions') bad.push('Step one is [TODO] finish wiring.');
    if (s.title === 'Environment & verify') bad.push('Login uses password=hunter2 to connect.');
    bad.push('');
  }
  writeFileSync(badPath, bad.join('\n'), 'utf8');
  const badResult = lint(badPath);
  const kinds = new Set(badResult.problems.map((p) => p.kind));
  const mentionsMissing = badResult.problems.some((p) => p.kind === 'missing-section' && /Objective/.test(p.message));
  const mentionsPlaceholder = kinds.has('placeholder');
  const mentionsSecret = kinds.has('secret');
  // Ensure the secret value is redacted (never printed verbatim).
  const noLeak = !badResult.problems.some((p) => /hunter2/.test(p.message));
  check('(c) lint fails on broken fixture (all three causes)',
    !badResult.ok && mentionsMissing && mentionsPlaceholder && mentionsSecret && noLeak,
    JSON.stringify({ ok: badResult.ok, mentionsMissing, mentionsPlaceholder, mentionsSecret, noLeak }));

  // (d) gen-context runs without throwing inside a non-git temp dir.
  let genOk = false;
  let genDetail = '';
  try {
    const snippet = genContext(dir);
    genOk = typeof snippet === 'string' && snippet.includes('(not a git repository)');
    genDetail = genOk ? '' : 'missing non-git note';
  } catch (e) {
    genOk = false;
    genDetail = `threw: ${e.message}`;
  }
  check('(d) gen-context runs in non-git temp dir', genOk, genDetail);

  // Bonus: new-handoff refuses to overwrite without --force (verify scaffold sanity only).
  check('(e) scaffold path exists', existsSync(scaffoldPath));

  // (f) install: dry-run plan lists the three shells + scripts, and writes NOTHING.
  const home = join(dir, 'home');
  const plan = planInstall(SKILL_DIR, home);
  const claudeSkillMd = join(home, '.claude', 'skills', 'handoff', 'SKILL.md');
  const installedGen = join(home, '.claude', 'skills', 'handoff', 'scripts', 'gen-context.mjs');
  const cursorRule = join(home, '.cursor', 'rules', 'handoff.mdc');
  const hasSkillMd = plan.some((e) => e.to === claudeSkillMd);
  const hasScripts = plan.some((e) => e.to === installedGen);
  const hasCursor = plan.some((e) => e.to === cursorRule);
  check('(f) install plan covers SKILL.md + scripts + cursor rule; dry-run writes nothing',
    hasSkillMd && hasScripts && hasCursor && !existsSync(home),
    JSON.stringify({ hasSkillMd, hasScripts, hasCursor, homeExists: existsSync(home) }));

  // (g) install --write lands the files at the mapped destinations.
  applyPlan(plan, { backup: false, base: home, runId: 'selftest', backupRoot: join(home, '.bak') });
  check('(g) install --write lands SKILL.md + scripts + cursor rule',
    existsSync(claudeSkillMd) && existsSync(installedGen) && existsSync(cursorRule));

  // (h) re-install is idempotent: every entry is now 'unchanged'.
  const plan2 = planInstall(SKILL_DIR, home);
  check('(h) re-install is idempotent (all unchanged)',
    plan2.length > 0 && plan2.every((e) => e.action === 'unchanged'),
    JSON.stringify(plan2.filter((e) => e.action !== 'unchanged').map((e) => e.action)));
} finally {
  rmSync(dir, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.pass);
for (const r of results) {
  process.stdout.write(`${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` -- ${r.detail}` : ''}\n`);
}
process.stdout.write(`\n${failed.length === 0 ? 'PASS' : 'FAIL'}: ${results.length - failed.length}/${results.length} checks passed\n`);
process.exit(failed.length === 0 ? 0 : 1);
