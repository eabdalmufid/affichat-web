import type { Message, MessageMedia } from '../types';
import { extractPhoneFromJid, isGroupJid, toJid } from '../utils/phone';

export interface ParsedWebhookMessage {
  chatId: string;
  senderPhone: string;
  senderName: string;
  isGroup: boolean;
  message: Message;
  sessionId?: string;
}

export type WebhookStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export class WebhookReceiver {
  private eventSource: EventSource | null = null;
  private channelUrl: string = '';
  private onMessageCallback: ((msg: ParsedWebhookMessage) => void) | null = null;
  private onStatusCallback: ((status: WebhookStatus) => void) | null = null;
  private onSessionStatusCallback: ((status: string, sessionId?: string) => void) | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    channelUrl: string,
    onMessage: (msg: ParsedWebhookMessage) => void,
    onStatus: (status: WebhookStatus) => void,
    onSessionStatus?: (status: string, sessionId?: string) => void
  ) {
    this.channelUrl = channelUrl.trim();
    this.onMessageCallback = onMessage;
    this.onStatusCallback = onStatus;
    this.onSessionStatusCallback = onSessionStatus || null;
  }

  public connect(): void {
    if (!this.channelUrl) {
      this.onStatusCallback?.('disconnected');
      return;
    }

    if (!this.channelUrl.startsWith('http://') && !this.channelUrl.startsWith('https://')) {
      this.onStatusCallback?.('error');
      return;
    }

    this.disconnect();
    this.onStatusCallback?.('connecting');

    try {
      this.eventSource = new EventSource(this.channelUrl);

      this.eventSource.onopen = () => {
        this.onStatusCallback?.('connected');
      };

      this.eventSource.onmessage = (event) => {
        if (!event.data || event.data === '{}') return;
        try {
          const raw = JSON.parse(event.data);
          this.handleIncomingPayload(raw);
        } catch (err) {
          console.warn('[Webhook] Failed to parse event data:', err);
        }
      };

      this.eventSource.onerror = () => {
        this.onStatusCallback?.('error');
        if (this.eventSource?.readyState === EventSource.CLOSED) {
          this.reconnectTimer = setTimeout(() => this.connect(), 5000);
        }
      };
    } catch (err) {
      console.error('[Webhook] Connection exception:', err);
      this.onStatusCallback?.('error');
    }
  }

  public disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }

  private normalizeMedia(rawMedia: any): MessageMedia | undefined {
    if (!rawMedia || typeof rawMedia !== 'object') return undefined;

    // AffiChat v2 webhook shape: { type: "image" | "video" | "document" | "audio", file: "...", url: "/media/..." }
    if (rawMedia.type && (rawMedia.url || rawMedia.file)) {
      const target = rawMedia.url || rawMedia.file;
      if (rawMedia.type === 'image') return { image: target, filename: rawMedia.file };
      if (rawMedia.type === 'video') return { video: target, filename: rawMedia.file };
      if (rawMedia.type === 'audio') return { audio: target, filename: rawMedia.file };
      if (rawMedia.type === 'sticker') return { sticker: target, filename: rawMedia.file };
      return { document: target, filename: rawMedia.file };
    }

    // Legacy shape: { image?, video?, document?, audio?, sticker? }
    if (rawMedia.image || rawMedia.video || rawMedia.document || rawMedia.audio || rawMedia.sticker) {
      return {
        image: rawMedia.image || null,
        video: rawMedia.video || null,
        document: rawMedia.document || null,
        audio: rawMedia.audio || null,
        sticker: rawMedia.sticker || null,
        filename: rawMedia.filename || rawMedia.file,
      };
    }

    return undefined;
  }

  private handleIncomingPayload(rawEvent: any): void {
    let payload = rawEvent.body !== undefined ? rawEvent.body : rawEvent;
    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload);
      } catch {
        return;
      }
    }
    if (!payload || typeof payload !== 'object') return;

    const headerSession =
      rawEvent.headers?.['x-affichat-session'] ||
      rawEvent.headers?.['X-AffiChat-Session'] ||
      rawEvent.headers?.['x-session-id'] ||
      '';
    const detectedSession =
      headerSession ||
      payload.sessionId ||
      payload.session ||
      payload.data?.sessionId ||
      '';

    // Handle session status events cleanly
    if (payload.event === 'session.status' && payload.data?.status) {
      this.onSessionStatusCallback?.(String(payload.data.status), detectedSession || undefined);
      return;
    }

    if (payload.event === 'webhook.test') {
      return;
    }

    let rawChat = '';
    let rawSender = '';
    let text = '';
    let pushName = '';
    let msgId = '';
    let fromMe = false;
    let msgType = 'text';
    let timestamp = Date.now();
    let mediaObj: MessageMedia | undefined;

    if (payload.data && typeof payload.data === 'object') {
      const d = payload.data;
      // Prefer @s.whatsapp.net alt JID over @lid for clean chat matching
      const rawChatCandidate = d.chat || d.from || d.key?.remoteJid || '';
      const rawChatAlt = d.chat_alt || d.from_alt || '';
      rawChat =
        rawChatCandidate.endsWith('@lid') && rawChatAlt.endsWith('@s.whatsapp.net')
          ? rawChatAlt
          : rawChatCandidate;

      const rawSenderCandidate = d.from || d.sender || rawChat;
      const rawSenderAlt = d.from_alt || '';
      rawSender =
        rawSenderCandidate.endsWith('@lid') && rawSenderAlt.endsWith('@s.whatsapp.net')
          ? rawSenderAlt
          : rawSenderCandidate;

      text = d.text || d.message || '';
      pushName = d.push_name || d.pushName || '';
      msgId = d.id || d.key?.id || `msg_${Date.now()}`;
      fromMe = Boolean(d.from_me ?? d.key?.fromMe ?? (payload.event === 'message.sent'));
      msgType = d.type || 'text';
      if (d.timestamp) {
        const tsNum = Number(d.timestamp);
        timestamp = tsNum > 1e12 ? tsNum : tsNum * 1000;
      }
      mediaObj = this.normalizeMedia(d.media);
    } else if (payload.from) {
      rawChat =
        String(payload.from).endsWith('@lid') && String(payload.from_alt || '').endsWith('@s.whatsapp.net')
          ? payload.from_alt
          : payload.from;
      rawSender = rawChat;
      text = payload.message || payload.text || '';
      pushName = payload.pushName || payload.push_name || payload.name || '';
      msgId = payload.id || `msg_${Date.now()}`;
      fromMe = Boolean(payload.fromMe ?? payload.from_me);
      if (payload.timestamp) {
        const tsNum = Number(payload.timestamp);
        timestamp = tsNum > 1e12 ? tsNum : tsNum * 1000;
      }
      mediaObj = this.normalizeMedia(payload.media);
    } else if (payload.key?.remoteJid) {
      rawChat = payload.key.remoteJid;
      rawSender = payload.key.participant || rawChat;
      text = payload.message?.conversation || payload.message?.extendedTextMessage?.text || '';
      pushName = payload.pushName || '';
      msgId = payload.key.id || `msg_${Date.now()}`;
      fromMe = Boolean(payload.key.fromMe);
      if (payload.messageTimestamp) {
        timestamp = Number(payload.messageTimestamp) * 1000;
      }
    }

    if (!rawChat) return;

    const chatId = toJid(rawChat);
    const group = isGroupJid(chatId);
    const senderPhone = extractPhoneFromJid(rawSender || chatId);

    // Ignore empty transport/protocol noise unless it's a visible message or media
    if (!text && !mediaObj && msgType === 'unknown') return;

    const fallbackText =
      mediaObj?.image
        ? '[Foto]'
        : mediaObj?.video
          ? '[Video]'
          : mediaObj?.document
            ? `[Dokumen: ${mediaObj.filename || 'Berkas'}]`
            : mediaObj?.audio
              ? '[Audio]'
              : mediaObj?.sticker
                ? '[Stiker]'
                : msgType && msgType !== 'text'
                  ? `[${msgType}]`
                  : '';

    if (!text && !fallbackText) return;

    const newMsg: Message = {
      id: msgId,
      chatId,
      fromMe,
      senderName: pushName || undefined,
      senderPhone: senderPhone || undefined,
      text: text || fallbackText,
      timestamp: Number.isNaN(timestamp) ? Date.now() : timestamp,
      status: fromMe ? 'sent' : 'read',
      type: msgType,
      media: mediaObj,
    };

    this.onMessageCallback?.({
      chatId,
      senderPhone: group ? extractPhoneFromJid(chatId) : senderPhone,
      senderName: group ? (pushName ? `${pushName}` : extractPhoneFromJid(chatId)) : pushName || senderPhone,
      isGroup: group,
      message: newMsg,
      sessionId: detectedSession || undefined,
    });
  }
}
