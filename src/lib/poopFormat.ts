// Poop counter logic 💩. Pure, so it runs in unit tests.

export type PoopRow = { user_id: string; local_day: string; tz_offset_min: number; created_at: string };

/** Calendar day (YYYY-MM-DD) at `at` for someone whose clock is `offsetMin` ahead of UTC. */
export function dayAt(at: number, offsetMin: number): string {
  return new Date(at + offsetMin * 60_000).toISOString().slice(0, 10);
}

/** This device's offset from UTC in minutes (Israel in winter: 120). */
export function myOffsetMin(at: number = Date.now()): number {
  return -new Date(at).getTimezoneOffset();
}

export type PoopCounts = { mine: number; theirs: number; leader: 'me' | 'partner' | 'tie' };

/**
 * Today's counts for both of us. Each side's "today" is their own calendar day:
 * mine from this device's clock, the partner's from the UTC offset of their
 * latest tap (they may be several time zones away).
 */
export function poopCounts(rows: PoopRow[], myId: string, partnerId: string | null, now: number, myOffset: number): PoopCounts {
  const myDay = dayAt(now, myOffset);
  const mine = rows.filter((r) => r.user_id === myId && r.local_day === myDay).length;

  let theirs = 0;
  if (partnerId) {
    const theirRows = rows.filter((r) => r.user_id === partnerId);
    const latest = theirRows.reduce<PoopRow | null>((a, r) => (!a || r.created_at > a.created_at ? r : a), null);
    if (latest) {
      const theirDay = dayAt(now, latest.tz_offset_min);
      theirs = theirRows.filter((r) => r.local_day === theirDay).length;
    }
  }

  const leader = mine === theirs ? 'tie' : mine > theirs ? 'me' : 'partner';
  return { mine, theirs, leader };
}

/** The leader's poop gets a crown and a big smile; the other one sweats a little. */
export function poopFace(side: 'me' | 'partner', leader: PoopCounts['leader']): string {
  if (leader === 'tie') return '💩';
  return leader === side ? '💩👑' : '💩😅';
}
