export interface MessageMedia {
  image?: string | null;
  video?: string | null;
  document?: string | null;
  audio?: string | null;
  sticker?: string | null;
  filename?: string;
  mimetype?: string;
}

export interface MessageQuote {
  id: string;
  fromMe: boolean;
  sender?: string;
  preview: string;
}

export interface Message {
  id: string;
  chatId: string;
  fromMe: boolean;
  senderName?: string;
  senderPhone?: string;
  text: string;
  timestamp: number;
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
  type?: string;
  revoked?: boolean;
  media?: MessageMedia;
  quoted?: MessageQuote;
}

export interface Chat {
  id: string; // JID e.g. 628123456789@s.whatsapp.net or 120363xxx@g.us
  phone: string;
  name: string;
  isGroup?: boolean;
  pinned?: boolean;
  archived?: boolean;
  muted?: boolean;
  lastMessage: string;
  lastMessageFromMe?: boolean;
  lastTimestamp: number;
  unreadCount: number;
  avatarColor?: string;
}

export interface AppSettings {
  gatewayUrl: string;
  apiKey: string;
  sessionId: string;
  smeeChannel: string;
  enableSound: boolean;
  theme?: 'light' | 'dark';
  pinHash?: string | null;
  autoLockMinutes?: number;
}

export interface GroupParticipant {
  id: string;
  jid?: string;
  phone?: string;
  name?: string;
  admin?: 'admin' | 'superadmin' | null;
}

export interface GroupInfo {
  id: string;
  jid: string;
  subject: string;
  desc?: string;
  creation?: number;
  participantsCount?: number;
  size?: number;
  participants?: GroupParticipant[];
}

export interface AccountCheckInfo {
  active: boolean;
  keyName?: string;
  plan?: string;
  remainingMessages?: number;
  maxDevices?: number;
  user?: {
    name?: string;
    email?: string;
  };
}
