import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createApp, textToHtml } from '../server/app.js';
import { createDb } from '../server/db.js';

let server, base;
before(async () => { server = createApp(createDb(':memory:')).listen(0); base = `http://127.0.0.1:${server.address().port}`; });
after(() => server.close());
const call = (user, path, opts = {}) => fetch(base + path, { ...opts, headers: { 'x-user-id': user, 'Content-Type': 'application/json' } });

test('markdown upload conversion escapes HTML and formats', () => {
  const html = textToHtml('# Hi <script>\n- **bold** item', true);
  assert.match(html, /<h1>Hi &lt;script&gt;<\/h1>/);
  assert.match(html, /<li><strong>bold<\/strong> item<\/li>/);
});

test('create, share view-only, edit forbidden, owner edit persists', async () => {
  let r = await call('u-talha', '/api/documents', { method: 'POST', body: JSON.stringify({ title: 'Plan', content: '<p><strong>Hello</strong></p>' }) });
  assert.equal(r.status, 201); const doc = await r.json();

  r = await call('u-reviewer', `/api/documents/${doc.id}`);
  assert.equal(r.status, 403, 'unshared user blocked');

  r = await call('u-talha', `/api/documents/${doc.id}/share`, { method: 'POST', body: JSON.stringify({ email: 'reviewer@ajaia.demo', role: 'view' }) });
  assert.equal(r.status, 200);

  r = await call('u-reviewer', `/api/documents/${doc.id}`);
  assert.equal((await r.json()).role, 'view');

  r = await call('u-reviewer', `/api/documents/${doc.id}`, { method: 'PUT', body: JSON.stringify({ content: '<p>hack</p>' }) });
  assert.equal(r.status, 403, 'view-only cannot edit');

  r = await call('u-talha', `/api/documents/${doc.id}`, { method: 'PUT', body: JSON.stringify({ title: 'Plan v2', content: '<h1>Hi</h1>' }) });
  assert.equal(r.status, 200);
  r = await call('u-talha', `/api/documents/${doc.id}`);
  const got = await r.json(); assert.equal(got.title, 'Plan v2'); assert.equal(got.content, '<h1>Hi</h1>');

  r = await call('u-talha', `/api/documents/${doc.id}/share`, { method: 'POST', body: JSON.stringify({ email: 'nobody@example.com', role: 'edit' }) });
  assert.equal(r.status, 404, 'unknown share email rejected with guidance');
});

test('upload rejects unsupported type, accepts .md', async () => {
  const bad = new FormData(); bad.append('file', new Blob(['x']), 'evil.exe');
  let r = await fetch(base + '/api/documents/upload', { method: 'POST', headers: { 'x-user-id': 'u-talha' }, body: bad });
  assert.equal(r.status, 400); assert.match((await r.json()).error, /\.txt, \.md/);
  const good = new FormData(); good.append('file', new Blob(['# Title\nhello']), 'notes.md');
  r = await fetch(base + '/api/documents/upload', { method: 'POST', headers: { 'x-user-id': 'u-talha' }, body: good });
  assert.equal(r.status, 201); const d = await r.json(); assert.equal(d.title, 'notes'); assert.match(d.content, /<h1>Title<\/h1>/);
});
