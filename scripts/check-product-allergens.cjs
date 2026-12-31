const assert = require('node:assert/strict');
const { createClient } = require('@supabase/supabase-js');

async function main() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  assert(url && key, 'Supabase configuration is required');
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.from('products').select('id, allergens').eq('is_active', true);
  if (error) throw error;
  assert(Array.isArray(data) && data.length > 0, 'No active menu products');
  assert(data.every(p => p.allergens === null || Array.isArray(p.allergens)), 'Invalid allergen data');
  const denied = await client.rpc('shop_admin_set_product_allergens', { p_id: '__permission_test_nonexistent__', p_allergens: [] });
  assert(denied.error, 'Anonymous users must not edit allergens');
  console.log(`PASS: ${data.length} active products readable; ${data.filter(p => p.allergens === null).length} unverified; anonymous edits denied`);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
