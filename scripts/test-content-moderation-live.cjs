// Explicit opt-in: creates one clearly labelled report in the live restaurant project.
// Run with Node --env-file=.env --env-file=.env.apple-review and --live.
const { createClient } = require('@supabase/supabase-js');
const assert = require('node:assert/strict');
if (!process.argv.includes('--live')) throw new Error('Pass --live to create a test report.');
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const email = process.env.APPLE_REVIEW_EMAIL;
const password = process.env.APPLE_REVIEW_PASSWORD;
if (!url || !key || !email || !password || new URL(url).hostname !== 'hbfillvcexyhsorbpmyl.supabase.co') {
  throw new Error('Restaurant project and dedicated review credentials are required.');
}
const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
(async () => {
  const { error: loginError } = await client.auth.signInWithPassword({ email, password });
  if (loginError) throw new Error('Demo sign-in failed: ' + loginError.code);
  try {
    const { error: roleError, data: role } = await client.rpc('shop_admin_current_role');
    if (roleError || role) throw new Error('A non-owner demo account is required.');
    const { error: denied } = await client.rpc('shop_admin_moderation_overview');
    assert.ok(denied, 'A customer must not access moderation records.');
    console.log('PASS: customer login and owner-only access restriction');
    const { error: invalid } = await client.rpc('report_app_content', { p_reason: 'x' });
    assert.ok(invalid, 'Invalid reports must be rejected.');
    if (!process.argv.includes('--check-only')) {
      const { data: reportId, error: reportError } = await client.rpc('report_app_content', {
        p_reason: 'Automated App Review verification test. Please mark resolved.',
      });
      if (reportError || !reportId) throw new Error('Live report submission failed: ' + (reportError?.code || 'no ID'));
      console.log('PASS: invalid report rejected and labelled live test report submitted');
    }
    const { error: moderationError } = await client.functions.invoke('moderate-customer', {
      body: { action: 'block', user_id: '00000000-0000-4000-8000-000000000000', reason: 'Authorization test' },
    });
    assert.ok(moderationError, 'Customer must not be able to block accounts.');
    const response = moderationError.context;
    const detail = response instanceof Response ? await response.json().catch(() => null) : null;
    assert.equal(response?.status, 403, 'Expected a server-side owner authorization denial.');
    assert.equal(detail?.error, 'OWNER_REQUIRED', 'Expected the moderation function authorization check.');
    console.log('PASS: customer denied access to blocking endpoint; no account was blocked');
  } finally { await client.auth.signOut({ scope: 'local' }); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
