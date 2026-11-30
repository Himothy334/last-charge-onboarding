import { createClient } from '@supabase/supabase-js';

function makeClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

let client: ReturnType<typeof makeClient> | undefined;

function getClient() {
  return (client ??= makeClient());
}

export const supabaseAdmin = {
  get from() {
    const db = getClient();
    return db.from.bind(db) as typeof db.from;
  },
  get storage() { return getClient().storage; },
};

export const STATEMENTS_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'statements';
