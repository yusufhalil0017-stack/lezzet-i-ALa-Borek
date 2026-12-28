// Reuses the dedicated disposable deletion-test identity for moderation QA.
// Never prints credentials. Creates an account only if the test identity is absent.
const { createClient } = require('@supabase/supabase-js');
const { TEST_EMAIL: email, TEST_PASSWORD: password, EXPO_PUBLIC_SUPABASE_URL: url,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key } = process.env;
if (!process.argv.includes('--prepare') || !email || !password || !url || !key ||
    !/delete.*test|test.*delete/i.test(email) || email.toLowerCase() === 'lezzetialaborek@gmail.com' ||
    email.toLowerCase() === process.env.APPLE_REVIEW_EMAIL?.toLowerCase() ||
    new URL(url).hostname !== 'hbfillvcexyhsorbpmyl.supabase.co') throw new Error('Invalid disposable test configuration');
const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
(async () => {
  let login = await client.auth.signInWithPassword({ email, password });
  if (login.error) {
    if (login.error.code !== 'invalid_credentials') throw new Error('Test login failed: ' + login.error.code);
    const signup = await client.auth.signUp({ email, password, options: {
      emailRedirectTo: 'https://lezzet-i-ala-borek.expo.app/',
      data: { full_name: 'Moderation QA Test', contact_consent: true },
    } });
    if (signup.error) throw new Error('Test signup failed: ' + signup.error.code);
    if (!signup.data.session) { console.log('CONFIRMATION_REQUIRED'); return; }
    login = signup;
  }
  const role = await client.rpc('shop_admin_current_role');
  if (role.error || role.data) throw new Error('Test identity is not a regular customer');
  const profile = await client.rpc('ensure_customer_account_profile', {
    p_full_name: 'Moderation QA Test', p_phone: null, p_consent: true,
    p_consent_version: 'v5-privacy-policy-2026-12-09',
  });
  if (profile.error) throw new Error('Test profile setup failed: ' + profile.error.code);
  console.log('READY: Moderation QA Test');
  await client.auth.signOut({ scope: 'local' });
})().catch(error => { console.error(error.message); process.exitCode = 1; });
