import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const rawKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

let client: SupabaseClient | null = null;
if (
  rawUrl &&
  rawKey &&
  !rawUrl.includes('YOUR_PROJECT_REF') &&
  !rawKey.includes('YOUR_SUPABASE_ANON_KEY') &&
  isValidHttpUrl(rawUrl)
) {
  try {
    client = createClient(rawUrl, rawKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  } catch (err) {
    console.error('Supabase client initialization skipped:', err);
    client = null;
  }
}

export const isSupabaseConfigured = client !== null;
export const supabase: SupabaseClient | null = client;
export const STORAGE_BUCKET = 'inspection-photos';
