import { customerSupabase } from './supabase';

export type CustomerMembership = {
  planId: 'weekly' | 'monthly';
  status: 'active' | 'pending';
  endsAt: string | null;
  remainingCredit: number;
  creditLimit: number;
  dailyAllowance: number;
  todayRemaining: number;
  todayProductsRemaining: number;
  futureCredit: number;
  futureProductsRemaining: number;
};

export async function fetchCustomerMembership(customerId: string): Promise<CustomerMembership | null> {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');

  const { data, error } = await customerSupabase.rpc('get_customer_membership', {
    p_customer_id: customerId,
  });
  if (error) throw error;

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return {
    planId: row.plan_id as CustomerMembership['planId'],
    status: row.status as CustomerMembership['status'],
    endsAt: row.ends_at as string | null,
    remainingCredit: Number(row.remaining_credit_try),
    creditLimit: Number(row.credit_limit_try),
    dailyAllowance: Number(row.daily_allowance_try),
    todayRemaining: Number(row.today_remaining_try),
    todayProductsRemaining: Number(row.today_products_remaining),
    futureCredit: Number(row.future_credit_try),
    futureProductsRemaining: Number(row.future_products_remaining),
  };
}
