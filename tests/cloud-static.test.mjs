import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const text = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
test('Vercel rewrites API before SPA and routes to a function', () => {
  const cfg = JSON.parse(text('vercel.json'));
  assert.match(cfg.rewrites[0].source, /api/);
  assert.match(cfg.rewrites[0].destination, /api\/index/);
  assert.equal(cfg.rewrites.at(-1).destination, '/index.html');
});
test('private tables have RLS policies', () => {
  const sql=text('supabase/schema.sql');
  assert.match(sql,/user_workspaces enable row level security/);
  assert.match(sql,/project_files enable row level security/);
  assert.match(sql,/auth\.uid\(\) = owner_id/);
});
test('cloud APIs require bearer auth and disable remote execution', () => {
  const code=text('server/cloudApi.ts');
  assert.match(code,/auth\.getUser\(token\)/);
  assert.match(code,/Remote code execution is disabled/);
  assert.match(code,/Java compilation is available in the local Docker edition/);
});
test('Vite client only uses publishable Supabase key', () => {
  const code=text('src/cloud.ts');
  assert.match(code,/VITE_SUPABASE_ANON_KEY/);
  assert.doesNotMatch(code,/OPENAI_API_KEY/);
});
