/**
 * Preserves full JIDs (@g.us, @lid, @s.whatsapp.net) or normalizes raw phone numbers
 * into clean Indonesian/international digits (e.g. "0812-3456-7890" -> "6281234567890").
 */
export function normalizePhoneNumber(raw: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (
    trimmed.endsWith('@g.us') ||
    trimmed.endsWith('@lid') ||
    trimmed.endsWith('@s.whatsapp.net')
  ) {
    return trimmed.replace(/:\d+@/, '@');
  }
  let cleaned = trimmed.replace(/\D/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '62' + cleaned.slice(1);
  }
  return cleaned;
}

export function isGroupJid(jidOrId: string): boolean {
  return jidOrId.includes('@g.us');
}

export function isLidJid(jidOrId: string): boolean {
  return jidOrId.includes('@lid');
}

/**
 * Returns full JID format: e.g. "6281234567890@s.whatsapp.net" or preserves "@g.us" / "@lid".
 */
export function toJid(phoneOrJid: string): string {
  if (!phoneOrJid) return '';
  const clean = phoneOrJid.trim().replace(/:\d+@/, '@');
  if (
    clean.endsWith('@s.whatsapp.net') ||
    clean.endsWith('@g.us') ||
    clean.endsWith('@lid')
  ) {
    return clean;
  }
  if (clean.includes('-')) {
    return `${clean.replace(/[^0-9-]/g, '')}@g.us`;
  }
  const cleanPhone = normalizePhoneNumber(clean);
  return `${cleanPhone}@s.whatsapp.net`;
}

export function extractPhoneFromJid(jid: string): string {
  if (!jid) return '';
  const user = jid.split('@')[0] || '';
  return user.split(':')[0] || '';
}

export function formatPhoneDisplay(phoneOrJid: string): string {
  if (!phoneOrJid) return '';
  if (phoneOrJid.endsWith('@g.us')) {
    return 'Grup WhatsApp';
  }
  if (phoneOrJid.endsWith('@lid')) {
    return 'Nomor disembunyikan';
  }
  const digits = extractPhoneFromJid(phoneOrJid).replace(/\D/g, '');
  let clean = digits;
  if (clean.startsWith('0')) {
    clean = '62' + clean.slice(1);
  }
  if (clean.startsWith('62') && clean.length >= 10) {
    const part1 = clean.slice(2, 5);
    const part2 = clean.slice(5, 9);
    const part3 = clean.slice(9);
    return `+62 ${part1}-${part2}${part3 ? '-' + part3 : ''}`;
  }
  return clean ? `+${clean}` : phoneOrJid;
}

const AVATAR_COLORS = [
  '#059669',
  '#0284c7',
  '#7c3aed',
  '#db2777',
  '#d97706',
  '#0d9488',
  '#4f46e5',
  '#2563eb',
];

export function getAvatarColor(key: string): string {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = key.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index] || '#059669';
}
