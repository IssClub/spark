// supabase.js — החיבור היחיד ל-Supabase.
// ה-publishable key ציבורי מטבעו ומוגן ב-RLS. ה-secret / service_role לעולם לא כאן.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.120.0';

export const SUPABASE_URL = 'https://cxcnppzggzhtcpgnxank.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_XUhITNOkZsHxow9AUWcnqA_KNdK8Rgn';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

/** קורא ל-RPC וזורק שגיאה אם נכשל, כדי שהמסכים יטפלו בה במקום אחד. */
export async function rpc(name, args = {}) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

/** עוטף שאילתה רגילה: מחזיר data או זורק שגיאה. */
export async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
