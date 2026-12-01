import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

export type LoveBurstHandle = { fire: (emoji: string) => void };

type Particle = { id: number; x: number; size: number; delay: number; drift: number };
type Burst = { key: number; emoji: string; particles: Particle[] };

let nextKey = 1;

/**
 * Instagram-style "like": a big emoji pops in the middle, small ones float up.
 * Sits above the screen and never takes touches. Call ref.fire('❤️').
 */
export const LoveBurst = forwardRef<LoveBurstHandle>(function LoveBurst(_props, ref) {
  const [bursts, setBursts] = useState<Burst[]>([]);

  useImperativeHandle(ref, () => ({
    fire(emoji: string) {
      const key = nextKey++;
      const particles = Array.from({ length: 9 }, (_, i) => ({
        id: i,
        x: Math.random() * 0.8 + 0.1,
        size: 22 + Math.random() * 18,
        delay: Math.random() * 350,
        drift: (Math.random() - 0.5) * 60,
      }));
      setBursts((b) => [...b.slice(-2), { key, emoji, particles }]);
      setTimeout(() => setBursts((b) => b.filter((x) => x.key !== key)), 2200);
    },
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {bursts.map((b) => (
        <BurstView key={b.key} burst={b} />
      ))}
    </View>
  );
});

function BurstView({ burst }: { burst: Burst }) {
  const { width, height } = useWindowDimensions();
  const [pop] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const anim = Animated.sequence([
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
      Animated.delay(450),
      Animated.timing(fade, { toValue: 0, duration: 450, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [pop, fade]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.center,
          { opacity: fade, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] },
        ]}
      >
        <Text style={styles.big}>{burst.emoji}</Text>
      </Animated.View>
      {burst.particles.map((p) => (
        <Floater key={p.id} p={p} emoji={burst.emoji} x={p.x * width} fromY={height * 0.62} />
      ))}
    </View>
  );
}

function Floater({ p, emoji, x, fromY }: { p: Particle; emoji: string; x: number; fromY: number }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(t, {
      toValue: 1,
      duration: 1500,
      delay: p.delay,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [t, p.delay]);
  return (
    <Animated.Text
      style={{
        position: 'absolute',
        left: x - p.size / 2,
        top: fromY,
        fontSize: p.size,
        opacity: t.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -fromY * 0.55] }) },
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
          { scale: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1.1, 0.9] }) },
        ],
      }}
    >
      {emoji}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  big: { fontSize: 140, lineHeight: 168 },
});
