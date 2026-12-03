import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://uqincxdvrfkkvszkplxs.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_jSF5FuHQMGAg6G8UYEMTtg_NdAP22OS';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    flowType: 'pkce',
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 4,
    },
  },
});
