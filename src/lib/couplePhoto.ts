// "Our photo" at the top of the home screen. Each of us picks our own, and it
// stays on this phone only (never uploaded).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { fitWithin } from './statusFormat';

const KEY = 'couplePhoto.v1';
const WIDGET_KEY = 'widgetPhoto.v1';

/** The widget runs in its own process: it can only read files in the App Group folder. */
function widgetsDirectory(): string {
  if (Platform.OS !== 'ios') return '';
  try {
    // Lazy require: expo-widgets is iOS-only native code.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('expo-widgets') as { widgetsDirectory?: string }).widgetsDirectory ?? '';
  } catch {
    return '';
  }
}

async function readExisting(key: string): Promise<string | null> {
  try {
    const uri = await AsyncStorage.getItem(key);
    if (!uri) return null;
    return new File(uri).exists ? uri : null;
  } catch {
    return null;
  }
}

function tryDelete(uri: string | null) {
  if (!uri) return;
  try {
    new File(uri).delete();
  } catch {
    // already gone
  }
}

/** The small copy the widget shows, or '' when there is none. */
export async function getWidgetPhoto(): Promise<string> {
  return (await readExisting(WIDGET_KEY)) ?? '';
}

/**
 * Put a small copy of `src` where the widget can read it (or remove it when src is null).
 * Small on purpose: widgets get very little memory. Returns the widget copy's uri or ''.
 */
export async function syncWidgetPhoto(src: string | null): Promise<string> {
  const old = await readExisting(WIDGET_KEY);
  const dir = widgetsDirectory();
  if (!src || !dir) {
    tryDelete(old);
    await AsyncStorage.removeItem(WIDGET_KEY);
    return '';
  }
  const ctx = ImageManipulator.manipulate(src);
  ctx.resize({ width: 700 });
  const saved = await (await ctx.renderAsync()).saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
  const dest = new File(dir, `widget-bg-${Date.now()}.jpg`);
  await new File(saved.uri).copy(dest);
  await AsyncStorage.setItem(WIDGET_KEY, dest.uri);
  if (old !== dest.uri) tryDelete(old);
  return dest.uri;
}

/** For photos picked before the widget could show them: make the widget copy once. */
export async function ensureWidgetPhoto(): Promise<string> {
  const existing = await getWidgetPhoto();
  if (existing) return existing;
  const photo = await getCouplePhoto();
  return photo ? syncWidgetPhoto(photo).catch(() => '') : '';
}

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
  tryDelete(old);
  await syncWidgetPhoto(dest.uri).catch(() => '');
  return dest.uri;
}

export async function removeCouplePhoto(): Promise<void> {
  const old = await getCouplePhoto();
  await AsyncStorage.removeItem(KEY);
  tryDelete(old);
  await syncWidgetPhoto(null).catch(() => '');
}
