import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return Response.json({ error: 'METHOD_NOT_ALLOWED' }, { status: 405, headers: corsHeaders });
  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return Response.json({ error: 'CUSTOMER_SIGN_IN_REQUIRED' }, { status: 401, headers: corsHeaders });
  }
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return Response.json({ error: 'SERVER_CONFIGURATION_MISSING' }, { status: 500, headers: corsHeaders });
  }
  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } });
  const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) {
    return Response.json({ error: 'CUSTOMER_SIGN_IN_REQUIRED' }, { status: 401, headers: corsHeaders });
  }
  if (user.email?.trim().toLowerCase() === 'lezzetialaborek@gmail.com') {
    return Response.json({ error: 'SHOP_OWNER_ACCOUNT_PROTECTED' }, { status: 403, headers: corsHeaders });
  }
  const { data: profile, error: profileError } = await userClient
    .from('customer_profiles').select('id, avatar_url').eq('auth_user_id', user.id).maybeSingle();
  const { data: adminUser, error: adminUserError } = await adminClient.auth.admin.getUserById(user.id);
  const retryingDeletion = adminUser?.user?.app_metadata?.customer_account_deletion_requested === true;
  if (profileError || (!profile && !retryingDeletion)) {
    return Response.json({ error: 'CUSTOMER_PROFILE_NOT_FOUND' }, { status: 403, headers: corsHeaders });
  }
  if (adminUserError || !adminUser?.user) {
    return Response.json({ error: 'CUSTOMER_ACCOUNT_NOT_FOUND' }, { status: 404, headers: corsHeaders });
  }
  // The security-definer RPC checks ownership without exposing shop records.
  // A retry is permitted only after the server marked an earlier request.
  const { data: eligible, error: eligibilityError } = await userClient.rpc('can_delete_customer_account');
  if (eligibilityError) {
    console.error('customer_deletion', 'eligibility', eligibilityError.code);
    return Response.json({ error: 'ACCOUNT_ELIGIBILITY_CHECK_FAILED' }, { status: 500, headers: corsHeaders });
  }
  if (eligible !== true && !retryingDeletion) {
    return Response.json({ error: 'SHOP_OWNER_ACCOUNT_PROTECTED' }, { status: 403, headers: corsHeaders });
  }
  const { error: markerError } = await adminClient.auth.admin.updateUserById(user.id, {
    app_metadata: { ...adminUser.user.app_metadata, customer_account_deletion_requested: true },
  });
  if (markerError) {
    console.error('customer_deletion', 'mark_request', markerError.code);
    return Response.json({ error: 'ACCOUNT_DELETION_MARK_FAILED' }, { status: 500, headers: corsHeaders });
  }
  // A saved avatar URL can outlive its storage object. List first so a
  // missing object does not prevent account deletion. Also clean up uploads
  // that were never saved to the profile.
  const avatarBucket = adminClient.storage.from('customer-avatars');
  const { data: avatarFiles, error: listError } = await avatarBucket.list(user.id, { search: 'avatar', limit: 100 });
  if (listError) {
    console.error('customer_deletion', 'list_avatar', listError.name);
    return Response.json({ error: 'ACCOUNT_AVATAR_DELETION_FAILED' }, { status: 500, headers: corsHeaders });
  }
  if (avatarFiles?.some(file => file.name === 'avatar')) {
    const { error: avatarError } = await avatarBucket.remove([`${user.id}/avatar`]);
    if (avatarError) {
      console.error('customer_deletion', 'remove_avatar', avatarError.name);
      return Response.json({ error: 'ACCOUNT_AVATAR_DELETION_FAILED' }, { status: 500, headers: corsHeaders });
    }
  }
  if (profile?.avatar_url) {
    const { error: clearAvatarError } = await adminClient.from('customer_profiles').update({ avatar_url: null }).eq('id', profile.id);
    if (clearAvatarError) {
      console.error('customer_deletion', 'clear_avatar', clearAvatarError.code);
      return Response.json({ error: 'ACCOUNT_AVATAR_DELETION_FAILED' }, { status: 500, headers: corsHeaders });
    }
  }
  const { error: anonymizeError } = await userClient.rpc('delete_customer_account_data');
  if (anonymizeError) {
    console.error('customer_deletion', 'anonymize', anonymizeError.code);
    return Response.json({ error: 'ACCOUNT_DATA_DELETION_FAILED' }, { status: 500, headers: corsHeaders });
  }
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error('customer_deletion', 'delete_auth', deleteError.code);
    return Response.json({ error: 'AUTH_ACCOUNT_DELETION_FAILED' }, { status: 500, headers: corsHeaders });
  }
  return Response.json({ deleted: true }, { status: 200, headers: corsHeaders });
});
