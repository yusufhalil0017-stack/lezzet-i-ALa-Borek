import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import type { User } from '@supabase/supabase-js';
import { customerSupabase } from './supabase';

export type CustomerAccountProfile = { id: string; name: string; email: string; phone: string; avatarUrl: string | null };

const CONSENT_VERSION = 'v5-privacy-policy-2026-12-09';

function getCustomerAuthRedirectUrl(flow?: 'password-recovery'): string {
  let callback: URL;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const publicOrigin = process.env.EXPO_PUBLIC_WEB_APP_URL?.trim() || window.location.origin;
    const originUrl = new URL(publicOrigin);
    if (['localhost', '127.0.0.1', '::1'].includes(originUrl.hostname)) {
      throw new Error('PUBLIC_AUTH_REDIRECT_REQUIRED');
    }
    // The Expo web build is a single-page app; redirect to its root so it does
    // not try to load a nonexistent /auth/callback page after email verification.
    callback = new URL('/', originUrl);
  } else callback = new URL(Linking.createURL('auth/callback'));
  if (flow) callback.searchParams.set('flow', flow);
  return callback.toString();
}

async function ensureProfile(input?: { fullName?: string; phone?: string; consent?: boolean }): Promise<CustomerAccountProfile> {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data: userData, error: userError } = await customerSupabase.auth.getUser();
  if (userError || !userData.user) throw userError ?? new Error('CUSTOMER_SIGN_IN_REQUIRED');
  const user = userData.user;
  const { data, error } = await customerSupabase.rpc('ensure_customer_account_profile', {
    p_full_name: input?.fullName?.trim() || user.user_metadata?.full_name || null,
    p_phone: input?.phone?.trim() || user.user_metadata?.phone || null,
    p_consent: input?.consent === true || user.user_metadata?.contact_consent === true,
    p_consent_version: CONSENT_VERSION,
  });
  if (error) throw error;
  return (await fetchCustomerAccountProfile()) ?? data as CustomerAccountProfile;
}

export async function createCustomerAccount(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<{ profile: CustomerAccountProfile | null; confirmationRequired: boolean }> {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await customerSupabase.auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: {
      emailRedirectTo: getCustomerAuthRedirectUrl(),
      data: { full_name: input.fullName.trim(), phone: input.phone.trim(), contact_consent: true },
    },
  });
  if (error) throw error;
  if (!data.session) return { profile: null, confirmationRequired: true };
  return { profile: await ensureProfile(input), confirmationRequired: false };
}

export async function signInCustomerAccount(email: string, password: string) {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await customerSupabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw error;
  const existing = await customerSupabase.rpc('get_customer_account_profile');
  if (!existing.error && existing.data) return { user: data.user, profile: existing.data as CustomerAccountProfile };
  if (existing.error && !existing.error.message.includes('CUSTOMER_PROFILE_NOT_FOUND')) throw existing.error;
  const metadata = data.user?.user_metadata;
  if (!metadata?.full_name || metadata.contact_consent !== true) throw new Error('CUSTOMER_PROFILE_SETUP_REQUIRED');
  // A previous signup may have created the Auth user but failed before linking
  // the customer profile. Repair that link at sign-in using verified auth metadata.
  return { user: data.user, profile: await ensureProfile() };
}

export async function completeCustomerProfile(name: string, phone: string) {
  return ensureProfile({ fullName: name, phone, consent: true });
}

export async function sendCustomerPasswordReset(email: string) {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const redirectTo = getCustomerAuthRedirectUrl('password-recovery');
  const { error } = await customerSupabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo });
  if (error) throw error;
}

export async function resendCustomerConfirmation(email: string) {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { error } = await customerSupabase.auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: getCustomerAuthRedirectUrl() },
  });
  if (error) throw error;
}

export async function updateCustomerPassword(password: string): Promise<CustomerAccountProfile> {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { error } = await customerSupabase.auth.updateUser({ password });
  if (error) throw error;
  return fetchCustomerAccountProfile();
}

export async function updateCustomerEmail(email: string): Promise<void> {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { error } = await customerSupabase.auth.updateUser(
    { email: email.trim().toLowerCase() },
    { emailRedirectTo: getCustomerAuthRedirectUrl() },
  );
  if (error) throw error;
}

