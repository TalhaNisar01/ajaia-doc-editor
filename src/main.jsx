import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import './styles.css';

const api = async (userId, path, opts = {}) => {
  const r = await fetch(path, { ...opts, headers: { 'x-user-id': userId, ...(opts.body && !(opts.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...opts.headers } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
  return data;
};

function Toolbar({ editor, disabled }) {
  if (!editor) return null;
  const Btn = ({ onClick, active, children, title }) => <button title={title} disabled={disabled} className={active ? 'active' : ''} onMouseDown={e => { e.preventDefault(); onClick(); }}>{children}</button>;
  return <div className="toolbar">
    <Btn title="Bold" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}><b>B</b></Btn>
    <Btn title="Italic" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}><i>I</i></Btn>
    <Btn title="Underline" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}><u>U</u></Btn>
    {[1,2,3].map(n => <Btn key={n} title={`Heading ${n}`} active={editor.isActive('heading',{level:n})} onClick={() => editor.chain().focus().toggleHeading({level:n}).run()}>H{n}</Btn>)}
    <Btn title="Bullet list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>• List</Btn>
    <Btn title="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>1. List</Btn>
    <Btn title="Undo" onClick={() => editor.chain().focus().undo().run()}>↩</Btn>
    <Btn title="Redo" onClick={() => editor.chain().focus().redo().run()}>↪</Btn>
  </div>;
}

function App() {
  const [users, setUsers] = useState([]);
  const [userId, setUserId] = useState(localStorage.getItem('userId') || 'u-talha');
  const [docs, setDocs] = useState({ owned: [], shared: [] });
  const [tab, setTab] = useState('owned');
  const [doc, setDoc] = useState(null);
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [shareEmail, setShareEmail] = useState('reviewer@ajaia.demo');
  const [shareRole, setShareRole] = useState('edit');
  const saveTimer = useRef(null);
  const docRef = useRef(null); docRef.current = doc;
  const titleRef = useRef(''); titleRef.current = title;

  const editor = useEditor({ extensions: [StarterKit, Underline], content: '<p></p>', editable: false,
    onUpdate: () => scheduleSave() });

  const loadDocs = useCallback(async () => {
    try { setDocs(await api(userId, '/api/documents')); setError(''); }
    catch (e) { setError(e.message); }
  }, [userId]);

  useEffect(() => { fetch('/api/users').then(r => r.json()).then(setUsers).catch(() => setError('Cannot reach server.')); }, []);
  useEffect(() => { localStorage.setItem('userId', userId); setDoc(null); loadDocs(); }, [userId, loadDocs]);

  const save = useCallback(async () => {
    const d = docRef.current; if (!d || !editor || d.role === 'view') return;
    setStatus('Saving…');
    try {
      const saved = await api(userId, `/api/documents/${d.id}`, { method: 'PUT', body: JSON.stringify({ title: titleRef.current, content: editor.getHTML() }) });
      setDoc(prev => prev && prev.id === saved.id ? { ...prev, ...saved } : prev);
      setStatus(`Saved ${new Date().toLocaleTimeString()}`); loadDocs();
    } catch (e) { setStatus(''); setError(e.message); }
  }, [editor, userId, loadDocs]);

  function scheduleSave() { clearTimeout(saveTimer.current); setStatus('Unsaved changes'); saveTimer.current = setTimeout(save, 800); }

  async function open(id) {
    try {
      const d = await api(userId, `/api/documents/${id}`);
      setDoc(d); setTitle(d.title); setError(''); setStatus(d.role === 'view' ? 'View only' : 'Loaded');
      editor?.commands.setContent(d.content || '<p></p>');
      editor?.setEditable(d.role !== 'view');
    } catch (e) { setError(e.message); }
  }
  async function create() {
    try { const d = await api(userId, '/api/documents', { method: 'POST', body: JSON.stringify({ title: 'Untitled document' }) }); await loadDocs(); open(d.id); }
    catch (e) { setError(e.message); }
  }
  async function upload(e) {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) { setError(`Unsupported file type. Supported types: .txt, .md`); return; }
    const fd = new FormData(); fd.append('file', file);
    try { const d = await api(userId, '/api/documents/upload', { method: 'POST', body: fd }); await loadDocs(); open(d.id); setStatus(`Imported ${file.name}`); }
    catch (err) { setError(err.message); }
  }
  async function share() {
    try { const d = await api(userId, `/api/documents/${doc.id}/share`, { method: 'POST', body: JSON.stringify({ email: shareEmail, role: shareRole }) });
      setDoc(d); setError(''); setStatus(`Shared with ${shareEmail} (${shareRole})`); }
    catch (e) { setError(e.message); }
  }
  async function remove(id) {
    if (!confirm('Delete this document?')) return;
    try { await api(userId, `/api/documents/${id}`, { method: 'DELETE' }); if (doc?.id === id) setDoc(null); loadDocs(); }
    catch (e) { setError(e.message); }
  }
  function exportMd() {
    const blob = new Blob([`# ${title}\n\n${editor.getText()}`], { type: 'text/markdown' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${title || 'document'}.md`; a.click();
  }

  const list = docs[tab];
  return <div className="layout">
    <aside>
      <h1>📄 Ajaia Docs</h1>
      <label className="muted">Acting as (mock auth — seeded users)</label>
      <select value={userId} onChange={e => setUserId(e.target.value)}>
        {users.map(u => <option key={u.id} value={u.id}>{u.name} — {u.email}</option>)}
      </select>
      <button className="primary" onClick={create}>+ New document</button>
      <label className="upload">⬆ Upload .txt / .md
        <input type="file" accept=".txt,.md" hidden onChange={upload} />
      </label>
      <p className="muted small">Supported upload types: <b>.txt</b> and <b>.md</b> (max 1 MB) → becomes a new editable document.</p>
      <div className="tabs">
        <button className={tab==='owned'?'active':''} onClick={() => setTab('owned')}>Owned ({docs.owned.length})</button>
        <button className={tab==='shared'?'active':''} onClick={() => setTab('shared')}>Shared with me ({docs.shared.length})</button>
      </div>
      {list.length === 0 && <p className="muted">No documents here yet.</p>}
      {list.map(d => <div key={d.id} className={`docitem ${doc?.id===d.id?'sel':''}`} onClick={() => open(d.id)}>
        <div><b>{d.title}</b><div className="muted small">{d.role} · {new Date(d.updated_at).toLocaleString()}</div></div>
        {d.role === 'owner' && <button className="danger" onClick={e => { e.stopPropagation(); remove(d.id); }}>Delete</button>}
      </div>)}
    </aside>
    <main>
      {error && <div className="error" role="alert">{error} <button onClick={() => setError('')}>✕</button></div>}
      {!doc ? <div className="empty"><h2>Select or create a document</h2><p>Create a new document, upload a .txt/.md file, or open one from Owned / Shared with me. Switch user (top-left) to see sharing from the other side — try sharing with reviewer@ajaia.demo, then act as Reviewer.</p></div>
      : <>
        <div className="dochead">
          <input className="title" value={title} disabled={doc.role==='view'} aria-label="Document title"
            onChange={e => { setTitle(e.target.value); scheduleSave(); }} placeholder="Untitled document" />
          <span className="badge">{doc.role}</span><span className="muted">{status}</span>
          <button onClick={save} disabled={doc.role==='view'}>Save now</button>
          <button onClick={exportMd}>Export .md</button>
        </div>
        <Toolbar editor={editor} disabled={doc.role==='view'} />
        <EditorContent editor={editor} className="editor" />
        {doc.role === 'owner' && <section className="share">
          <h3>Share this document</h3>
          <input value={shareEmail} onChange={e => setShareEmail(e.target.value)} placeholder="teammate@ajaia.demo" aria-label="Share email" />
          <select value={shareRole} onChange={e => setShareRole(e.target.value)}><option value="view">Can view</option><option value="edit">Can edit</option></select>
          <button className="primary" onClick={share}>Share</button>
          <p className="muted small">Seeded users: talha@ajaia.demo, reviewer@ajaia.demo, teammate@ajaia.demo. Switch “Acting as” to verify access.</p>
          {doc.shares?.length > 0 && <ul>{doc.shares.map((s,i) => <li key={i}>{s.name} ({s.email}) — {s.role}</li>)}</ul>}
        </section>}
      </>}
    </main>
  </div>;
}
createRoot(document.getElementById('root')).render(<App />);
