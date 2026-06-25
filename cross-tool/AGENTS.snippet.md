<!-- Paste this section into your repo's AGENTS.md so Codex can run the handoff skill. -->

## Session handoff

When the user asks to **hand off the session**, **save context before a reset/`/clear`**, or let a
**fresh agent resume losslessly**, produce ONE `handoff.md` (default `./handoff.md`). It is a
reflective, front-loaded index+delta — **not** a transcript dump (it goes deeper than a raw export).

**Steps:**

1. Inject deterministic context first:
   ```bash
   node skill-handoff/scripts/gen-context.mjs
   ```
   Use its output verbatim for git/file state (timestamp, model, repo path, branch, last commit,
   uncommitted changes, file map).
2. **Reflect** over the session and answer: core objective + why; what was accomplished (each
   decision with its WHY and the **rejected alternatives**, constraints verbatim); current state in
   four buckets (Done / In-progress with exact stop point / Blocked / Not started); failed
   approaches and why; exact ordered file-anchored next actions; open questions & blockers; how to
   verify (build + test pass/fail counts, env gotchas).
3. Write `handoff.md` using these exact H2 titles, in order:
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
   Section 1 includes timestamp, model, repo path, branch + last commit, and verbatim:
   *"You are a fresh agent resuming this work. Read this file top-to-bottom, then start at Next
   actions."* Front-load goal/state/next-action. Reference artifacts by path/URL — never paste
   them. Capture the WHY + rejected alternatives. Tag per-section confidence (HIGH/MEDIUM/LOW).
   **No secrets. No `[TODO]` placeholders.**
4. Self-check and fix until clean:
   ```bash
   node skill-handoff/scripts/lint-handoff.mjs handoff.md
   ```

Adjust the `skill-handoff/` path prefix to wherever this skill lives in your repo.
