import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { I18nManager, Image, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Compass } from '../components/Compass';
import { LoveBurst, type LoveBurstHandle } from '../components/LoveBurst';
import { Screen } from '../components/Screen';
import { PoopCard } from '../components/PoopCard';
import { StatusCard } from '../components/StatusCard';
import { colors, radius } from '../components/theme';
import { WeatherCard } from '../components/WeatherCard';
import { useHeading } from '../hooks/useHeading';
import { useMyPosition } from '../hooks/useMyPosition';
import { usePartner } from '../hooks/usePartner';
import { usePoops } from '../hooks/usePoops';
import { useStatuses } from '../hooks/useStatuses';
import { ensureTracking, stopTracking } from '../lib/backgroundTasks';
import { STALE_AFTER_MS } from '../lib/config';
import { timeAgo } from '../lib/format';
import { bearingDeg, distanceM, formatDistance, isNearby, needleRotation, norm360 } from '../lib/geo';
import { sendPing } from '../lib/pings';
import { setPausedLocal } from '../lib/points';
import { updateMyProfile } from '../lib/supabase';
import { versionLine } from '../lib/version';
import { getCouplePhoto } from '../lib/couplePhoto';
import { partnerLook } from '../lib/partnerLook';
import { pushWidget } from '../lib/widget';

