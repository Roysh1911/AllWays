import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../components/Button';
import { PhotoBackground } from '../components/PhotoBackground';
import { Screen } from '../components/Screen';
import { colors, radius } from '../components/theme';
import { getCouplePhoto, pickCouplePhoto, removeCouplePhoto } from '../lib/couplePhoto';
import { EMOJI_CHOICES, pingMessage } from '../lib/partnerLook';
import { getMyProfile, getProfile, updateMyProfile, type Profile } from '../lib/supabase';

type Gender = 'm' | 'f' | null;

export default function Settings() {
  const [me, setMe] = useState<Profile | null>(null);
  const [partner, setPartner] = useState<Profile | null>(null);
  const [nickname, setNickname] = useState('');
  const [emoji, setEmoji] = useState('❤️');
  const [gender, setGender] = useState<Gender>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const m = await getMyProfile().catch(() => null);
      setMe(m);
      setNickname(m?.partner_nickname ?? '');
      setEmoji(m?.partner_emoji ?? '❤️');
      setGender(m?.partner_gender ?? null);
      if (m?.partner_id) setPartner(await getProfile(m.partner_id).catch(() => null));
      setPhoto(await getCouplePhoto());
    })();
  }, []);

  const partnerName = partner?.name ?? 'בן/בת הזוג';
  // What I'll see when my partner pings me, with the choices on screen.
  const preview = pingMessage(
    {
      partner_nickname: nickname,
      partner_emoji: emoji,
      partner_gender: gender,
    },
    partner,
    partnerName,
  );

  async function choosePhoto() {
    setError(null);
    try {
      const uri = await pickCouplePhoto();
      if (uri) setPhoto(uri);
    } catch (e) {
      setError(
        e instanceof Error && e.message === 'no-permission'
          ? 'אין הרשאה לתמונות. אפשר לאשר בהגדרות.'
          : 'לא הצלחתי לשמור את התמונה.',
      );
    }
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await updateMyProfile({
        partner_nickname: nickname.trim() || null,
        partner_emoji: emoji.trim() || null,
        partner_gender: gender,
      });
      router.back();
    } catch {
      setError('השמירה לא הצליחה. כנראה אין חיבור, אפשר לנסות שוב.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <PhotoBackground>
      <Screen transparent>
        <View style={styles.header}>
          <Text style={styles.title}>איך אני רואה את {partnerName}</Text>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.close}>ביטול</Text>
          </Pressable>
        </View>

        <Text style={styles.label}>כינוי</Text>
        <TextInput
          value={nickname}
          onChangeText={setNickname}
          placeholder={partnerName}
          placeholderTextColor={colors.muted}
          maxLength={30}
          style={styles.input}
        />

        <Text style={styles.label}>האימוג׳י במצפן ובהתראות</Text>
        <View style={styles.chips}>
          {EMOJI_CHOICES.map((e) => (
            <Pressable key={e} onPress={() => setEmoji(e)} style={[styles.chip, emoji === e && styles.chipOn]}>
              <Text style={styles.chipEmoji}>{e}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          value={EMOJI_CHOICES.includes(emoji) ? '' : emoji}
          onChangeText={(t) => setEmoji(t || '❤️')}
          placeholder="או אימוג׳י אחר"
          placeholderTextColor={colors.muted}
          maxLength={16}
          style={styles.input}
        />

        <Text style={styles.label}>{partnerName} הוא/היא</Text>
        <View style={styles.row}>
          {(
            [
              ['m', 'הוא'],
              ['f', 'היא'],
              [null, 'לא משנה'],
            ] as [Gender, string][]
          ).map(([g, label]) => (
            <Pressable
              key={label}
              onPress={() => setGender(g)}
              style={[styles.chip, styles.flex, gender === g && styles.chipOn]}
            >
              <Text style={[styles.chipText, gender === g && styles.chipTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.preview}>
          <Text style={styles.previewLabel}>כך תיראה ההתראה כש{partnerName} חושב/ת עלייך:</Text>
          <Text style={styles.previewTitle}>{preview.title}</Text>
          <Text style={styles.previewBody}>{preview.body}</Text>
        </View>

        <Text style={styles.label}>התמונה שלנו: רקע האפליקציה (רק בטלפון הזה)</Text>
        {photo && <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />}
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button title={photo ? 'החלפת תמונה' : '🖼️ בחירה מהגלריה'} variant="secondary" onPress={choosePhoto} />
          </View>
          {photo && (
            <View style={styles.flex}>
              <Button
                title="הסרה"
                variant="secondary"
                onPress={async () => {
                  await removeCouplePhoto();
                  setPhoto(null);
                }}
              />
            </View>
          )}
        </View>

        {error && <Text style={styles.error}>{error}</Text>}
        <Button title="שמירה" onPress={save} disabled={!me} busy={busy} />
      </Screen>
    </PhotoBackground>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink, flexShrink: 1 },
  close: { fontSize: 16, color: colors.accent, fontWeight: '600' },
  label: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: -8,
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    fontSize: 17,
    color: colors.ink,
    textAlign: 'right',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
  },
  chipOn: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  chipEmoji: { fontSize: 24 },
  chipText: { fontSize: 15, color: colors.ink },
  chipTextOn: { color: colors.accent, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  preview: {
    backgroundColor: colors.card,
    borderRadius: radius,
    padding: 16,
    gap: 4,
  },
  previewLabel: { fontSize: 13, color: colors.muted },
  previewTitle: { fontSize: 17, fontWeight: '700', color: colors.ink },
  previewBody: { fontSize: 15, color: colors.ink },
  photo: { width: '100%', height: 150, borderRadius: radius },
  error: { color: colors.accent, fontSize: 15, textAlign: 'center' },
});
