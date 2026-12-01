import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../components/theme';
import { partnerLook } from '../lib/partnerLook';
import { statusLine } from '../lib/statusFormat';
import { loadGallery, type GalleryItem } from '../lib/statuses';
import { getMyProfile, getProfile, type Profile } from '../lib/supabase';

const COLS = 3;
const GAP = 3;

export default function Gallery() {
  const { width } = useWindowDimensions();
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [me, setMe] = useState<Profile | null>(null);
  const [partnerName, setPartnerName] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [open, setOpen] = useState<GalleryItem | null>(null);
  const [sharing, setSharing] = useState(false);

  const load = useCallback(async () => {
    try {
      const m = await getMyProfile();
      setMe(m);
      const p = m?.partner_id ? await getProfile(m.partner_id).catch(() => null) : null;
      setPartnerName(partnerLook(m, p?.name ?? null).name);
      setItems(await loadGallery());
      setState('ready');
    } catch {
      setState('error');
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  async function share(item: GalleryItem) {
    if (!item.url || sharing) return;
    setSharing(true);
    try {
      // Download to cache so the share sheet offers "Save Image".
      const dest = new File(Paths.cache, `allways-${item.id}.jpg`);
      if (!dest.exists) await File.downloadFileAsync(item.url, dest);
      await Share.share({ url: dest.uri });
    } catch {
      // cancelled or offline
    } finally {
      setSharing(false);
    }
  }

  const size = (width - GAP * (COLS - 1)) / COLS;
  const who = (i: GalleryItem) => (i.user_id === me?.id ? 'אני' : partnerName);
  const when = (i: GalleryItem) =>
    new Date(i.created_at).toLocaleString('he-IL', { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.bar}>
        <Text style={styles.title}>הגלריה שלנו</Text>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.close}>סגירה</Text>
        </Pressable>
      </View>

      {state === 'loading' && <ActivityIndicator color={colors.accent} style={styles.center} />}
      {state === 'error' && <Text style={styles.note}>לא הצלחתי לטעון. כנראה אין חיבור.</Text>}
      {state === 'ready' && items.length === 0 && (
        <Text style={styles.note}>עוד אין תמונות. סטטוס עם תמונה יופיע כאן.</Text>
      )}

      <FlatList
        data={items}
        keyExtractor={(i) => String(i.id)}
        numColumns={COLS}
        columnWrapperStyle={{ gap: GAP }}
        contentContainerStyle={{ gap: GAP, paddingBottom: 40 }}
        renderItem={({ item }) => (
          <Pressable onPress={() => setOpen(item)}>
            <Image source={item.url ? { uri: item.url } : undefined} style={[styles.thumb, { width: size, height: size }]} />
          </Pressable>
        )}
      />

      <Modal visible={!!open} transparent animationType="fade" onRequestClose={() => setOpen(null)}>
        <SafeAreaView style={styles.viewer}>
          <View style={styles.viewerBar}>
            <Pressable onPress={() => setOpen(null)} hitSlop={12}>
              <Text style={styles.viewerBtn}>סגירה</Text>
            </Pressable>
            {open?.url && (
              <Pressable onPress={() => open && share(open)} hitSlop={12}>
                <Text style={styles.viewerBtn}>{sharing ? '...' : 'שיתוף / שמירה'}</Text>
              </Pressable>
            )}
          </View>
          {open?.url && <Image source={{ uri: open.url }} style={styles.full} resizeMode="contain" />}
          {open && (
            <View style={styles.caption}>
              {!!statusLine({ ...open, photo_path: null }) && (
                <Text style={styles.captionText}>{statusLine({ ...open, photo_path: null })}</Text>
              )}
              <Text style={styles.captionSub}>
                {who(open)} · {when(open)}
              </Text>
            </View>
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  title: { fontSize: 26, fontWeight: '800', color: colors.ink },
  close: { fontSize: 16, color: colors.accent, fontWeight: '600' },
  center: { marginTop: 40 },
  note: { textAlign: 'center', color: colors.muted, fontSize: 15, marginTop: 40, paddingHorizontal: 24 },
  thumb: { backgroundColor: colors.line },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' },
  viewerBar: { flexDirection: 'row', justifyContent: 'space-between', padding: 16 },
  viewerBtn: { color: '#fff', fontSize: 16, fontWeight: '600' },
  full: { flex: 1, width: '100%' },
  caption: { padding: 20, gap: 4 },
  captionText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  captionSub: { color: 'rgba(255,255,255,0.7)', fontSize: 14 },
});
