import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { poopFace, type PoopCounts } from '../lib/poopFormat';
import { addPoop, undoPoop } from '../lib/poops';
import { colors, radius } from './theme';

type Props = {
  myId: string;
  partnerName: string;
  counts: PoopCounts;
  /** Optimistic update so the number moves on tap, before the server answers. */
  onChange: (c: PoopCounts) => void;
  refresh: () => Promise<void>;
};

function withMine(c: PoopCounts, mine: number): PoopCounts {
  const leader = mine === c.theirs ? 'tie' : mine > c.theirs ? 'me' : 'partner';
  return { ...c, mine, leader };
}

/** Today's 💩 race. The leader gets a crown. */
export function PoopCard({ myId, partnerName, counts, onChange, refresh }: Props) {
  const [busy, setBusy] = useState(false);

  async function run(delta: 1 | -1) {
    if (busy || (delta < 0 && counts.mine === 0)) return;
    setBusy(true);
    Haptics.impactAsync(delta > 0 ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Soft).catch(
      () => undefined,
    );
    onChange(withMine(counts, counts.mine + delta));
    try {
      if (delta > 0) await addPoop();
      else await undoPoop(myId);
    } catch {
      // offline or refused: the refresh below puts the true number back
    }
    await refresh();
    setBusy(false);
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>מרוץ הקקי של היום</Text>
      <View style={styles.row}>
        <View style={styles.side}>
          <Text style={styles.face}>{poopFace('me', counts.leader)}</Text>
          <Text style={styles.count}>{counts.mine}</Text>
          <Text style={styles.who}>אני</Text>
        </View>
        <Text style={styles.vs}>:</Text>
        <View style={styles.side}>
          <Text style={styles.face}>{poopFace('partner', counts.leader)}</Text>
          <Text style={styles.count}>{counts.theirs}</Text>
          <Text style={styles.who} numberOfLines={1}>
            {partnerName}
          </Text>
        </View>
      </View>
      <View style={styles.buttons}>
        <Pressable
          onPress={() => run(1)}
          style={({ pressed }) => [styles.add, pressed && { transform: [{ scale: 0.97 }] }]}
        >
          <Text style={styles.addText}>💩 +1</Text>
        </Pressable>
        {counts.mine > 0 && (
          <Pressable onPress={() => run(-1)} hitSlop={8} style={styles.undo}>
            <Text style={styles.undoText}>ביטול</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, gap: 12 },
  title: { fontSize: 14, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  side: { alignItems: 'center', gap: 2, flex: 1 },
  face: { fontSize: 34 },
  count: { fontSize: 30, fontWeight: '800', color: colors.ink },
  who: { fontSize: 14, color: colors.muted },
  vs: { fontSize: 28, color: colors.muted, fontWeight: '700' },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  add: {
    flex: 1,
    backgroundColor: '#8B5E3C',
    borderRadius: radius,
    paddingVertical: 12,
    alignItems: 'center',
  },
  addText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  undo: { paddingHorizontal: 8, paddingVertical: 10 },
  undoText: { color: colors.accent, fontSize: 15, fontWeight: '600' },
});
