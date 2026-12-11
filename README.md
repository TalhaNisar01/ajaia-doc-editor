# Ajaia Docs — Collaborative Document Editor

A lightweight Google Docs-inspired editor built for the Ajaia AI-Native Full Stack Product Engineer assessment.

## Features
- Create, rename (inline title), edit, autosave (debounced, with Save-now), reopen, delete documents
- Rich text: **bold**, *italic*, underline, H1–H3 headings, bullet & numbered lists, undo/redo (TipTap)
- **File upload: `.txt` and `.md`** (max 1 MB) → converted into a new editable document (Markdown headings/bold/italic/lists preserved; HTML escaped)
- Sharing: owner grants **view** or **edit** access by email; **Owned** vs **Shared with me** tabs; view-only users cannot edit (enforced server-side)
- Persistence: SQLite database — documents, formatting and shares survive refresh and server restart
- Export document as `.md`
- Validation & error handling: empty title, invalid/unknown share email, unsupported upload type, oversized file, unauthorized access — all return clear messages shown in the UI

## Mock auth (seeded users)
No passwords — use the "Acting as" switcher to act as:
`talha@ajaia.demo` (Talha Nisar), `reviewer@ajaia.demo`, `teammate@ajaia.demo`.
Try: create a doc as Talha → share with reviewer@ajaia.demo (edit) → switch to Reviewer → it appears under "Shared with me".

## Run locally
Requires Node.js ≥ 22 (uses built-in `node:sqlite` — no native build step).
```bash
npm install
npm run build
npm start          # http://localhost:3000
```
Dev mode (hot reload): `npm start` in one terminal, `npm run dev` in another (Vite proxies /api).

## Tests
```bash
npm test   # 3 API tests: markdown conversion/escaping, sharing permissions, upload validation
```

## Deploy (single service — Render/Railway)
One Express service serves the built frontend + API + SQLite file.
- Build command: `npm install && npm run build`
- Start command: `npm start`
- Node version: 22+ (`engines` set in package.json; on Render set `NODE_VERSION=22`)
- Optional env: `PORT` (provided by host), `DB_PATH` (default `data.db`; use a persistent disk path if available — without one, data resets on redeploy, acceptable for a demo)

See `ARCHITECTURE.md`, `AI_WORKFLOW.md`, `SUBMISSION.md`.
