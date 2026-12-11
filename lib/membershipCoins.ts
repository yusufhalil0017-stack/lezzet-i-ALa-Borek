import { customerSupabase, supabase } from './supabase';

export type MembershipCoinOrder = {
  id: string;
  membership_id: string;
  service_day: string;
  created_at: string;
  invoice_try: number;
  coins_spent: number;
  amount_due_try: number;
  items: Array<{ item_name: string; quantity: number; unit_price_try: number }>;
};

async function fetchHistory(client: typeof supabase, rpcName: string, params: Record<string, unknown>): Promise<MembershipCoinOrder[]> {
  if (!client) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await client.rpc(rpcName, params);
  if (error) throw error;
  return (Array.isArray(data) ? data : []) as MembershipCoinOrder[];
}

export const fetchCustomerCoinHistory = (customerId: string) =>
  fetchHistory(customerSupabase, 'get_customer_coin_history', { p_customer_id: customerId });

export const fetchShopMembershipCoinHistory = (membershipId: string) =>
  fetchHistory(supabase, 'shop_admin_membership_coin_history', { p_membership_id: membershipId });
