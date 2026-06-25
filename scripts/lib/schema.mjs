// THE single source of truth for the handoff.md schema.
// Canonical ordered sections with EXACT H2 titles.

export const SECTIONS = [
  { n: 1, title: 'Metadata & how to resume', required: true },
  { n: 2, title: 'Objective', required: true },
  { n: 3, title: 'Current state', required: true },
  { n: 4, title: 'Next actions', required: true },
  { n: 5, title: 'Decisions & rationale', required: true },
  { n: 6, title: 'Failed approaches', required: false },
  { n: 7, title: 'Constraints & do-not-touch', required: false },
  { n: 8, title: 'File & artifact map', required: false },
  { n: 9, title: 'Open questions & blockers', required: false },
  { n: 10, title: 'Environment & verify', required: true },
  { n: 11, title: 'Glossary', required: false },
  { n: 12, title: 'Confidence & freshness', required: true },
];

// One-line authoring guidance per section title (used by new-handoff scaffold).
export const SECTION_GUIDANCE = {
  'Metadata & how to resume':
    'timestamp, model, repo path, git branch + last commit; note: "You are a fresh agent resuming this work. Read this file top-to-bottom, then start at Next actions."',
  'Objective': 'north-star goal + why it matters (one paragraph).',
  'Current state': 'four buckets: Done / In-progress (note exactly where it stopped) / Blocked / Not started.',
  'Next actions': 'exact, ordered, file-anchored steps; one primary directive first.',
  'Decisions & rationale': 'each decision with the WHY and the rejected alternatives; preserve constraints verbatim.',
  'Failed approaches': 'what was tried and why it failed (stops re-attempts).',
  'Constraints & do-not-touch': 'guardrails, invariants, naming conventions to preserve.',
  'File & artifact map': 'key paths + one-line purpose; reference commits/PRs/ADRs by path/URL, do NOT paste them.',
  'Open questions & blockers': 'unresolved items + what unblocks each.',
  'Environment & verify':
    'how to install/run; build + test status (pass/fail counts); env gotchas; uncommitted-changes summary.',
  'Glossary': 'project-specific terms.',
  'Confidence & freshness': 'per-section HIGH/MEDIUM/LOW; flag anything likely stale.',
};

// Common secret patterns. Each entry has a name and a regex (global, multiline where useful).
export const SECRET_PATTERNS = [
  { name: 'aws-access-key-id', regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'private-key-block', regex: /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/g },
  { name: 'password-assignment', regex: /\b(?:password|passwd|pwd)\s*[=:]\s*\S+/gi },
  { name: 'secret-assignment', regex: /\b(?:secret|api[_-]?key|access[_-]?token)\s*[=:]\s*\S+/gi },
  { name: 'token-assignment', regex: /\btoken\s*[=:]\s*\S+/gi },
  { name: 'bearer-token', regex: /\bBearer\s+[A-Za-z0-9._\-]{16,}\b/g },
  { name: 'long-hex-secret', regex: /\b[0-9a-fA-F]{40,}\b/g },
  { name: 'long-base64-secret', regex: /\b[A-Za-z0-9+/]{40,}={0,2}\b/g },
];

// Placeholder markers that must never ship in a finished handoff.
export const PLACEHOLDER_PATTERN = /\[TODO\]|\bTBD\b|\bFIXME\b|<fill-in>/gi;
