# Submission — Talha Nisar, Full Stack Product Engineer

- **Live URL:** https://ajaia-doc-editor-livid.vercel.app
- **Walkthrough video:** https://muse.ai/files/1375427395653422/1169370998832077/unes83fym0440z6bhmutb0y4/walkthrough-demo.mp4 (silent captioned demo; link expires 13 Dec 2026)
- **Source:** this repository / zip

## What was built
Ajaia Docs: create/rename/edit/autosave/reopen/delete documents; rich text (bold, italic, underline, H1–H3, lists); .txt/.md upload into editable documents; owner/view/edit sharing with Owned vs Shared-with-me distinction; SQLite persistence across refresh/restart; validation and clear error handling; .md export.

## How to review in 60 seconds
1. Open the live URL (acting as Talha). Create a document, format some text — watch autosave.
2. Upload a .md file — it becomes an editable document.
3. Share a document with `reviewer@ajaia.demo` (edit), switch "Acting as" to Reviewer, find it under "Shared with me", edit it. Switch back — changes persisted.
4. Share as view-only and confirm the editor is locked for that user.

## Run locally
Node ≥22: `npm install && npm run build && npm start` → http://localhost:3000 · Tests: `npm test` (3 passing)

## Notes
Mock auth via seeded users (documented, deliberate). Architecture decisions, scope cuts and AI workflow: see ARCHITECTURE.md and AI_WORKFLOW.md.
