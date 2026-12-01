import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from './theme';

export function Screen({
  children,
  scroll = true,
  transparent = false,
}: {
  children: ReactNode;
  scroll?: boolean;
  /** Let a background (e.g. our photo) show through. */
  transparent?: boolean;
}) {
  return (
    <SafeAreaView style={[styles.safe, transparent && styles.clear]}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  clear: { backgroundColor: 'transparent' },
  content: { padding: 24, gap: 16, flexGrow: 1 },
});
