import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { emptyNutritionFacts, normalizeNutritionFacts, type NutritionFacts } from './nutrition';
import { fetchShopMembershipCoinHistory, type MembershipCoinOrder } from './membershipCoins';

export type ShopOrder = {
  id: string;
  customer_id: string;
  membership_id: string | null;
  created_at: string;
  status: string;
  fulfillment: 'pickup' | 'delivery';
  delivery_address: string | null;
  subtotal_try: number;
  amount_due_try: number;
  payment_method?: 'cash' | 'subscription';
  membership_coins_spent?: number;
  shop_payment_confirmed_at: string | null;
  shop_payment_confirmed_by: string | null;
  payment_confirmed_by_email: string | null;
  shop_last_handled_by: string | null;
  shop_last_handled_at: string | null;
  handled_by_email: string | null;
  customer: { full_name: string; email: string | null; phone: string | null };
  items: Array<{ item_name: string; quantity: number; unit_price_try: number; covered_by_membership: boolean }>;
  membership: { id: string; plan_id: string; status: string; ends_at: string | null } | null;
};

export type ShopProduct = {
  id: string; name_tr: string; name_ar: string; name_en: string;
  category: 'bakery' | 'dessert' | 'drinks'; price_try: number; is_active: boolean;
  nutrition_facts: NutritionFacts; nutrition_basis: string | null; image_url: string | null;
};

export type ShopPlan = {
  id: 'weekly' | 'monthly'; name_tr: string; name_ar: string; name_en: string;
  price_try: number; daily_allowance_try: number; allowance_try: number; is_active: boolean;
};

export type ShopMembership = {
  id: string; customer_id: string; plan_id: 'weekly' | 'monthly'; status: string; starts_at: string | null;
  ends_at: string | null; created_at: string;
  coin_balance: number; coin_limit: number;
  customer: { full_name: string; email: string | null; phone: string | null };
};

export type ShopSalesSummary = {
  today_try: number;
  yesterday_try: number;
  week_try: number;
  month_try: number;
};

export type ShopMembershipSummary = {
  total_count: number;
  active_count: number;
  pending_count: number;
  other_count: number;
};

export type ShopAdminRole = 'owner' | 'manager' | 'staff';
export type ShopStaffMember = {
  user_id: string;
  email: string;
  role: ShopAdminRole;
  created_at: string;
  full_name: string;
};

async function rpc<T>(name: string, params?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await supabase.rpc(name, params);
  if (error) throw error;
  return data as T;
}

export async function signInShopAdmin(email: string, password: string): Promise<User> {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  try {
    await fetchShopAdminRole();
  } catch {
    await supabase.auth.signOut({ scope: 'local' });
    throw new Error('SHOP_ADMIN_REQUIRED');
  }
  return data.user;
}

export function getShopAdminAuthRedirectUrl(flow: 'staff-invite' | 'staff-password-recovery'): string {
  let redirect: URL;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const publicOrigin = process.env.EXPO_PUBLIC_WEB_APP_URL?.trim() || window.location.origin;
    redirect = new URL('/', publicOrigin);
  } else {
    redirect = new URL(Linking.createURL('auth/callback'));
  }
  redirect.searchParams.set('flow', flow);
  return redirect.toString();
}

/** Complete a Supabase staff invitation in the app's separate staff auth session. */
export async function finishShopAdminAuthCallback(url: string): Promise<User> {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const callback = new URL(url);
  const query = callback.searchParams;
  const fragment = new URLSearchParams(callback.hash.startsWith('#') ? callback.hash.slice(1) : callback.hash);
  const authError = query.get('error_description') || query.get('error') || fragment.get('error_description') || fragment.get('error');
  if (authError) throw new Error(authError);

  const code = query.get('code');
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
  } else {
    const access_token = fragment.get('access_token') || query.get('access_token');
    const refresh_token = fragment.get('refresh_token') || query.get('refresh_token');
    if (!access_token || !refresh_token) throw new Error('SHOP_AUTH_CALLBACK_MISSING_CODE');
    const { error } = await supabase.auth.setSession({ access_token, refresh_token });
    if (error) throw error;
  }

  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error('SHOP_ADMIN_REQUIRED');
  return data.user;
}

export async function fetchShopAdminRole(): Promise<ShopAdminRole> {
  const role = await rpc<string | null>('shop_admin_current_role');
  if (role !== 'owner' && role !== 'manager' && role !== 'staff') throw new Error('SHOP_ADMIN_REQUIRED');
  return role;
}

