// "Our photo" at the top of the home screen. Each of us picks our own, and it
// stays on this phone only (never uploaded).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { fitWithin } from './statusFormat';

const KEY = 'couplePhoto.v1';

export async function getCouplePhoto(): Promise<string | null> {
  try {
    const uri = await AsyncStorage.getItem(KEY);
    if (!uri) return null;
    return new File(uri).exists ? uri : null;
  } catch {
    return null;
  }
}

/** Pick from the library, shrink, keep a private copy. Returns the new uri, or null if cancelled. */
export async function pickCouplePhoto(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('no-permission');
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 1 });
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];

  const ctx = ImageManipulator.manipulate(a.uri);
  const size = fitWithin(a.width, a.height, 1400);
  if (size) ctx.resize(size);
  const saved = await (await ctx.renderAsync()).saveAsync({ compress: 0.8, format: SaveFormat.JPEG });

  // New name each time so <Image> doesn't show a cached old photo.
  const dest = new File(Paths.document, `couple-${Date.now()}.jpg`);
  await new File(saved.uri).copy(dest);

  const old = await getCouplePhoto();
  await AsyncStorage.setItem(KEY, dest.uri);
  if (old) {
    try {
      new File(old).delete();
    } catch {
      // already gone
    }
  }
  return dest.uri;
}

export async function removeCouplePhoto(): Promise<void> {
  const old = await getCouplePhoto();
  await AsyncStorage.removeItem(KEY);
  if (old) {
    try {
      new File(old).delete();
    } catch {
      // already gone
    }
  }
}
