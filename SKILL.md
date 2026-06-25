---
name: handoff
description: Use BEFORE running /clear (or any context reset) to write a single structured handoff.md so you can hand off work to a fresh agent / new context and resume losslessly. Triggers on "session handoff", "context handoff", "hand off this work", "save my context before /clear", "let a new agent pick up where I left off". Goes deeper than /export — a reflective index+delta artifact, not a transcript dump.
disable-model-invocation: true
user-invocable: true
allowed-tools: Read Write Bash Grep
argument-hint: "[focus-area or output path]"
---

# Session handoff → `handoff.md`

Produce ONE `handoff.md` that lets a **fresh agent (Claude or any LLM)** resume this session
losslessly. This is a reflective, front-loaded index+delta — **not** a transcript dump. Default
output path is `./handoff.md`; if `$ARGUMENTS` is a path ending in `.md`, write there; otherwise
treat `$ARGUMENTS` as a focus-area to bias the reflection.

## Step 1 — Inject deterministic context (run this first)

```bash
node ${CLAUDE_SKILL_DIR}/scripts/gen-context.mjs
```

This prints stable git/file context (timestamp, model, repo path, branch, last commit,
uncommitted-changes summary, key file map). Use its output verbatim to fill Section 1 and
Section 10 — do not hand-guess git state.

## Step 2 — REFLECT over the session (answer every question before writing)

- **Objective:** What is the core north-star goal, and why does it matter?
- **Accomplished:** What was actually done? For each decision, capture the WHY **and the rejected
  alternatives**. Preserve any constraints verbatim.
- **Current state (four buckets):** Done / In-progress (note exactly where it stopped) / Blocked /
  Not started.
- **Failed approaches:** What was tried and why it failed, so the next agent won't re-attempt it.
- **Next actions:** Exact, ordered, file-anchored steps — one primary directive first.
- **Open questions & blockers:** What is unresolved, and what unblocks each?
- **Verify:** How does a fresh agent install/run and confirm the baseline (build + test
  pass/fail counts, env gotchas)?

## Step 3 — Write `handoff.md` (canonical schema, exact H2 titles, in order)

```
## 1. Metadata & how to resume     [REQUIRED]
## 2. Objective                    [REQUIRED]
## 3. Current state                [REQUIRED]
## 4. Next actions                 [REQUIRED]
## 5. Decisions & rationale        [REQUIRED]
## 6. Failed approaches            [RECOMMENDED]
## 7. Constraints & do-not-touch
## 8. File & artifact map
## 9. Open questions & blockers
## 10. Environment & verify        [REQUIRED]
## 11. Glossary
## 12. Confidence & freshness
```

- **Section 1** must include timestamp, model, repo path, git branch + last commit, plus this
  2-line note verbatim: *"You are a fresh agent resuming this work. Read this file top-to-bottom,
  then start at Next actions."*
- **Front-load** goal/state/next-action. **Non-duplication:** reference artifacts (commits, PRs,
  ADRs, files) by path/URL — never paste them.
- Always capture the WHY including rejected alternatives. Next steps must be specific and
  file-anchored. Include a verification baseline. Tag per-section confidence (HIGH/MEDIUM/LOW) and
  flag anything likely stale.
- **NEVER** include secrets/credentials. **NEVER** leave `[TODO]` placeholders.

## Step 4 — Self-check (must pass before you finish)

```bash
node ${CLAUDE_SKILL_DIR}/scripts/lint-handoff.mjs handoff.md
```

Fix every reported failure (missing/out-of-order sections, placeholders, missing required content)
and re-run until clean. Report the final path and lint result.

## Install locations

- User-global: `~/.claude/skills/handoff/`
- Project-local: `.claude/skills/handoff/`

User-triggered only (`disable-model-invocation: true`): invoke with `/handoff [focus-area or output path]`.
