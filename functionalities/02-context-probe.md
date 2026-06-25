# Functionality 02 — `context-probe` (`scripts/gen-context.mjs`)

**Script:** `scripts/gen-context.mjs` · **Writes:** no (read-only) · **Network:** none · **Order:** runs before `capture` (01) to seed factual sections

## Purpose
Produce a deterministic, **read-only** snapshot of the repo so the agent does not have to *recall*
environmental facts (which it gets wrong). The snapshot seeds three sections of `handoff.md` with
ground truth: **Metadata & how to resume** (§1), **Environment & verify** (§10), and **File &
artifact map** (§8). It exists so the handoff is anchored to what the repo actually says, not to the
agent's fuzzy memory.

## Inputs
- Working directory (defaults to `process.cwd()`; accepts an optional path argument).
- The git working tree, if one exists. No flags required; no config.

## Expected project structure
- Any directory. Works best inside a git repo, but **degrades gracefully** outside one.
- Reads only what git and the filesystem expose; assumes nothing about language or framework.

## How it works (deterministic)
1. **Git branch** — `git rev-parse --abbrev-ref HEAD`. Captured for §1.
2. **Last commit** — short hash + subject (e.g. `git log -1 --pretty=%h %s`). Captured for §1.
3. **Working-tree status** — `git status --short`, parsed into a stable, **sorted** list of
   changed/staged/untracked paths. Feeds the "uncommitted-changes summary" in §10.
4. **Changed files** — the path list derived from status, de-duplicated and sorted, so the agent can
   anchor Next actions and the File map to real edits.
5. **Shallow top-level file map** — a single-level listing of the repo root (directories marked),
   sorted alphabetically, no deep recursion. Seeds §8.
6. **Graceful degradation** — every git call is guarded: if `git` is missing, the directory is not a
   repo, or a command fails, the corresponding field is set to a clear sentinel (e.g.
   `"branch": null`, `"git": "not-a-repo"`) and the script still emits a valid snapshot from
   filesystem facts alone. It never throws on the no-git path.

Determinism guarantees: stable alphabetical sort on every list; no randomness; **no wall-clock
timestamp baked into the payload** (the agent supplies the human-readable timestamp at capture time,
keeping the script's output reproducible); zero npm dependencies (Node >=18, `node:` builtins only).

## Output
A structured snapshot to stdout (JSON), e.g.:
```
{ "repoPath", "isGitRepo", "branch", "lastCommit", "status": [ ... ], "changedFiles": [ ... ], "topLevel": [ ... ] }
```
The agent reads this and transcribes the relevant fields into §1/§8/§10 of `handoff.md`. The script
itself writes nothing to disk. A `scripts/self-test.mjs` asserts deterministic output and the
no-git fallback.

## Safety
- 100% read-only: no writes, no network, no mutation of the git index or working tree.
- All git invocations are non-mutating reads (`rev-parse`, `log`, `status`).
- No secrets are read or emitted — it reports paths and metadata, never file contents.

## Failure modes it prevents
- **Hallucinated environment facts** — branch/commit/status come from git, not memory.
- **Hard crash outside a repo** — graceful degradation keeps the handoff flow working anywhere.
- **Non-reproducible snapshots** — stable sort + no embedded timestamp make output byte-identical
  across runs on an unchanged tree.
- **Lost uncommitted work** — surfaces dirty files so §10 warns the next agent before they reset/clean.
