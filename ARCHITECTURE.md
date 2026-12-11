# Architecture Note

## Stack & why
- **React + Vite + TipTap** (frontend): TipTap/ProseMirror gives a robust rich-text model (bold/italic/underline/headings/lists) without hand-rolling contentEditable, which is the riskiest part of a Docs clone.
- **Express** (backend): one service serves the built SPA and the REST API — simplest possible deployment (one Render/Railway service, no CORS, no separate static host).
- **SQLite via Node's built-in `node:sqlite`**: zero native compilation (unlike better-sqlite3), real persistence across refresh/restart, trivially inspectable. Trade-off: requires Node ≥22 and a writable disk; a hosted Postgres would be the production step.

## Data model
- `users(id, name, email)` — seeded demo users (mock auth)
- `documents(id, title, content HTML, owner_id, created_at, updated_at)`
- `shares(doc_id, user_id, role: view|edit)` — composite PK, upsert on re-share

## Access control (server-enforced, never trust the client)
Every request carries `x-user-id` (mock auth). For each document the server resolves role: owner > share role > none. View-only PUT → 403; non-owner share/delete → 403; no access → 403; unknown doc → 404. The UI mirrors this (disabled editor/title for viewers) but enforcement is server-side and covered by tests.

## Key flows
- **Autosave**: editor/title changes debounce 800 ms → `PUT /api/documents/:id` → status shows Saving/Saved time. Last-write-wins (no real-time collaboration — see scope cuts).
- **Upload**: multer (memory, 1 MB cap) → extension allowlist (.txt/.md) → small escaping Markdown→HTML converter (headings, bold, italic, lists) → new document. Unsupported type/size → clear 400/413.
- **Sharing**: owner enters email + role → validated format → must match a seeded user (helpful error listing demo emails otherwise) → upsert share.

## Scope cuts (deliberate, time-boxed)
- Real-time multi-cursor collaboration (CRDT/OT, e.g. Yjs) — high complexity, not required; sharing + persistence prioritised.
- Real auth (passwords/OAuth) — seeded user switcher documents the model honestly instead of faking security.
- Comments, version history, .docx import — stretch goals; .md export included instead.

## What I'd do next
Postgres + real auth (sessions/OAuth), Yjs real-time editing, document version history, share-link invites for non-seeded emails, presence indicators.
