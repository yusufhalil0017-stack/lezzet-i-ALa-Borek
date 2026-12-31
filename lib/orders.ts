import { customerSupabase } from './supabase';

export type OrderSubmission = {
  customerId: string;
  fulfillment: 'pickup';
  planId?: 'weekly' | 'monthly' | null;
  borrowFuture?: boolean;
  useMembershipCredit?: boolean;
  items: Array<{ productId: string; quantity: number }>;
};

export type OrderSubmissionResult = { orderId: string; amountDueAtShop: number };

export async function submitCustomerOrder(input: OrderSubmission): Promise<OrderSubmissionResult> {
  if (!customerSupabase) throw new Error('SUPABASE_NOT_CONFIGURED');

  const items = input.items.map(({ productId, quantity }) => ({ product_id: productId, quantity }));
  const rpcResponse = input.planId
    ? await customerSupabase.rpc('submit_customer_order', {
      p_customer_id: input.customerId,
      p_fulfillment: input.fulfillment,
      p_delivery_address: null,
      p_items: items,
      p_plan_id: input.planId ?? null,
      p_borrow_future: input.borrowFuture ?? true,
    })
    : input.useMembershipCredit
    ? await customerSupabase.rpc('submit_customer_subscription_order', {
      p_customer_id: input.customerId,
      p_fulfillment: input.fulfillment,
      p_delivery_address: null,
      p_items: items,
      p_borrow_future: input.borrowFuture ?? true,
    })
    : await customerSupabase.rpc('submit_customer_cash_order', {
      p_customer_id: input.customerId,
      p_fulfillment: input.fulfillment,
      p_delivery_address: null,
      p_items: items,
    });
  const { data, error } = rpcResponse;

  if (error) {
    if (error.message.includes('PRODUCT_UNAVAILABLE') || error.message.includes('no longer available')) throw new Error('PRODUCT_UNAVAILABLE');
    if (error.message.includes('An active membership already exists')) throw new Error('ACTIVE_MEMBERSHIP_EXISTS');
    if (error.message.includes('MEMBERSHIP_BALANCE_EXCEEDED')) throw new Error('MEMBERSHIP_BALANCE_EXCEEDED');
    if (error.message.includes('SUBSCRIPTION_CREDIT_EXCEEDED')) throw new Error('SUBSCRIPTION_CREDIT_EXCEEDED');
    if (error.message.includes('ACTIVE_MEMBERSHIP_REQUIRED')) throw new Error('ACTIVE_MEMBERSHIP_REQUIRED');
    throw error;
  }
  const result = data as { order_id?: unknown; amount_due_try?: unknown } | null;
  if (!result || typeof result.order_id !== 'string') throw new Error('ORDER_ID_MISSING');
  return { orderId: result.order_id, amountDueAtShop: Number(result.amount_due_try ?? 0) };
}
