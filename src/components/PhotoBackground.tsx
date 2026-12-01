import type { ReactNode } from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';
import { useCouplePhoto } from '../hooks/useCouplePhoto';
import { colors } from './theme';

/**
 * Full-screen "our photo" behind a screen, with a light veil in the app's
 * background colour so text and the compass stay readable on any photo.
 * Without a photo it is just the plain background.
 */
export function PhotoBackground({ children }: { children: ReactNode }) {
  const uri = useCouplePhoto();
  if (!uri) return <View style={styles.plain}>{children}</View>;
  return (
    <ImageBackground source={{ uri }} style={styles.fill} resizeMode="cover">
      <View style={styles.veil} pointerEvents="none" />
      {children}
    </ImageBackground>
  );
}

export const PHOTO_VEIL = 'rgba(251,247,242,0.62)'; // colors.bg at 62%

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  plain: { flex: 1, backgroundColor: colors.bg },
  veil: { ...StyleSheet.absoluteFill, backgroundColor: PHOTO_VEIL },
});
