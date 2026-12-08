import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { emptyNutritionFacts, normalizeNutritionFacts, type NutritionFacts } from './nutrition';

export type ShopOrder = {
  id: string;
  created_at: string;
  status: string;
  fulfillment: 'pickup' | 'delivery';
  delivery_address: string | null;
  subtotal_try: number;
  amount_due_try: number;
  shop_payment_confirmed_at: string | null;
  customer: { full_name: string; email: string | null; phone: string | null };
  items: Array<{ item_name: string; quantity: number; unit_price_try: number; covered_by_membership: boolean }>;
  membership: { id: string; plan_id: string; status: string; ends_at: string | null } | null;
};

export type ShopProduct = {
  id: string; name_tr: string; name_ar: string; name_en: string;
  category: 'bakery' | 'dessert' | 'drinks'; price_try: number; is_active: boolean;
  nutrition_facts: NutritionFacts; nutrition_basis: string | null;
};

export type ShopPlan = {
  id: 'weekly' | 'monthly'; name_tr: string; name_ar: string; name_en: string;
  price_try: number; daily_allowance_try: number; allowance_try: number; is_active: boolean;
};

export type ShopMembership = {
  id: string; plan_id: 'weekly' | 'monthly'; status: string; starts_at: string | null;
  ends_at: string | null; created_at: string;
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
  return data.user;
}

export async function signOutShopAdmin() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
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
  });
}

export function updateShopPlan(plan: Pick<ShopPlan, 'id' | 'price_try' | 'daily_allowance_try' | 'is_active'>) {
  return rpc<null>('shop_admin_update_plan', {
    p_plan_id: plan.id,
    p_price_try: plan.price_try,
    p_daily_allowance_try: plan.daily_allowance_try,
    p_is_active: plan.is_active,
  });
}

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
