const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const assert = require('node:assert/strict');
const source = fs.readFileSync('supabase/functions/moderate-customer/index.ts', 'utf8');
const js = ts.transpileModule(source.replace(/^import .*;\s*/, ''), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const target = '22222222-2222-4222-8222-222222222222';
let handler, role, targetRole, calls;
function createClient(_url, key) {
  if (key === 'anon') return { rpc: async (name) => ({
    data: name === 'shop_admin_current_role' ? role : [{ user_id: target, protected: targetRole === 'owner' }],
    error: null,
  }) };
  const query = table => ({
    select() { return this; }, eq() { return this; },
    async maybeSingle() { return { data: table === 'customer_profiles' ? { id: 'profile' } : targetRole ? { role: targetRole } : null, error: null }; },
    async upsert() { calls.push('record'); return { error: null }; },
    delete() { return { eq: async () => { calls.push('delete-block'); return { error: null }; } }; },
    update() { return { eq: async () => { calls.push('clear-avatar'); return { error: null }; } }; },
  });
  return {
    from: query,
    auth: { admin: {
      getUserById: async () => ({ data: { user: { email: 'test@example.com' } }, error: null }),
      updateUserById: async (_id, attrs) => { calls.push(attrs.ban_duration); return { error: null }; },
    } },
    storage: { from: () => ({ list: async () => ({ data: [{ name: 'avatar' }], error: null }),
      remove: async () => { calls.push('remove-file'); return { error: null }; } }) },
  };
}
vm.runInNewContext(js, {
  createClient, Response, exports: {}, console,
  Deno: { env: { get: name => ({ SUPABASE_URL: 'url', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service' })[name] },
    serve: fn => { handler = fn; } },
});
async function request(action, auth = true) {
  return handler(new Request('https://example.test', { method: 'POST',
    headers: auth ? { Authorization: 'Bearer test', 'Content-Type': 'application/json' } : {},
    body: JSON.stringify({ user_id: target, action, reason: 'Policy violation' }) }));
}
(async () => {
  calls = []; role = 'owner'; targetRole = null;
  assert.equal((await request('block', false)).status, 401);
  role = null; assert.equal((await request('block')).status, 403); assert.deepEqual(calls, []);
  role = 'owner'; targetRole = 'owner'; assert.equal((await request('block')).status, 403); assert.deepEqual(calls, []);
  targetRole = null; assert.equal((await request('block')).status, 200); assert.deepEqual(calls.splice(0), ['record', '876000h']);
  assert.equal((await request('unblock')).status, 200); assert.deepEqual(calls.splice(0), ['none', 'delete-block']);
  assert.equal((await request('remove_avatar')).status, 200); assert.deepEqual(calls.splice(0), ['remove-file', 'clear-avatar']);
  assert.equal((await request('unknown')).status, 400);
  console.log('PASS: mocked moderation authorization, owner protection, block, unblock, remove');
})().catch(error => { console.error(error); process.exitCode = 1; });
