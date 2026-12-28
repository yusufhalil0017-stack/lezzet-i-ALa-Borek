import { useEffect, useState } from 'react';
import { customerSupabase } from './supabase';

const avatarPath = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/avatar$/i;
export function getAvatarPath(value: string | null | undefined): string | null {
  if (!value) return null;
  if (avatarPath.test(value)) return value;
  try {
    const url = new URL(value);
    const origin = new URL(process.env.EXPO_PUBLIC_SUPABASE_URL || '').origin;
    if (url.origin !== origin) return null;
    const prefix = '/storage/v1/object/public/customer-avatars/';
    if (!url.pathname.startsWith(prefix)) return null;
    const path = url.pathname.slice(prefix.length);
    return avatarPath.test(path) ? path : null;
  } catch { return null; }
}
export async function signAvatarUrl(value: string | null | undefined, expectedUserId?: string): Promise<string | null> {
  const path = getAvatarPath(value);
  if (!path || !customerSupabase || (expectedUserId && path !== expectedUserId + '/avatar')) return null;
  const { data, error } = await customerSupabase.storage.from('customer-avatars').createSignedUrl(path, 3600);
  return error ? null : data.signedUrl;
}
export function useCustomerAvatarUrl(value: string | null | undefined, revision?: unknown) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setSignedUrl(null);
    const refresh = () => { void signAvatarUrl(value).then(url => { if (active) setSignedUrl(url ? url + '&v=' + Date.now() : null); }).catch(() => { if (active) setSignedUrl(null); }); };
    if (value) refresh();
    const timer = value ? setInterval(refresh, 45 * 60 * 1000) : undefined;
    return () => { active = false; if (timer) clearInterval(timer); };
  }, [value, revision]);
  return signedUrl;
}
