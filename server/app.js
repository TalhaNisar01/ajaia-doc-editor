import express from 'express';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb, uid, now } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
// Minimal, safe markdown-ish -> HTML for uploads (headings, bold, italic, lists, paragraphs)
export function textToHtml(text, isMd) {
  const lines = text.split(/\r?\n/); let html = '', inList = false;
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>');
  for (const line of lines) {
    const li = isMd && /^\s*[-*]\s+/.test(line);
    if (li && !inList) { html += '<ul>'; inList = true; }
    if (!li && inList) { html += '</ul>'; inList = false; }
    if (li) html += `<li>${inline(line.replace(/^\s*[-*]\s+/,''))}</li>`;
    else if (isMd && /^#{1,3}\s/.test(line)) { const n = line.match(/^#+/)[0].length; html += `<h${n}>${inline(line.replace(/^#+\s/,''))}</h${n}>`; }
    else if (line.trim()) html += `<p>${inline(line)}</p>`;
  }
  if (inList) html += '</ul>';
  return html || '<p></p>';
}

export function createApp(db = createDb()) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  const user = (req, res, next) => {
    const id = req.header('x-user-id');
    const u = id && db.prepare('SELECT * FROM users WHERE id=?').get(id);
    if (!u) return res.status(401).json({ error: 'Select a seeded user (x-user-id header).' });
    req.user = u; next();
  };
  const access = (docId, userId) => {
    const doc = db.prepare('SELECT * FROM documents WHERE id=?').get(docId);
    if (!doc) return null;
    if (doc.owner_id === userId) return { doc, role: 'owner' };
    const s = db.prepare('SELECT role FROM shares WHERE doc_id=? AND user_id=?').get(docId, userId);
    return s ? { doc, role: s.role } : { doc, role: null };
  };
  const shape = (d, role) => ({ ...d, role, shares: db.prepare('SELECT s.role,u.email,u.name FROM shares s JOIN users u ON u.id=s.user_id WHERE s.doc_id=?').all(d.id) });

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.get('/api/users', (_req, res) => res.json(db.prepare('SELECT * FROM users').all()));

  app.get('/api/documents', user, (req, res) => {
    const owned = db.prepare('SELECT * FROM documents WHERE owner_id=? ORDER BY updated_at DESC').all(req.user.id).map(d => shape(d, 'owner'));
    const shared = db.prepare(`SELECT d.*,s.role FROM documents d JOIN shares s ON s.doc_id=d.id WHERE s.user_id=? ORDER BY d.updated_at DESC`).all(req.user.id).map(d => shape(d, d.role));
    res.json({ owned, shared });
  });

  app.post('/api/documents', user, (req, res) => {
    const title = (req.body?.title || 'Untitled document').toString().trim().slice(0, 200);
    if (!title) return res.status(400).json({ error: 'Title cannot be empty.' });
    const doc = { id: uid(), title, content: req.body?.content || '<p></p>', owner_id: req.user.id, created_at: now(), updated_at: now() };
    db.prepare('INSERT INTO documents VALUES(?,?,?,?,?,?)').run(doc.id, doc.title, doc.content, doc.owner_id, doc.created_at, doc.updated_at);
    res.status(201).json(shape(doc, 'owner'));
  });

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 1024 * 1024 } });
  app.post('/api/documents/upload', user, upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded. Supported types: .txt, .md' });
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!['.txt', '.md'].includes(ext)) return res.status(400).json({ error: `Unsupported file type "${ext}". Supported types: .txt, .md` });
    const content = textToHtml(req.file.buffer.toString('utf8'), ext === '.md');
    const title = path.basename(req.file.originalname, ext).slice(0, 200) || 'Uploaded document';
    const doc = { id: uid(), title, content, owner_id: req.user.id, created_at: now(), updated_at: now() };
    db.prepare('INSERT INTO documents VALUES(?,?,?,?,?,?)').run(doc.id, doc.title, doc.content, doc.owner_id, doc.created_at, doc.updated_at);
    res.status(201).json(shape(doc, 'owner'));
  });

  app.get('/api/documents/:id', user, (req, res) => {
    const a = access(req.params.id, req.user.id);
    if (!a) return res.status(404).json({ error: 'Document not found.' });
    if (!a.role) return res.status(403).json({ error: 'You do not have access to this document.' });
    res.json(shape(a.doc, a.role));
  });

  app.put('/api/documents/:id', user, (req, res) => {
    const a = access(req.params.id, req.user.id);
    if (!a) return res.status(404).json({ error: 'Document not found.' });
    if (!['owner', 'edit'].includes(a.role)) return res.status(403).json({ error: 'You have view-only access.' });
    const title = req.body?.title !== undefined ? req.body.title.toString().trim().slice(0, 200) : a.doc.title;
    if (!title) return res.status(400).json({ error: 'Title cannot be empty.' });
    const content = req.body?.content !== undefined ? req.body.content.toString() : a.doc.content;
    db.prepare('UPDATE documents SET title=?,content=?,updated_at=? WHERE id=?').run(title, content, now(), a.doc.id);
    res.json(shape(db.prepare('SELECT * FROM documents WHERE id=?').get(a.doc.id), a.role));
  });

  app.delete('/api/documents/:id', user, (req, res) => {
    const a = access(req.params.id, req.user.id);
    if (!a) return res.status(404).json({ error: 'Document not found.' });
    if (a.role !== 'owner') return res.status(403).json({ error: 'Only the owner can delete.' });
    db.prepare('DELETE FROM shares WHERE doc_id=?').run(a.doc.id);
    db.prepare('DELETE FROM documents WHERE id=?').run(a.doc.id);
    res.json({ ok: true });
  });

  app.post('/api/documents/:id/share', user, (req, res) => {
    const a = access(req.params.id, req.user.id);
    if (!a) return res.status(404).json({ error: 'Document not found.' });
    if (a.role !== 'owner') return res.status(403).json({ error: 'Only the owner can share.' });
    const email = (req.body?.email || '').toString().trim().toLowerCase();
    const role = req.body?.role === 'edit' ? 'edit' : 'view';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    const target = db.prepare('SELECT * FROM users WHERE lower(email)=?').get(email);
    if (!target) return res.status(404).json({ error: `No seeded user with email ${email}. Try reviewer@ajaia.demo or teammate@ajaia.demo.` });
    if (target.id === req.user.id) return res.status(400).json({ error: 'You already own this document.' });
    db.prepare('INSERT INTO shares VALUES(?,?,?) ON CONFLICT(doc_id,user_id) DO UPDATE SET role=excluded.role').run(a.doc.id, target.id, role);
    res.json(shape(a.doc, 'owner'));
  });

  app.use(express.static(path.join(__dirname, '..', 'dist')));
  app.get('*', (req, res, next) => req.path.startsWith('/api/') ? next() : res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'), e => e && next()));
  app.use((err, _req, res, _next) => res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 500).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File too large (max 1 MB).' : 'Server error.' }));
  return app;
}
