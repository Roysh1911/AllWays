import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { approachAngle } from '../lib/geo';

export type Heading = {
  /** Smoothed, unbounded (for continuous animation). */
  degrees: number;
  /** 0-3, 3 = best. */
  accuracy: number;
  /** Latest raw readings, for the diagnostics panel. -1 = unavailable. */
  rawTrue: number;
  rawMag: number;
} | null;

/** Device heading from true north, smoothed so the needle doesn't jitter. */
export function useHeading(): Heading {
  const [heading, setHeading] = useState<Heading>(null);
  const smooth = useRef<number | null>(null);

  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;

    Location.watchHeadingAsync((h) => {
      const raw = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
      smooth.current = smooth.current === null ? raw : approachAngle(smooth.current, raw, 0.25);
      setHeading({ degrees: smooth.current, accuracy: h.accuracy, rawTrue: h.trueHeading, rawMag: h.magHeading });
    })
      .then((s) => {
        if (cancelled) s.remove();
        else sub = s;
      })
      .catch(() => setHeading(null));

    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, []);

  return heading;
}
