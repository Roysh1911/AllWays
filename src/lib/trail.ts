// Pure helpers for the route map, so they run in unit tests.
import { distanceM, type LatLng } from './geo.ts';

export type TrailPoint = LatLng & { ts: string; acc?: number | null };

/** A jump longer than this between two consecutive points is drawn dashed (flight, night bus). */
export const JUMP_M = 50_000;

export type Segment = { points: LatLng[]; jump: boolean };

/**
 * Split a time-ordered trail into solid runs and dashed jumps.
 * Each jump is its own two-point segment, so the line stays continuous.
 */
export function segments(points: LatLng[], jumpM = JUMP_M): Segment[] {
  const out: Segment[] = [];
  let run: LatLng[] = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const prev = points[i - 1];
    if (prev && distanceM(prev, p) > jumpM) {
      if (run.length > 1) out.push({ points: run, jump: false });
      out.push({ points: [prev, p], jump: true });
      run = [p];
    } else {
      run.push(p);
    }
  }
  if (run.length > 1) out.push({ points: run, jump: false });
  return out;
}

/** Keep at most `max` points, evenly spaced, always keeping the first and last. */
export function downsample<T>(points: T[], max: number): T[] {
  if (points.length <= max || max < 2) return points;
  const step = (points.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)]);
}

export type Range = 'day' | 'week' | 'all';

export const RANGES: { key: Range; label: string; ms: number | null }[] = [
  { key: 'day', label: 'יום', ms: 24 * 3600 * 1000 },
  { key: 'week', label: 'שבוע', ms: 7 * 24 * 3600 * 1000 },
  { key: 'all', label: 'הכול', ms: null },
];

/** ISO timestamp the query should start from, or null for everything. */
export function rangeStart(range: Range, now: number = Date.now()): string | null {
  const ms = RANGES.find((r) => r.key === range)?.ms ?? null;
  return ms === null ? null : new Date(now - ms).toISOString();
}

/** Fixes worse than this are network/cell guesses, not where she was. */
export const MAX_ACC_M = 150;
/** Two fixes closer than this (or than their accuracy) are the same place. */
export const SAME_PLACE_M = 60;

/**
 * Remove GPS noise from a time-ordered trail before drawing it:
 * 1. drop fixes with accuracy worse than MAX_ACC_M (unknown accuracy is kept);
 * 2. collapse a stay into one point: skip a fix that is within its own or the
 *    last kept fix's accuracy (at least SAME_PLACE_M) of the last kept fix;
 * 3. drop spikes: A → B → C where B is far from both but A and C are close,
 *    i.e. a single bad fix that "jumps out and back".
 * The newest fix is always kept, so the line ends where she is now.
 */
export function cleanTrail(points: TrailPoint[]): TrailPoint[] {
  if (points.length <= 2) return points;
  const last = points[points.length - 1];

  const accurate = points.filter((p) => p.acc == null || p.acc <= MAX_ACC_M);

  const kept: TrailPoint[] = [];
  for (const p of accurate) {
    const prev = kept[kept.length - 1];
    if (prev) {
      const radius = Math.max(SAME_PLACE_M, prev.acc ?? 0, p.acc ?? 0);
      if (distanceM(prev, p) <= radius) continue;
    }
    kept.push(p);
  }

  const out: TrailPoint[] = [];
  for (let i = 0; i < kept.length; i++) {
    const a = out[out.length - 1];
    const b = kept[i];
    const c = kept[i + 1];
    if (a && c) {
      const ab = distanceM(a, b);
      const bc = distanceM(b, c);
      const ac = distanceM(a, c);
      if (ab > 3 * SAME_PLACE_M && bc > 3 * SAME_PLACE_M && ac < 0.3 * Math.min(ab, bc)) continue;
    }
    out.push(b);
  }

  if (out[out.length - 1] !== last) out.push(last);
  return out;
}
