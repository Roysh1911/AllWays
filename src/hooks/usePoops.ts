import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { PoopCounts } from '../lib/poopFormat';
import { fetchPoopCounts } from '../lib/poops';
import { supabase } from '../lib/supabase';

/** Today's 💩 counts for both of us, live. */
export function usePoops(myId: string | null, partnerId: string | null) {
  const [counts, setCounts] = useState<PoopCounts>({ mine: 0, theirs: 0, leader: 'tie' });

  const refresh = useCallback(async () => {
    if (!myId) return;
    try {
      setCounts(await fetchPoopCounts(myId, partnerId));
    } catch {
      // offline: keep what we have
    }
  }, [myId, partnerId]);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    // Midnight passes while the screen is open: re-count every few minutes.
    const tick = setInterval(refresh, 5 * 60 * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(tick);
      sub.remove();
    };
  }, [refresh]);

  useEffect(() => {
    if (!myId) return;
    // Any insert/delete: just re-count (delete events carry only the row id).
    const channel = supabase
      .channel(`poops-${myId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poops' }, () => {
        refresh();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [myId, refresh]);

  return { counts, refresh, setCounts };
}
