import { customerSupabase } from './supabase';

export type ModerationCustomer = { user_id: string; full_name: string; avatar_url: string | null; blocked_at: string | null; protected: boolean };
export type ContentReport = { id: string; target_user_id: string | null; category: 'profile_photo' | 'app_issue'; reason: string; created_at: string; resolved_at: string | null };
export type ModerationOverview = { customers: ModerationCustomer[]; reports: ContentReport[] };

function client() {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  return customerSupabase;
}
async function rpc<T>(name: string, args?: Record<string, string>) {
  const { data, error } = await client().rpc(name, args);
  if (error) throw error;
  return data as T;
}
export const reportAppIssue = (reason: string) => rpc<string>('report_app_content', { p_reason: reason.trim() });
export const reportAvatar = (userId: string, reason: string) => rpc<string>('shop_admin_report_avatar', { p_target: userId, p_reason: reason.trim() });
export const getModerationOverview = () => rpc<ModerationOverview>('shop_admin_moderation_overview');
export const findModerationCustomers = (search: string) => rpc<ModerationCustomer[]>('shop_admin_find_moderation_customers', { p_search: search.trim() });
export const resolveContentReport = (id: string) => rpc<void>('shop_admin_resolve_report', { p_report: id });
export async function moderateCustomer(userId: string, action: 'block' | 'unblock' | 'remove_avatar', reason = '') {
  const { data, error } = await client().functions.invoke('moderate-customer', { body: { user_id: userId, action, reason: reason.trim() } });
  if (error || !data?.ok) {
    let code = 'MODERATION_FAILED';
    try {
      const body = await error?.context?.json();
      const allowed = ['OWNER_REQUIRED', 'UNAUTHORIZED', 'CUSTOMER_NOT_FOUND', 'CUSTOMER_LOOKUP_FAILED',
        'PROTECTED_ACCOUNT', 'BLOCK_FAILED', 'AUTH_BLOCK_FAILED', 'AUTH_UNBLOCK_FAILED', 'UNBLOCK_FAILED',
        'AVATAR_LOOKUP_FAILED', 'AVATAR_REMOVAL_FAILED', 'PROFILE_UPDATE_FAILED'];
      if (allowed.includes(body?.error)) code = body.error;
    } catch { /* Do not expose server response bodies. */ }
    throw new Error(code);
  }
}
