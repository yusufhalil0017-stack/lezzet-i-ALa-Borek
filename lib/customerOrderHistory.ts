import { customerSupabase } from './supabase';

export type CustomerOrderHistoryItem = {
  id: string;
  created_at: string;
  status: string;
  fulfillment: 'pickup' | 'delivery';
  delivery_address: string | null;
  subtotal_try: number;
  amount_due_try: number;
  payment_method: 'cash' | 'subscription';
  membership_coins_spent: number;
  shop_payment_confirmed_at: string | null;
  payment_confirmed_by_email: string | null;
  shop_last_handled_at: string | null;
  handled_by_email: string | null;
  items: Array<{ item_name: string; quantity: number; unit_price_try: number; covered_by_membership: boolean }>;
};

export async function fetchCustomerOrderHistory(): Promise<CustomerOrderHistoryItem[]> {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await customerSupabase.rpc('get_customer_order_history');
  if (error) throw error;
  return (Array.isArray(data) ? data : []) as CustomerOrderHistoryItem[];
}
