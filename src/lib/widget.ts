// Pushes fresh data to the home-screen widget. Never throws: a widget problem
// must not break location tracking or the home screen.
import { Platform } from 'react-native';
import PartnerWidget from '../widgets/PartnerWidget';
import { lastStoredPoint } from './points';
import { getWidgetPhoto } from './couplePhoto';
import { partnerLook } from './partnerLook';
import { fetchPoopCounts } from './poops';
import { getMyProfile, getProfile, latestLocation } from './supabase';
import { plistSafe, widgetKey, widgetProps, type PartnerWidgetProps, type WidgetInput } from './widgetProps';

let lastKey: string | null = null;

export function pushWidget(input: WidgetInput): void {
  if (Platform.OS !== 'ios') return;
  try {
    const props: PartnerWidgetProps = plistSafe(widgetProps(input));
    const key = widgetKey(props);
    if (key === lastKey) return;
    PartnerWidget.updateSnapshot(props);
    lastKey = key;
  } catch {
    // widget extension missing or storage unavailable: ignore
  }
}

/** Background path: fetch the partner's latest state and refresh the widget. */
export async function refreshWidgetFromServer(): Promise<void> {
  if (Platform.OS !== 'ios') return;
  try {
    const me = await getMyProfile();
    if (!me?.partner_id) return;
    const [partner, loc, mine, poops, photo] = await Promise.all([
      getProfile(me.partner_id),
      latestLocation(me.partner_id),
      lastStoredPoint(),
      fetchPoopCounts(me.id, me.partner_id).catch(() => null),
      getWidgetPhoto().catch(() => ''),
    ]);
    const look = partnerLook(me, partner?.name ?? null);
    pushWidget({
      partnerName: look.name || null,
      partnerEmoji: look.emoji,
      paused: !!partner?.sharing_paused,
      me: mine,
      partner: loc,
      partnerLastSeen: partner?.last_seen ?? null,
      poops,
      photo,
    });
  } catch {
    // offline in the background: keep what the widget already shows
  }
}
