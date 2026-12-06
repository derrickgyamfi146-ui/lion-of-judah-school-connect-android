import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL =
  process.env.SUPABASE_URL?.trim() || 'https://iofpbswuowyujmgwxvds.supabase.co';

export function getPublishableKey(): string {
  return (
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.VITE_SUPABASE_ANON_KEY?.trim() ||
    ''
  );
}

export function getServiceRoleKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
}

export function getBootstrapCode(): string {
  return process.env.ADMIN_BOOTSTRAP_CODE?.trim() || '';
}

export function getMissingConfig(): string[] {
  const missing: string[] = [];
  if (!getPublishableKey()) missing.push('SUPABASE_PUBLISHABLE_KEY');
  if (!getServiceRoleKey()) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!getBootstrapCode()) missing.push('ADMIN_BOOTSTRAP_CODE');
  return missing;
}

export function createSupabaseAnonClient(): SupabaseClient | null {
  const key = getPublishableKey();
  if (!key) return null;
  return createClient(SUPABASE_URL, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function createSupabaseAdminClient(): SupabaseClient | null {
  const key = getServiceRoleKey();
  if (!key) return null;
  return createClient(SUPABASE_URL, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function checkSchemaReady(admin: SupabaseClient | null): Promise<{
  ready: boolean;
  error?: string;
}> {
  if (!admin) {
    return { ready: false, error: 'Missing Supabase service role key on server.' };
  }
  const { error } = await admin.from('school_settings').select('id').limit(1);
  if (error) {
    return { ready: false, error: error.message };
  }
  return { ready: true };
}