export const fetchShopStaff = () => rpc<ShopStaffMember[]>('shop_admin_list_staff');

export async function manageShopStaff(input: { action: 'add'; email: string; role: 'staff' | 'manager' } | { action: 'remove'; user_id: string } | { action: 'set-role'; user_id: string; role: 'staff' | 'manager' }) {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await supabase.functions.invoke('manage-shop-staff', { body: input });
  if (error) {
    let message = error.message;
    try {
      const body = await (error as typeof error & { context?: Response }).context?.json();
      if (typeof body?.error === 'string') message = body.error;
    } catch { /* use the SDK error when the response body is unavailable */ }
    throw new Error(message);
  }
  if (data?.error) throw new Error(String(data.error));
  return data as { added?: boolean; invited?: boolean; removed?: boolean; updated?: boolean; role?: ShopAdminRole };
}

export async function signOutShopAdmin() {
  if (!supabase) return;
  // Clear this device's staff session immediately. A global server-side sign-out
  // can fail on a weak connection and trap a removed staff account in the UI.
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export const fetchShopOrders = () => rpc<ShopOrder[]>('shop_admin_list_orders');
export const fetchShopSalesSummary = () => rpc<ShopSalesSummary>('shop_admin_sales_summary');
export const fetchShopMembershipSummary = () => rpc<ShopMembershipSummary>('shop_admin_membership_summary');
export async function fetchShopProducts(): Promise<ShopProduct[]> {
  const products = await rpc<Array<Omit<ShopProduct, 'nutrition_facts' | 'nutrition_basis'> & { nutrition_facts?: Partial<NutritionFacts> | null; nutrition_basis?: string | null }>>('shop_admin_list_products');
  return products.map((product) => ({
    ...product,
    nutrition_facts: normalizeNutritionFacts(product.nutrition_facts ?? emptyNutritionFacts),
    nutrition_basis: product.nutrition_basis ?? null,
  }));
}
export const fetchShopPlans = () => rpc<ShopPlan[]>('shop_admin_list_plans');
export const fetchShopMemberships = () => rpc<ShopMembership[]>('shop_admin_list_memberships');

export function updateShopProduct(product: ShopProduct) {
  return rpc<null>('shop_admin_update_product', {
    p_id: product.id,
    p_name_tr: product.name_tr,
    p_name_ar: product.name_ar,
    p_name_en: product.name_en,
    p_category: product.category,
    p_price_try: product.price_try,
    p_is_active: product.is_active,
    p_nutrition_facts: product.nutrition_facts,
    p_nutrition_basis: product.nutrition_basis,
    p_image_url: product.image_url,
  });
}

export function createShopProduct(product: ShopProduct) {
  return rpc<null>('shop_admin_create_product', {
    p_id: product.id,
    p_name_tr: product.name_tr,
    p_name_ar: product.name_ar,
    p_name_en: product.name_en,
    p_category: product.category,
    p_price_try: product.price_try,
    p_image_url: product.image_url,
  });
}

export async function uploadShopProductImage(uri: string, mimeType?: string | null): Promise<string> {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const response = await fetch(uri);
  if (!response.ok) throw new Error('PRODUCT_IMAGE_READ_FAILED');
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > 5 * 1024 * 1024) throw new Error('PRODUCT_IMAGE_TOO_LARGE');
  const contentType = mimeType?.startsWith('image/') ? mimeType : 'image/jpeg';
  const extension = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${extension}`;
  const { error } = await supabase.storage.from('shop-product-images').upload(path, bytes, { contentType, cacheControl: '3600' });
  if (error) throw error;
  return supabase.storage.from('shop-product-images').getPublicUrl(path).data.publicUrl;
}

export function updateShopPlan(plan: Pick<ShopPlan, 'id' | 'price_try' | 'allowance_try' | 'is_active'>) {
  return rpc<null>('shop_admin_update_plan', {
    p_plan_id: plan.id,
    p_price_try: plan.price_try,
    p_coin_grant_try: plan.allowance_try,
    p_is_active: plan.is_active,
  });
}

export { fetchShopMembershipCoinHistory };
export type { MembershipCoinOrder };

export function updateShopOrder(orderId: string, status: string, confirmPayment: boolean) {
  return rpc<null>('shop_admin_update_order', {
    p_order_id: orderId,
    p_status: status,
    p_confirm_payment: confirmPayment,
  });
}

export function updateShopMembership(membershipId: string, status: 'cancelled' | 'expired') {
  return rpc<null>('shop_admin_update_membership', {
    p_membership_id: membershipId,
    p_status: status,
  });
}
