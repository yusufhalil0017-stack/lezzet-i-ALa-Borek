import { supabase } from './supabase';

export type MembershipPlan = {
  id: 'weekly' | 'monthly';
  tr: string;
  ar: string;
  en: string;
  price: number;
  dailyAllowance: number;
  totalAllowance: number;
};

export async function fetchMembershipPlans(): Promise<MembershipPlan[]> {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await supabase
    .from('subscription_plans')
    .select('id,name_tr,name_ar,name_en,price_try,daily_allowance_try,allowance_try')
    .eq('is_active', true)
    .eq('includes_menu_items', true);
  if (error) throw error;
  return (data ?? []).flatMap((row) => {
    if (row.id !== 'weekly' && row.id !== 'monthly') return [];
    return [{
      id: row.id,
      tr: row.name_tr,
      ar: row.name_ar,
      en: row.name_en,
      price: Number(row.price_try),
      dailyAllowance: Number(row.daily_allowance_try),
      totalAllowance: Number(row.allowance_try),
    }];
  });
}
