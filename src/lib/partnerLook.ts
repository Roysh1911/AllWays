// How I see my partner, and the words the partner's phone uses when pinging me.
// Pure, so it runs in unit tests.

export type LookFields = {
  partner_nickname?: string | null;
  partner_emoji?: string | null;
  partner_gender?: 'm' | 'f' | string | null;
};

export const DEFAULT_EMOJI = '❤️';

export const EMOJI_CHOICES = ['❤️', '🥑', '🌻', '🐻', '⭐', '🌙', '🍓', '🦋', '☀️', '🐼'];

export type PartnerLook = { name: string; emoji: string; isHeart: boolean };

/** What my screen shows for my partner: my nickname for them, or their own name. */
export function partnerLook(me: LookFields | null, partnerName: string | null): PartnerLook {
  const emoji = me?.partner_emoji?.trim() || DEFAULT_EMOJI;
  return {
    name: me?.partner_nickname?.trim() || partnerName || '',
    emoji,
    isHeart: emoji === DEFAULT_EMOJI,
  };
}

function thinks(gender: LookFields['partner_gender']): string {
  return gender === 'm' ? 'חושב' : gender === 'f' ? 'חושבת' : 'חושב/ת';
}

function aboutYou(gender: LookFields['partner_gender']): string {
  return gender === 'm' ? 'עליך' : 'עלייך';
}

/**
 * Push text for a ping, written in the recipient's words.
 * `recipient` holds how the recipient sees the sender (nickname, emoji, sender's gender);
 * `sender` holds how the sender sees the recipient (only the recipient's gender is used).
 */
export function pingMessage(
  recipient: LookFields | null,
  sender: LookFields | null,
  senderName: string,
): { title: string; body: string } {
  const emoji = recipient?.partner_emoji?.trim() || DEFAULT_EMOJI;
  const name = recipient?.partner_nickname?.trim() || senderName;
  return {
    title: `${emoji} ${name}`.trim(),
    body: `${thinks(recipient?.partner_gender)} ${aboutYou(sender?.partner_gender)}`,
  };
}
