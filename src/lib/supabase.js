import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

// Publishable (anon) key: safe to ship. Row-level security on the server is what protects the data.
const SB_URL = 'https://kbbrovopcmywahcljudn.supabase.co';
const ANON = 'sb_publishable_ommhdvmUlMnRJmvgCGduFQ_T85Ix9m7';

export const supabase = createClient(SB_URL, ANON, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});
