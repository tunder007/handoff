# Functionality 05 — install (wire the skill into your agents)

**Writes:** yes (gated by `--write`) · **Idempotent:** yes · **Command:** `node scripts/install.mjs [--home <dir>] [--write] [--no-backup]`

## Purpose
Make `/handoff` available in **every** project by installing the skill into the user's agent config —
the Claude Code skills dir and the Cursor rules dir — from this one source folder. Without this step
the shells (`SKILL.md`, `cross-tool/handoff.mdc`) only exist inside the toolkit and the agent can't
discover them.

## Inputs
- `--home <dir>` — target home (defaults to `$HOME`; the self-test passes a TEMP home).
- `--write` to apply (default is **dry-run**). `--no-backup` to skip backing up overwrites.
- No positional args; the skill source is self-located from `import.meta.url` (parent of `scripts/`).

## Expected project structure
```
skill-handoff/
  SKILL.md                  # source → <home>/.claude/skills/handoff/SKILL.md
  README.md                 # source → <home>/.claude/skills/handoff/README.md
  scripts/**                # source → <home>/.claude/skills/handoff/scripts/**
  cross-tool/handoff.mdc    # source → <home>/.cursor/rules/handoff.mdc
  cross-tool/AGENTS.snippet.md  # Codex: merged into AGENTS.md by hand
```

## How it works (deterministic)
1. Self-locate the skill dir (parent of `scripts/`), independent of cwd.
2. `planInstall(skillDir, home)` builds a sorted `[{from, to, action}]` plan; `action` is `copy`
   (new), `update` (content differs), or `unchanged` (byte-identical) — compared with `Buffer.compare`.
3. Print the plan with counts. Without `--write`, **stop** (nothing is written).
4. With `--write`: create parent dirs, copy each file; before overwriting an `update`, back the old
   file up under `<home>/.claude/.handoff-backup/<run>/<relpath>`.

## Output
- **Dry-run:** the plan + `N new · N update · N unchanged`.
- **`--write`:** files under `<home>/.claude/skills/handoff/` and `<home>/.cursor/rules/handoff.mdc`;
  backups under `<home>/.claude/.handoff-backup/<run>/` when an existing file was replaced.

## Safety
- **Dry-run by default** — preview every destination before any write.
- **Scoped to the chosen `home`** — every destination is computed under `--home`; the self-test passes
  a temp home and asserts no write escapes it (real `~/.claude` is never touched in tests).
- **Idempotent** (re-running an unchanged install is all-`unchanged`) and **backed up**.

## Failure modes it prevents
- **Stranded skill** — the shells live only in the toolkit and the agent never discovers `/handoff`.
- **Silent overwrite** of a hand-tuned global skill (dry-run preview + backups).
- **Accidental writes to the real home during testing** (temp-home indirection + dry-run default).
