import type { AccountCheckInfo, AppSettings, GroupInfo } from '../types';
import { isGroupJid, normalizePhoneNumber } from '../utils/phone';

export interface SendMessageParams {
  to: string; // phone number or JID
  text: string;
}

export interface SendMessageResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

export class GatewayApiClient {
  private static sanitizeUrl(url?: string): string {
    return (url || 'https://chat.affidev.com').trim().replace(/\/+$/, '');
  }

  private static buildHeaders(apiKey: string, withJson = false): Record<string, string> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      key: apiKey,
      Accept: 'application/json',
    };
    if (withJson) {
      headers['Content-Type'] = 'application/json';
    }
    return headers;
  }

  /**
   * Validate API Key with AffiChat gateway: GET /api/key/check
   */
  static async testConnection(
    gatewayUrl: string,
    apiKey: string
  ): Promise<{ success: boolean; message: string; data?: AccountCheckInfo }> {
    const baseUrl = this.sanitizeUrl(gatewayUrl);
    const cleanKey = (apiKey || '').trim();

    if (!cleanKey) {
      return {
        success: false,
        message: 'API Key belum diisi. Silakan salin dari menu API Key di chat.affidev.com',
      };
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const targetUrl = `${baseUrl}/api/key/check?key=${encodeURIComponent(cleanKey)}`;
      const res = await fetch(targetUrl, {
        method: 'GET',
        headers: this.buildHeaders(cleanKey),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.status === true) {
        const info = data.data as AccountCheckInfo;
        const owner = info?.user?.name || 'Aktif';
        const plan = info?.plan ? `Paket ${info.plan}` : '';
        const sisa =
          info?.remainingMessages !== undefined ? `Sisa Kuota: ${info.remainingMessages} pesan` : '';
        const details = [owner, plan, sisa].filter(Boolean).join(' • ');

        return {
          success: true,
          message: `API Key Terverifikasi (${details})`,
          data: info,
        };
      }

      return {
        success: false,
        message: data.message || `API Key tidak valid (HTTP ${res.status})`,
      };
    } catch (err: any) {
      if (err.name === 'AbortError') {
        return { success: false, message: 'Timeout: Gateway tidak merespons dalam 8 detik' };
      }
      return {
        success: false,
        message: `Gagal terhubung ke Gateway: ${err.message || 'Cek koneksi internet'}`,
      };
    }
  }

  /**
   * POST /api/send-text
   */
  static async sendTextMessage(
    settings: AppSettings,
    params: SendMessageParams
  ): Promise<SendMessageResponse> {
    const baseUrl = this.sanitizeUrl(settings.gatewayUrl);
    const apiKey = (settings.apiKey || '').trim();
    const sessionId = (settings.sessionId || '').trim();

    if (!apiKey) return { success: false, error: 'API Key belum diatur di menu Pengaturan.' };
    if (!sessionId) return { success: false, error: 'ID Sesi WhatsApp belum diatur di menu Pengaturan.' };

    const cleanTo = normalizePhoneNumber(params.to);
    if (!cleanTo) return { success: false, error: 'Nomor atau JID tujuan tidak valid' };

    try {
      const targetUrl = new URL(`${baseUrl}/api/send-text`);
      targetUrl.searchParams.set('key', apiKey);

      const res = await fetch(targetUrl.toString(), {
        method: 'POST',
        headers: this.buildHeaders(apiKey, true),
        body: JSON.stringify({
          sessionId,
          session: sessionId,
          to: cleanTo,
          text: params.text,
          is_group: isGroupJid(cleanTo),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.status === true || data.status === 'success' || data.success === true)) {
        return {
          success: true,
          messageId: data.data?.key?.id || data.data?.id || data.id || `msg_${Date.now()}`,
        };
      }
      return {
        success: false,
        error: data.message || data.error || `HTTP ${res.status}: ${res.statusText}`,
      };
    } catch (err: any) {
      return { success: false, error: `Gagal mengirim pesan: ${err.message || 'Cek koneksi'}` };
    }
  }

  /**
   * POST /api/send-image
   */
  static async sendImageMessage(
    settings: AppSettings,
    params: { to: string; image: string; caption?: string }
  ): Promise<SendMessageResponse> {
    const baseUrl = this.sanitizeUrl(settings.gatewayUrl);
    const apiKey = (settings.apiKey || '').trim();
    const sessionId = (settings.sessionId || '').trim();

    if (!apiKey) return { success: false, error: 'API Key belum diatur di menu Pengaturan.' };
    if (!sessionId) return { success: false, error: 'ID Sesi WhatsApp belum diatur di menu Pengaturan.' };

    const cleanTo = normalizePhoneNumber(params.to);
    if (!cleanTo) return { success: false, error: 'Nomor atau JID tujuan tidak valid' };

    try {
      const targetUrl = new URL(`${baseUrl}/api/send-image`);
      targetUrl.searchParams.set('key', apiKey);

      const res = await fetch(targetUrl.toString(), {
        method: 'POST',
        headers: this.buildHeaders(apiKey, true),
        body: JSON.stringify({
          sessionId,
          session: sessionId,
          to: cleanTo,
          image: params.image,
          caption: params.caption || '',
          is_group: isGroupJid(cleanTo),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.status === true || data.status === 'success' || data.success === true)) {
        return {
          success: true,
          messageId: data.data?.key?.id || data.data?.id || data.id || `msg_${Date.now()}`,
        };
      }
      return {
        success: false,
        error: data.message || data.error || `HTTP ${res.status}: ${res.statusText}`,
      };
    } catch (err: any) {
      return { success: false, error: `Gagal mengirim gambar: ${err.message || 'Cek koneksi'}` };
    }
  }

  /**
   * POST /api/send-video
   */
  static async sendVideoMessage(
    settings: AppSettings,
    params: { to: string; video: string; caption?: string }
  ): Promise<SendMessageResponse> {
    const baseUrl = this.sanitizeUrl(settings.gatewayUrl);
    const apiKey = (settings.apiKey || '').trim();
    const sessionId = (settings.sessionId || '').trim();

    if (!apiKey) return { success: false, error: 'API Key belum diatur di menu Pengaturan.' };
    if (!sessionId) return { success: false, error: 'ID Sesi WhatsApp belum diatur di menu Pengaturan.' };

    const cleanTo = normalizePhoneNumber(params.to);
    if (!cleanTo) return { success: false, error: 'Nomor atau JID tujuan tidak valid' };

    try {
      const targetUrl = new URL(`${baseUrl}/api/send-video`);
      targetUrl.searchParams.set('key', apiKey);

      const res = await fetch(targetUrl.toString(), {
        method: 'POST',
        headers: this.buildHeaders(apiKey, true),
        body: JSON.stringify({
          sessionId,
          session: sessionId,
          to: cleanTo,
          video: params.video,
          caption: params.caption || '',
          is_group: isGroupJid(cleanTo),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.status === true || data.status === 'success' || data.success === true)) {
        return {
          success: true,
          messageId: data.data?.key?.id || data.data?.id || data.id || `msg_${Date.now()}`,
        };
      }
      return {
        success: false,
        error: data.message || data.error || `HTTP ${res.status}: ${res.statusText}`,
      };
    } catch (err: any) {
      return { success: false, error: `Gagal mengirim video: ${err.message || 'Cek koneksi'}` };
    }
  }

  /**
   * POST /api/send-document
   */
  static async sendDocumentMessage(
    settings: AppSettings,
    params: { to: string; document: string; filename: string; caption?: string }
  ): Promise<SendMessageResponse> {
    const baseUrl = this.sanitizeUrl(settings.gatewayUrl);
    const apiKey = (settings.apiKey || '').trim();
    const sessionId = (settings.sessionId || '').trim();

    if (!apiKey) return { success: false, error: 'API Key belum diatur di menu Pengaturan.' };
    if (!sessionId) return { success: false, error: 'ID Sesi WhatsApp belum diatur di menu Pengaturan.' };

    const cleanTo = normalizePhoneNumber(params.to);
    if (!cleanTo) return { success: false, error: 'Nomor atau JID tujuan tidak valid' };

    try {
      const targetUrl = new URL(`${baseUrl}/api/send-document`);
      targetUrl.searchParams.set('key', apiKey);

      const res = await fetch(targetUrl.toString(), {
        method: 'POST',
        headers: this.buildHeaders(apiKey, true),
        body: JSON.stringify({
          sessionId,
          session: sessionId,
          to: cleanTo,
          document: params.document,
          filename: params.filename,
          caption: params.caption || '',
          is_group: isGroupJid(cleanTo),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.status === true || data.status === 'success' || data.success === true)) {
        return {
          success: true,
          messageId: data.data?.key?.id || data.data?.id || data.id || `msg_${Date.now()}`,
        };
      }
      return {
        success: false,
        error: data.message || data.error || `HTTP ${res.status}: ${res.statusText}`,
      };
    } catch (err: any) {
      return { success: false, error: `Gagal mengirim dokumen: ${err.message || 'Cek koneksi'}` };
    }
  }

  /**
   * POST /api/send-revoke
   */
  static async deleteMessage(
    settings: AppSettings,
    params: { to: string; messageId: string }
  ): Promise<{ success: boolean; error?: string }> {
    const baseUrl = this.sanitizeUrl(settings.gatewayUrl);
    const apiKey = (settings.apiKey || '').trim();
    const sessionId = (settings.sessionId || '').trim();

    if (!apiKey) return { success: false, error: 'API Key belum diatur di menu Pengaturan.' };
    if (!sessionId) return { success: false, error: 'ID Sesi WhatsApp belum diatur di menu Pengaturan.' };

    const cleanTo = normalizePhoneNumber(params.to);
    if (!cleanTo) return { success: false, error: 'Nomor atau JID tujuan tidak valid' };

    try {
      const targetUrl = new URL(`${baseUrl}/api/send-revoke`);
      targetUrl.searchParams.set('key', apiKey);

      const res = await fetch(targetUrl.toString(), {
        method: 'POST',
        headers: this.buildHeaders(apiKey, true),
        body: JSON.stringify({
          sessionId,
          session: sessionId,
          to: cleanTo,
          messageId: params.messageId,
          message_id: params.messageId,
          fromMe: true,
          is_group: isGroupJid(cleanTo),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.status === true || data.status === 'success' || data.success === true)) {
        return { success: true };
      }
      return {
        success: false,
        error: data.message || data.error || `HTTP ${res.status}: ${res.statusText}`,
      };
    } catch (err: any) {
      return { success: false, error: `Gagal menghapus pesan: ${err.message || 'Cek koneksi'}` };
    }
  }

  /**
   * On-demand: Check whether a phone number is registered on WhatsApp (consumes 1 quota).
   * Calls GET /api/profile?sessionId=...&phoneNumber=...
   */
  static async checkProfile(
    settings: AppSettings,
    phoneNumber: string
  ): Promise<{ success: boolean; exists?: boolean; error?: string }> {
    const baseUrl = this.sanitizeUrl(settings.gatewayUrl);
    const apiKey = (settings.apiKey || '').trim();
    const sessionId = (settings.sessionId || '').trim();

    if (!apiKey || !sessionId) {
      return { success: false, error: 'API Key dan ID Sesi wajib diatur terlebih dahulu.' };
    }

    try {
      const targetUrl = new URL(`${baseUrl}/api/profile`);
      targetUrl.searchParams.set('key', apiKey);
      targetUrl.searchParams.set('sessionId', sessionId);
      targetUrl.searchParams.set('phoneNumber', normalizePhoneNumber(phoneNumber));

      const res = await fetch(targetUrl.toString(), {
        method: 'GET',
        headers: this.buildHeaders(apiKey),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === true) {
        return { success: true, exists: Boolean(data.data?.exists) };
      }
      return { success: false, error: data.message || `HTTP ${res.status}` };
    } catch (err: any) {
      return { success: false, error: err.message || 'Gagal memeriksa nomor' };
    }
  }

  /**
   * On-demand: Fetch all joined groups for active session (consumes 1 quota).
   * Calls GET /api/groups?sessionId=...
   */
  static async getGroups(
    settings: AppSettings
  ): Promise<{ success: boolean; groups?: GroupInfo[]; error?: string }> {
    const baseUrl = this.sanitizeUrl(settings.gatewayUrl);
    const apiKey = (settings.apiKey || '').trim();
    const sessionId = (settings.sessionId || '').trim();

    if (!apiKey || !sessionId) {
      return { success: false, error: 'API Key dan ID Sesi wajib diatur terlebih dahulu.' };
    }

    try {
      const targetUrl = new URL(`${baseUrl}/api/groups`);
      targetUrl.searchParams.set('key', apiKey);
      targetUrl.searchParams.set('sessionId', sessionId);

      const res = await fetch(targetUrl.toString(), {
        method: 'GET',
        headers: this.buildHeaders(apiKey),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === true && Array.isArray(data.data)) {
        return { success: true, groups: data.data as GroupInfo[] };
      }
      return { success: false, error: data.message || `HTTP ${res.status}` };
    } catch (err: any) {
      return { success: false, error: err.message || 'Gagal memuat daftar grup' };
    }
  }

  /**
   * On-demand: Fetch single group metadata + participants (consumes 1 quota).
   * Calls GET /api/group/:jid?sessionId=...
   */
  static async getGroupInfo(
    settings: AppSettings,
    groupJid: string
  ): Promise<{ success: boolean; group?: GroupInfo; error?: string }> {
    const baseUrl = this.sanitizeUrl(settings.gatewayUrl);
    const apiKey = (settings.apiKey || '').trim();
    const sessionId = (settings.sessionId || '').trim();

    if (!apiKey || !sessionId) {
      return { success: false, error: 'API Key dan ID Sesi wajib diatur terlebih dahulu.' };
    }

    try {
      const targetUrl = new URL(`${baseUrl}/api/group/${encodeURIComponent(groupJid)}`);
      targetUrl.searchParams.set('key', apiKey);
      targetUrl.searchParams.set('sessionId', sessionId);

      const res = await fetch(targetUrl.toString(), {
        method: 'GET',
        headers: this.buildHeaders(apiKey),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === true && data.data) {
        return { success: true, group: data.data as GroupInfo };
      }
      return { success: false, error: data.message || `HTTP ${res.status}` };
    } catch (err: any) {
      return { success: false, error: err.message || 'Gagal memuat detail grup' };
    }
  }
}