export async function fetchCustomerAccountProfile(): Promise<CustomerAccountProfile> {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await customerSupabase.rpc('get_customer_account_profile');
  if (error) throw error;
  return data as CustomerAccountProfile;
}

export async function saveCustomerAccountProfile(input: { name: string; phone: string; avatarUrl: string | null }): Promise<CustomerAccountProfile> {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await customerSupabase.rpc('update_customer_account_profile', {
    p_full_name: input.name.trim(),
    p_phone: input.phone.trim() || null,
    p_avatar_url: input.avatarUrl,
  });
  if (error) throw error;
  return data as CustomerAccountProfile;
}

export async function uploadCustomerAvatar(uri: string, mimeType?: string | null): Promise<string> {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data: userData, error: userError } = await customerSupabase.auth.getUser();
  if (userError || !userData.user) throw userError ?? new Error('CUSTOMER_SIGN_IN_REQUIRED');
  const response = await fetch(uri);
  if (!response.ok) throw new Error('AVATAR_FILE_READ_FAILED');
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > 5 * 1024 * 1024) throw new Error('AVATAR_FILE_TOO_LARGE');
  const contentType = mimeType?.startsWith('image/') ? mimeType : 'image/jpeg';
  const path = `${userData.user.id}/avatar`;
  const { error } = await customerSupabase.storage.from('customer-avatars').upload(path, bytes, {
    contentType,
    upsert: true,
    cacheControl: '3600',
  });
  if (error) throw error;
  // Store the stable path; the client requests a short-lived URL for display.
  return path;
}

export async function finishCustomerAuthCallback(url: string): Promise<{ user: User; profile: CustomerAccountProfile }> {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const callback = new URL(url);
  const query = callback.searchParams;
  const fragment = new URLSearchParams(callback.hash.startsWith('#') ? callback.hash.slice(1) : callback.hash);
  const authError = query.get('error_description') || query.get('error') || fragment.get('error_description') || fragment.get('error');
  if (authError) throw new Error(authError);

  const code = query.get('code');
  if (code) {
    // Supabase's PKCE callback contains a one-time `code`, not the complete URL.
    const { error } = await customerSupabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
  } else {
    // Accept older implicit-flow confirmation links while existing emails expire.
    const access_token = fragment.get('access_token') || query.get('access_token');
    const refresh_token = fragment.get('refresh_token') || query.get('refresh_token');
    if (!access_token || !refresh_token) throw new Error('CUSTOMER_AUTH_CALLBACK_MISSING_CODE');
    const { error } = await customerSupabase.auth.setSession({ access_token, refresh_token });
    if (error) throw error;
  }

  const { data, error } = await customerSupabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error('CUSTOMER_SIGN_IN_REQUIRED');
  return { user: data.user, profile: await ensureProfile() };
}

export async function signOutCustomerAccount() {
  if (!customerSupabase) return;
  const { error } = await customerSupabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export async function deleteCustomerAccount() {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data: sessionData, error: sessionError } = await customerSupabase.auth.getSession();
  if (sessionError || !sessionData.session) throw new Error('CUSTOMER_SIGN_IN_REQUIRED');
  const { data, error } = await customerSupabase.functions.invoke('delete-customer-account');
  if (error) {
    // Supabase returns the function response on the error context for non-2xx replies.
    const response = (error as { context?: Response }).context;
    if (response && typeof response.json === 'function') {
      try {
        const body = await response.json() as { error?: string };
        if (body.error === 'SHOP_OWNER_ACCOUNT_PROTECTED') throw new Error(body.error);
      } catch (parsedError) {
        if (parsedError instanceof Error && parsedError.message === 'SHOP_OWNER_ACCOUNT_PROTECTED') throw parsedError;
      }
    }
    throw new Error('ACCOUNT_DELETION_FAILED');
  }
  if (!data?.deleted) throw new Error('ACCOUNT_DELETION_FAILED');
  // The Auth user no longer exists, so clear the local session even if signOut fails.
  await customerSupabase.auth.signOut({ scope: 'local' });
}

