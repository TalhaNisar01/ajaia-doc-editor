# AI Workflow Note

I used an AI assistant (Muse) extensively, as this assessment encourages, and directed/verified its output rather than accepting it blindly.

## How I used it
1. **Decomposition first**: broke the brief into must-haves (CRUD, rich text, upload, sharing, persistence, tests, docs) vs stretch (real-time collab, comments) before writing code, and chose a single-service architecture to minimise deployment risk inside the time limit.
2. **Stack decisions with trade-offs**: TipTap over hand-rolled contentEditable; built-in `node:sqlite` over better-sqlite3 (no native compile failures on deploy); Express serving the SPA to avoid CORS/multi-service setup.
3. **Generation**: AI drafted the server, UI and tests from that plan; I reviewed the access-control logic specifically (owner/view/edit resolution) since that's where a Docs clone usually leaks.

## What I changed / rejected
- **Rejected real-time collaboration (CRDT/Yjs)** the AI initially suggested: out of scope for the time limit and not required; sharing + autosave delivers the core model reliably.
- **Rejected fake password auth**: a seeded user-switcher with documented mock auth is more honest and lets reviewers test sharing in seconds.
- **Fixed during verification**: the test script path (`node --test tests/` failed; corrected to the test file) and upgraded multer 1.x → 2.x after npm flagged vulnerabilities in 1.x.
- **Hardened upload conversion**: ensured uploaded text is HTML-escaped before Markdown formatting is applied (covered by a test with a `<script>` payload).

## Verification (not just generation)
- `npm test` — 3 automated API tests pass: Markdown conversion/escaping, share permissions (unshared 403, view-only edit 403, owner edit persists, unknown email 404), upload type validation (.exe rejected, .md accepted).
- `npm run build` succeeds; server smoke-tested end-to-end: health, create, share, .md upload, then **server restarted** and the shared document was still present for the reviewer — proving persistence.
- Frontend served with HTTP 200 from the same service that will be deployed.

## Honest limitations
Mock auth is not security; SQLite on an ephemeral disk resets on redeploy without a persistent volume; editing is last-write-wins. All are documented in ARCHITECTURE.md with the production path.