export default function Home() {
  const burst = useRef<LoveBurstHandle>(null);
  const partnerEmoji = useRef('❤️');
  // A ping arrived while the screen is open: burst with how I see my partner (e.g. 🥑).
  const onPing = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    burst.current?.fire(partnerEmoji.current);
  }, []);
  const { me, partner, partnerLocation, pings, refresh } = usePartner(onPing);
  const heading = useHeading();
  const myPos = useMyPosition();
  const [debug, setDebug] = useState(false);
  const [couplePhoto, setCouplePhoto] = useState<string | null>(null);
  const statuses = useStatuses(me?.id ?? null, partner?.id ?? null);
  const poops = usePoops(me?.id ?? null, partner?.id ?? null);
  const [now, setNow] = useState(() => Date.now());
  const [sending, setSending] = useState(false);

  // Keep "updated X ago" fresh.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const partnerPos = partnerLocation ? { lat: partnerLocation.lat, lng: partnerLocation.lng } : null;

  // "Updated" = the later of the last point and the last heartbeat.
  const lastPoint = partnerLocation ? Date.parse(partnerLocation.ts) : 0;
  const lastSeen = partner?.last_seen ? Date.parse(partner.last_seen) : 0;
  const lastUpdate = Math.max(lastPoint, lastSeen) || null;

  const stale = !lastUpdate || now - lastUpdate > STALE_AFTER_MS || !!partner?.sharing_paused;
  const bearing = myPos && partnerPos ? bearingDeg(myPos, partnerPos) : null;
  const distance = myPos && partnerPos ? distanceM(myPos, partnerPos) : null;
  const nearby = distance !== null && isNearby(distance, myPos?.acc ?? null, partnerLocation?.acc ?? null);
  const lowAccuracy = heading !== null && heading.accuracy <= 1 && !nearby;

  useEffect(() => {
    partnerEmoji.current = partnerLook(me, null).emoji;
  }, [me]);

  // Coming back from settings (or any screen): reload so a new nickname/emoji shows at once.
  useFocusEffect(
    useCallback(() => {
      refresh();
      getCouplePhoto().then(setCouplePhoto);
    }, [refresh]),
  );

  // Keep the home-screen widget in step with what this screen shows.
  useEffect(() => {
    pushWidget({
      partnerName: partnerLook(me, partner?.name ?? null).name || null,
      partnerEmoji: partnerLook(me, null).emoji,
      paused: !!partner?.sharing_paused,
      me: myPos,
      partner: partnerLocation,
      partnerLastSeen: partner?.last_seen ?? null,
      poops: poops.counts,
    });
  }, [me, partner, partnerLocation, myPos, poops.counts]);

  async function ping() {
    if (!me || !partner || sending) return;
    setSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    burst.current?.fire('❤️');
    await sendPing(me.id, partner.id);
    await refresh();
    setSending(false);
  }

  async function togglePause(paused: boolean) {
    await setPausedLocal(paused);
    await updateMyProfile({ sharing_paused: paused }).catch(() => undefined);
    if (paused) await stopTracking();
    else await ensureTracking();
    await refresh();
  }

  const look = partnerLook(me, partner?.name ?? null);
  const partnerName = look.name;

  return (
    <View style={styles.fill}>
      <Screen>
        {couplePhoto && (
          // Our photo: a soft banner above everything else. Long-press to change it.
          <Pressable onLongPress={() => router.push('/settings')} delayLongPress={500}>
            <Image source={{ uri: couplePhoto }} style={styles.couple} resizeMode="cover" />
          </Pressable>
        )}
        <View style={styles.header}>
          <Pressable onPress={() => router.push('/settings')} hitSlop={12} style={styles.gear}>
            <Text style={styles.gearText}>⚙️</Text>
          </Pressable>
          <Text style={styles.name}>{partnerName}</Text>
          <Text style={styles.sub}>
            {partner?.sharing_paused
              ? 'השיתוף מושהה'
              : partnerLocation?.place
                ? partnerLocation.place
                : 'עוד לא התקבל מיקום'}
          </Text>
          {lastUpdate && !partner?.sharing_paused && (
            <Text style={[styles.small, stale && { color: colors.accent }]}>
              עודכן {timeAgo(lastUpdate, now)}
              {stale ? ' · כנראה אין קליטה' : ''}
            </Text>
          )}
        </View>

        <View style={styles.compass}>
          {/* Long-press for the diagnostics panel. Forced LTR so RTL layout can never mirror the dial. */}
          <Pressable onLongPress={() => setDebug((d) => !d)} delayLongPress={600} style={styles.ltr}>
            <Compass
              heading={heading?.degrees ?? null}
              bearing={bearing}
              stale={stale}
              nearby={nearby}
              icon={look.emoji}
            />
          </Pressable>
          {debug && (
            <View style={styles.debug}>
              <Text style={styles.debugText}>
                {[
                  `heading ${heading ? norm360(heading.degrees).toFixed(0) : '-'}° (true ${heading?.rawTrue.toFixed(0) ?? '-'} / mag ${heading?.rawMag.toFixed(0) ?? '-'}) cal ${heading?.accuracy ?? '-'}/3`,
                  `bearing to partner ${bearing !== null ? bearing.toFixed(0) : '-'}°  needle ${bearing !== null && heading ? needleRotation(bearing, heading.degrees).toFixed(0) : '-'}°`,
                  `me ±${myPos?.acc?.toFixed(0) ?? '?'} m  ${myPos ? `${myPos.lat.toFixed(3)},${myPos.lng.toFixed(3)}` : '-'}`,
                  `partner ±${partnerLocation?.acc?.toFixed(0) ?? '?'} m  ${partnerLocation ? timeAgo(Date.parse(partnerLocation.ts), now) : '-'}`,
                  `distance ${distance !== null ? formatDistance(distance) : '-'}  rtl ${I18nManager.isRTL ? 'yes' : 'no'}`,
                ].join('\n')}
              </Text>
            </View>
          )}
          {lowAccuracy && <Text style={styles.small}>דיוק נמוך: הזז/י את הטלפון בצורת 8 כדי לכייל</Text>}
          {heading === null && <Text style={styles.small}>אין חיישן כיוון זמין. המחוג מכוון לצפון.</Text>}
        </View>

        {distance !== null &&
          (nearby ? (
            <View style={styles.nearby}>
              <Text style={styles.distance}>ממש לידך</Text>
              <Text style={styles.small}>קרובים מכדי שהמצפן יידע לאן להצביע</Text>
            </View>
          ) : (
            <Text style={styles.distance}>{formatDistance(distance)}</Text>
          ))}

        {partnerLocation && (
          <Pressable onPress={() => router.push('/map')} style={styles.mapLink}>
            <Text style={styles.mapLinkText}>🗺️ המסלול של {partnerName}</Text>
            <Text style={styles.mapLinkArrow}>›</Text>
          </Pressable>
        )}

        <StatusCard partnerName={partnerName} theirs={statuses.theirs} mine={statuses.mine} now={now} />

      {me && (
        <PoopCard
          myId={me.id}
          partnerName={partnerName}
          counts={poops.counts}
          onChange={poops.setCounts}
          refresh={poops.refresh}
        />
      )}

        <View style={styles.row}>
          <WeatherCard title="אצלך" at={myPos} />
          <WeatherCard title={`אצל ${partnerName}`} at={partnerPos} />
        </View>

        {partnerLocation?.battery != null && (
          <Text style={styles.small}>
            🔋 {Math.round(partnerLocation.battery * 100)}% אצל {partnerName}
          </Text>
        )}

        <Pressable onPress={ping} style={({ pressed }) => [styles.ping, pressed && { transform: [{ scale: 0.97 }] }]}>
          <Text style={styles.pingText}>חושב/ת עלייך ❤️</Text>
          <Text style={styles.pingCount}>
            היום: שלחת {pings.sent} · קיבלת {pings.received}
          </Text>
        </Pressable>

        <View style={styles.pause}>
          <Text style={styles.small}>השהיית שיתוף המיקום שלי</Text>
          <Switch
            value={me?.sharing_paused ?? false}
            onValueChange={togglePause}
            trackColor={{ true: colors.accent, false: colors.line }}
          />
        </View>
        <Text style={styles.version}>{versionLine()}</Text>
      </Screen>
      <LoveBurst ref={burst} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  couple: { width: '100%', height: 150, borderRadius: radius, opacity: 0.92 },
  header: { alignItems: 'center', gap: 4, marginTop: 8 },
  gear: { position: 'absolute', top: 0, end: 0, zIndex: 1 },
  gearText: { fontSize: 22 },
  name: { fontSize: 28, fontWeight: '800', color: colors.ink },
  sub: { fontSize: 17, color: colors.ink },
  small: { fontSize: 14, color: colors.muted, textAlign: 'center' },
  version: {
    fontSize: 11,
    color: colors.muted,
    textAlign: 'center',
    opacity: 0.7,
  },
  compass: { alignItems: 'center', gap: 8 },
  ltr: { direction: 'ltr' },
  debug: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 10,
    alignSelf: 'stretch',
    direction: 'ltr',
  },
  debugText: {
    fontFamily: 'Menlo',
    fontSize: 11,
    color: colors.ink,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  distance: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
  },
  nearby: { alignItems: 'center', gap: 2 },
  row: { flexDirection: 'row', gap: 12 },
  mapLink: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  mapLinkText: { fontSize: 16, fontWeight: '700', color: colors.ink },
  mapLinkArrow: { fontSize: 20, color: colors.accent },
  ping: {
    backgroundColor: colors.accent,
    borderRadius: radius,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 4,
  },
  pingText: { color: '#fff', fontSize: 22, fontWeight: '800' },
  pingCount: { color: '#fff', fontSize: 14, opacity: 0.9 },
  pause: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
});
