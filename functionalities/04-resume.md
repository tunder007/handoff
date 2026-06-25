# Functionality 04 — `resume` (a fresh agent consumes handoff.md)

**Actor:** a fresh agent (Claude or another LLM) · **Writes:** no (until it starts the actual work) · **Network:** none · **Order:** the consumption side — runs in a new session after `/clear`

## Purpose
Close the loop. A handoff is only worth writing if a brand-new agent — with **zero** prior context —
can pick it up and continue losslessly. This functionality defines the **read protocol** the fresh
agent follows and the copy-paste **resume prompt** the user hands it, so resuming is a deterministic
procedure rather than improvisation.

## Inputs
- `handoff.md` (the artifact produced by `capture`, validated by `validate`).
- The fresh session (no memory of the prior conversation).
- Optionally, re-running `scripts/gen-context.mjs` to confirm the repo still matches §1/§10.

## Expected project structure
```
handoff.md      # present in the repo root (or the path the user points the agent to)
```

## How it works (deterministic)
The fresh agent follows a fixed read protocol:
1. **Read top-to-bottom, once, fully** — the document is front-loaded, so by the end of §1–§4 the
   agent already knows the goal, the current state, and the first move.
2. **Start at §4 Next actions** — execute the single primary directive first, in the given order; each
   step is file-anchored, so no guessing where to act.
3. **Honor §5 and §7** — treat Decisions & rationale and Constraints & do-not-touch as binding; do not
   re-open settled decisions or violate invariants.
4. **Skip what §6 already ruled out** — do not re-attempt Failed approaches.
5. **Re-verify before trusting** — for any section tagged **LOW** (or flagged stale) in §12, and for
   the §10 verification baseline, re-confirm against the live repo (re-run the context probe, the
   build, the tests) before relying on it. HIGH-confidence sections can be taken as given.
6. **Resolve §9 first when it blocks step 1** — if an open question gates the primary directive,
   surface it to the user before proceeding.

Copy-paste **resume prompt** the user gives the new agent:
```
You are a fresh agent resuming prior work. Read ./handoff.md top-to-bottom, fully, before doing
anything else. Then:
1) Begin at "## 4. Next actions" and execute the primary directive first, in order.
2) Treat "## 5. Decisions & rationale" and "## 7. Constraints & do-not-touch" as binding — do not
   re-open settled decisions or touch protected files.
3) Do not re-attempt anything under "## 6. Failed approaches".
4) Re-verify any section tagged LOW in "## 12. Confidence & freshness" and the "## 10. Environment &
   verify" baseline (re-run build/tests) before relying on it.
5) If an item in "## 9. Open questions & blockers" blocks step 1, ask me before proceeding.
Confirm in one line that you have read it and state the first action you will take.
```

## Output
No file is written by the protocol itself. The product is a correctly oriented agent that states (in
one line) that it has read the handoff and names its first action, then continues the work from the
exact point it was paused.

## Safety
- Pure consumption: reading `handoff.md` and re-verifying against the repo are read-only.
- The validated handoff carries no secrets (functionality 03), so onboarding the new agent leaks none.
- LOW-confidence re-verification prevents the new agent from acting on stale assertions.

## Failure modes it prevents
- **Cold-start drift** — the agent inventing its own plan instead of continuing the real one.
- **Acting on stale facts** — confidence-gated re-verification catches drift since the handoff was
  written.
- **Re-deciding / re-failing** — binding §5/§7 and skipped §6 prevent wasted cycles.
- **Starting in the wrong place** — "begin at Next actions, primary directive first" pins the entry
  point.
- **Ambiguous kickoff** — a ready-made resume prompt removes user guesswork about how to brief the
  new agent.
