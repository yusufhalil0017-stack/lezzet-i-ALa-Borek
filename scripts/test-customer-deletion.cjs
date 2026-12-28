const { createClient } = require('@supabase/supabase-js');

async function main() {
  const { TEST_EMAIL: email, TEST_PASSWORD: password, EXPO_PUBLIC_SUPABASE_URL: url,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key } = process.env;
  if (!email || !password || !url || !key || !/delete.*test|test.*delete/i.test(email) ||
      email.toLowerCase() === 'lezzetialaborek@gmail.com' ||
      email.toLowerCase() === process.env.APPLE_REVIEW_EMAIL?.toLowerCase() ||
      new URL(url).hostname !== 'hbfillvcexyhsorbpmyl.supabase.co') {
    throw new Error('Disposable test account or project validation failed');
  }
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: loginError } = await client.auth.signInWithPassword({ email, password });
  if (loginError) throw new Error(`Test sign-in failed: ${loginError.code || loginError.status}`);
  const { data: eligible, error: eligibilityError } = await client.rpc('can_delete_customer_account');
  if (eligibilityError || eligible !== true) throw new Error(`Eligibility failed: ${eligibilityError?.code || eligible}`);
  const { data, error } = await client.functions.invoke('delete-customer-account');
  if (error || !data?.deleted) {
    let code = error?.message || 'NO_DELETION_RESULT';
    try { code = (await error.context.json()).error || code; } catch {}
    throw new Error(`Deletion failed: ${code}`);
  }
  await client.auth.signOut({ scope: 'local' });
  const retry = await client.auth.signInWithPassword({ email, password });
  if (!retry.error) throw new Error('Deleted account can still sign in');
  console.log('PASS: eligibility, deletion, and rejected sign-in after deletion');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
