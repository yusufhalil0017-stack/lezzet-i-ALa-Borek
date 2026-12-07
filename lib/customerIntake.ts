import { supabase } from './supabase';

type CustomerIntake = {
  fullName: string;
  email?: string;
  phone?: string;
};

export async function saveCustomerContact(input: CustomerIntake) {
  if (!supabase) {
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }

  const { data, error } = await supabase.rpc('capture_customer_contact', {
    p_full_name: input.fullName.trim(),
    p_email: input.email?.trim() || null,
    p_phone: input.phone?.trim() || null,
    p_consent: true,
    p_consent_version: 'v3-draft-2026-12-05',
  });

  if (error) throw error;
  if (typeof data !== 'string') throw new Error('CUSTOMER_PROFILE_ID_MISSING');
  return data;
}
