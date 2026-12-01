// Poop counter 💩: one row per tap, read by both of us (RLS).
import { dayAt, myOffsetMin, poopCounts, type PoopCounts, type PoopRow } from './poopFormat';
import { supabase } from './supabase';

export async function addPoop(): Promise<void> {
  const now = Date.now();
  const offset = myOffsetMin(now);
  const { error } = await supabase.from('poops').insert({ local_day: dayAt(now, offset), tz_offset_min: offset });
  if (error) throw error;
}

/** Remove my latest tap of today (for a mistaken tap). */
export async function undoPoop(myId: string): Promise<void> {
  const now = Date.now();
  const { data, error } = await supabase
    .from('poops')
    .select('id')
    .eq('user_id', myId)
    .eq('local_day', dayAt(now, myOffsetMin(now)))
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return;
  const { error: delError } = await supabase.from('poops').delete().eq('id', data.id);
  if (delError) throw delError;
}

/** Today's counts for both of us. Looks back 3 days: enough for any time-zone gap. */
export async function fetchPoopCounts(myId: string, partnerId: string | null): Promise<PoopCounts> {
  const since = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString();
  const { data, error } = await supabase
    .from('poops')
    .select('user_id,local_day,tz_offset_min,created_at')
    .gte('created_at', since)
    .limit(1000);
  if (error) throw error;
  return poopCounts((data ?? []) as PoopRow[], myId, partnerId, Date.now(), myOffsetMin());
}
