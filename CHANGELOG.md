# Changelog

## 1.0.0
- Initial release.
- `handoff.md` generator that makes the agent **reflect, not dump** — a 12-section, front-loaded
  schema (metadata/how-to-resume → objective → current state → next actions → decisions → … →
  environment & verify → confidence).
- `gen-context.mjs` — read-only git/file context probe (non-git safe).
- `lint-handoff.mjs` — required-section + `[TODO]` + secret-leak validation (redacted, exits non-zero).
- `new-handoff.mjs` — no-clobber scaffolder.
- `install.mjs` — self-locating installer into `~/.claude/skills/handoff` + `~/.cursor/rules`.
- Cross-tool shells for Claude Code (`SKILL.md`), Codex (`cross-tool/AGENTS.snippet.md`), and
  Cursor (`cross-tool/handoff.mdc`). Self-test passing (8/8).
