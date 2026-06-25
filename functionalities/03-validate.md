# Functionality 03 — `validate` (`scripts/lint-handoff.mjs`)

**Script:** `scripts/lint-handoff.mjs` · **Writes:** no (read-only) · **Network:** none · **Order:** runs after `capture` (01); gates the handoff before `/clear`

## Purpose
Catch a broken handoff **before** the context is wiped, when it is still cheap to fix. A handoff that
is missing a required section, still contains `[TODO]` stubs, or leaks a credential is worse than
useless — the next agent inherits the gap with no way to recover it. This linter is the quality gate:
it verifies completeness, rejects placeholders, and scans for secrets, exiting nonzero on any failure
so it can be wired into a pre-`/clear` check.

## Inputs
- Path to `handoff.md` (defaults to `./handoff.md`; accepts an explicit path argument).
- Nothing else — no config, no network, no environment dependence.

## Expected project structure
```
handoff.md      # the file under test (required to exist; a missing file is itself a failure)
```

## How it works (deterministic)
Three independent checks, each accumulating errors; the script reports **all** findings, then exits.
1. **Completeness** — parse the H2 headings and confirm every REQUIRED canonical section is present,
   by exact title, in the `## N. Title` form:
   - §1 Metadata & how to resume, §2 Objective, §3 Current state, §4 Next actions,
     §5 Decisions & rationale, §10 Environment & verify (the REQUIRED set).
   A missing or mis-titled required section is an error. (RECOMMENDED/optional sections are not failed
   on absence.)
2. **Placeholder check** — fail on any literal `[TODO]` (and equivalent stub markers). The skill's
   authoring rule is "never leave placeholders"; this enforces it mechanically.
3. **Secret scan** — fail on credential-looking strings via a fixed set of patterns: high-entropy
   key prefixes (e.g. `sk-`, `ghp_`, `AKIA…`, `xox[baprs]-`), `BEGIN … PRIVATE KEY` blocks,
   `Bearer <token>`, and `key=/secret=/password=/token=` assignments with non-placeholder values.
   Patterns are constant and ordered, so results are reproducible.

Determinism: stable, ordered checks; findings sorted by (check, line); no randomness; no timestamps in
output; zero npm dependencies (Node >=18). Exit code is `0` only when all checks pass, nonzero
otherwise. A `scripts/self-test.mjs` covers a clean pass, each failure class, and the missing-file case.

## Output
A human-readable report to stdout/stderr listing each failure with its line and category (e.g.
`MISSING SECTION: ## 4. Next actions`, `PLACEHOLDER: [TODO] at line 31`, `SECRET: possible AWS key at
line 58`), followed by a pass/fail summary. **Exit nonzero on any failure**, `0` on success. The
script never edits `handoff.md`.

## Safety
- 100% read-only: opens `handoff.md` for reading only; no writes, no network.
- Secret scan reports **locations and categories**, never echoes the full matched secret value, so the
  linter's own output cannot become a leak.

## Failure modes it prevents
- **Incomplete handoff** — a required section silently omitted, leaving the next agent blind.
- **Unfilled stubs** — `[TODO]` shipped as if it were content.
- **Credential leakage** — secrets pasted into a file that may be committed or shared.
- **Mis-titled sections** — drift from the canonical schema that breaks the resume protocol's
  expectations (functionality 04).
- **Silent acceptance** — without a nonzero exit, a broken handoff would pass unnoticed in automation.
