import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { getCouplePhoto } from '../lib/couplePhoto';

/** "Our photo" on this phone, re-read whenever the screen comes into view. */
export function useCouplePhoto(): string | null {
  const [uri, setUri] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getCouplePhoto().then((u) => alive && setUri(u));
      return () => {
        alive = false;
      };
    }, []),
  );
  return uri;
}
