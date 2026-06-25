# Functionality 01 — `capture` (reflect over the session, write handoff.md)

**Actor:** the agent (not a script) · **Writes:** yes (one file: `handoff.md`) · **Network:** none · **Order:** the core step — runs after the optional context probe (02), before validation (03)

## Purpose
Turn the live, about-to-be-erased session memory into a single durable artifact, `handoff.md`,
so a **fresh** agent can resume the work losslessly. This is the heart of the skill and the reason
it exists: `/clear` wipes context, and Claude Code `/export` only dumps a raw transcript. `capture`
goes deeper — the agent **reflects** over what happened (goal, decisions, dead-ends, current cursor
position) and writes a structured, front-loaded **index + delta** document, not a dump. The output
is optimized for a reader who has zero prior context.

## Inputs
- The session itself — the agent's working memory of the conversation: the objective, what was tried,
  what was decided and why, what is half-done and exactly where it stopped, open questions.
- The repo snapshot from `scripts/gen-context.mjs` (functionality 02), if available: git branch,
  last commit, `git status --short`, changed-file list, shallow top-level file map. Seeds the
  Metadata, Environment & verify, and File & artifact map sections so they are factual, not recalled.
- The user's `/clear` intent (or explicit "write a handoff") as the trigger.

## Expected project structure
```
handoff.md      # created/overwritten in the repo root (or the path the user names) — the sole output
```
No other files are touched. `handoff.md` is the only artifact `capture` produces.

## How it works (deterministic)
The agent fills the **canonical section schema** — exact H2 titles, in this exact order, formatted
`## N. Title`. This schema is the single source of truth:
1. **Metadata & how to resume** [REQUIRED] — timestamp, model, repo path, git branch + last commit;
   plus the fixed 2-line note: "You are a fresh agent resuming this work. Read this file
   top-to-bottom, then start at Next actions."
2. **Objective** [REQUIRED] — north-star goal + why it matters, one paragraph.
3. **Current state** [REQUIRED] — four buckets: Done / In-progress (note exactly where it stopped) /
   Blocked / Not started.
4. **Next actions** [REQUIRED] — exact, ordered, file-anchored steps; one primary directive first.
5. **Decisions & rationale** [REQUIRED] — each decision with the WHY and the rejected alternatives;
   constraints preserved verbatim.
6. **Failed approaches** [RECOMMENDED] — what was tried and why it failed (stops re-attempts).
7. **Constraints & do-not-touch** — guardrails, invariants, naming conventions to preserve.
8. **File & artifact map** — key paths + one-line purpose; reference commits/PRs/ADRs by path/URL,
   do NOT paste them.
9. **Open questions & blockers** — unresolved items + what unblocks each.
10. **Environment & verify** [REQUIRED] — install/run; build + test status (pass/fail counts); env
    gotchas; uncommitted-changes summary.
11. **Glossary** — project-specific terms.
12. **Confidence & freshness** — per-section HIGH/MEDIUM/LOW; flag anything likely stale.

Reflection prompts the agent answers while writing (the "delta" thinking):
- What is the ONE thing the next agent must do first? → becomes the primary directive in §4.
- Where exactly did work stop (file, function, line, partial edit)? → §3 In-progress.
- Which decisions would a fresh agent be tempted to re-open, and why were they settled? → §5.
- What did I already try that did NOT work? → §6, so it is never re-attempted.
- What do I actually know vs. half-remember? → §12 confidence tags; LOW-confidence items get flagged
  for re-verification rather than asserted as fact.

Authoring rules enforced during writing:
- **Front-load**: goal → state → next action appear first so the reader is productive within seconds.
- **Non-duplication**: reference artifacts by path/URL; never paste file bodies, diffs, or transcripts.
- **Always capture the WHY**, including rejected alternatives, so decisions are not silently reversed.
- **File-anchored next steps**: every step names the file/symbol it acts on.
- **Verification baseline**: §10 records how to confirm the project still builds/tests.
- **No secrets**: never write credentials, tokens, or keys.
- **No placeholders**: never leave `[TODO]`; if unknown, state it as an open question in §9.

## Output
A complete, schema-conformant `handoff.md` with all REQUIRED sections populated, front-loaded, and
confidence-tagged. It is designed to pass `scripts/lint-handoff.mjs` (functionality 03) and to be
consumed by the resume protocol (functionality 04).

## Safety
- Writes exactly one file (`handoff.md`); reads the session and the read-only context snapshot.
- Never emits secrets/credentials (enforced again by the validator).
- Never invents facts — anything uncertain is tagged LOW confidence or moved to Open questions.

## Failure modes it prevents
- **Context loss on `/clear`** — the whole point: work survives the wipe.
- **Shallow handoffs** — a raw transcript dump that buries the goal and next step; the schema forces
  reflection and front-loading.
- **Silent decision reversal** — recorded WHY + rejected alternatives stop the next agent re-litigating.
- **Re-attempting dead-ends** — Failed approaches documents what already failed.
- **Resuming from the wrong spot** — In-progress + a single primary directive pin the exact cursor.
- **Stale claims taken as truth** — confidence tags separate known-good from needs-re-verify.
