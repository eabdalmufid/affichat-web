import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronDown,
  CircleAlert,
  Clock,
  Copy,
  CornerUpLeft,
  Download,
  FileText,
  Info,
  Loader2,
  MoreVertical,
  Music,
  Paperclip,
  Pin,
  SendHorizontal,
  Trash2,
  Video as VideoIcon,
  X,
  BellOff,
  Bell,
  Archive,
  ArchiveRestore,
} from 'lucide-react';
import type { AppSettings, Chat, Message, MessageQuote } from '../types';
import { formatPhoneDisplay, isGroupJid, isLidJid } from '../utils/phone';
import { extractFilename, resolveMediaUrl } from '../utils/media';
import { ChatAvatar } from './ChatAvatar';
import { MediaImage } from './MediaImage';
import { WaText, waInline } from './WaText';
import { ChatInfoDrawer } from './ChatInfoDrawer';
import { useUi } from './ToastProvider';

interface ChatAreaProps {
  chat: Chat;
  messages: Message[];
  settings: AppSettings;
  isSending: boolean;
  onSendMessage: (text: string, quoted?: MessageQuote) => Promise<{ success: boolean; error?: string }>;
  onSendImage: (
    dataUrl: string,
    caption?: string,
    quoted?: MessageQuote
  ) => Promise<{ success: boolean; error?: string }>;
  onSendVideo: (
    dataUrl: string,
    caption?: string,
    quoted?: MessageQuote
  ) => Promise<{ success: boolean; error?: string }>;
  onSendDocument: (
    dataUrl: string,
    filename: string,
    caption?: string,
    quoted?: MessageQuote
  ) => Promise<{ success: boolean; error?: string }>;
  onDeleteMessage: (
    messageId: string,
    mode: 'forEveryone' | 'forMe'
  ) => Promise<{ success: boolean; error?: string }>;
  onBackMobile: () => void;
  onTogglePin: (chatId: string) => void;
  onToggleMute: (chatId: string) => void;
  onToggleArchive: (chatId: string) => void;
  onClearChat: (chatId: string) => void;
  onDeleteChat: (chatId: string) => void;
  onOpenDirectChat: (phoneOrJid: string, name?: string) => void;
}

interface PendingAttachment {
  kind: 'image' | 'video' | 'document';
  dataUrl: string;
  filename: string;
  size: number;
  previewUrl?: string;
}

const MAX_UPLOAD_BYTES = 16 * 1024 * 1024;

function dayStart(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function dayLabel(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const diffDays = Math.round((dayStart(now) - dayStart(d)) / 86_400_000);
  if (diffDays === 0) return 'Hari ini';
  if (diffDays === 1) return 'Kemarin';
  return d.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

function clockLabel(ts: number): string {
  return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function previewLabel(m: Message): string {
  if (m.revoked) return 'Pesan dihapus';
  if (m.text && !m.text.startsWith('[')) return m.text;
  if (m.media?.image) return '📷 Foto';
  if (m.media?.video) return '🎥 Video';
  if (m.media?.audio) return '🎤 Audio';
  if (m.media?.document) return `📄 ${m.media.filename || 'Dokumen'}`;
  if (m.media?.sticker) return 'Stiker';
  return m.text || 'Pesan';
}

const Ticks: React.FC<{ status: Message['status'] }> = ({ status }) => {
  if (status === 'read') return <CheckCheck size={14} color="var(--sky)" aria-label="Dibaca" />;
  if (status === 'delivered')
    return <CheckCheck size={14} color="var(--text-muted)" aria-label="Terkirim ke perangkat" />;
  if (status === 'sent') return <Check size={14} color="var(--text-muted)" aria-label="Terkirim" />;
  if (status === 'failed')
    return <CircleAlert size={14} color="var(--danger)" aria-label="Gagal" />;
  return <Clock size={12} color="var(--text-muted)" aria-label="Mengirim" />;
};

export const ChatArea: React.FC<ChatAreaProps> = ({
  chat,
  messages,
  settings,
  isSending,
  onSendMessage,
  onSendImage,
  onSendVideo,
  onSendDocument,
  onDeleteMessage,
  onBackMobile,
  onTogglePin,
  onToggleMute,
  onToggleArchive,
  onClearChat,
  onDeleteChat,
  onOpenDirectChat,
}) => {
  const { showToast, confirm } = useUi();

  const [text, setText] = useState('');
  const [replyDraft, setReplyDraft] = useState<Message | null>(null);
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [dragging, setDragging] = useState(false);

  const [infoOpen, setInfoOpen] = useState(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [activeMsgMenuId, setActiveMsgMenuId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const pinnedToBottomRef = useRef(true);
  const filePickerRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const headerMenuRef = useRef<HTMLDivElement>(null);

  const group = Boolean(chat.isGroup || isGroupJid(chat.id));
  const lid = isLidJid(chat.id);
  const displayName = chat.name || formatPhoneDisplay(chat.phone || chat.id);
  const phoneDisplay = formatPhoneDisplay(chat.phone || chat.id);

  const subtitle = useMemo(() => {
    if (group) return 'Grup · ketuk untuk info';
    if (lid) return 'Nomor disembunyikan (LID)';
    if (chat.name && chat.name !== phoneDisplay) return phoneDisplay;
    return `Sesi: ${settings.sessionId || 'default'}`;
  }, [group, lid, chat.name, phoneDisplay, settings.sessionId]);

  useEffect(() => {
    pinnedToBottomRef.current = true;
  }, [chat.id]);

  // Close menus on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-msg-menu="true"]')) {
        setActiveMsgMenuId(null);
      }
      if (headerMenuRef.current && !headerMenuRef.current.contains(target)) {
        setHeaderMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [text]);

  // Pin scroll to bottom when new messages arrive unless user scrolled up
  const lastMsgId = messages.at(-1)?.id;
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (el && pinnedToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [chat.id, lastMsgId, messages.length, replyDraft, attachment]);

  const scrollToBottom = (smooth = true) => {
    const el = scrollerRef.current;
    if (!el) return;
    pinnedToBottomRef.current = true;
    setShowScrollBottom(false);
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  };

  const jumpToMessage = (id: string) => {
    const el = document.getElementById(`msg-${id}`);
    if (!el) {
      showToast('Pesan yang dikutip tidak ditemukan dalam riwayat saat ini', 'info');
      return;
    }
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.remove('msg-highlight');
    void el.offsetWidth;
    el.classList.add('msg-highlight');
  };

  const attachFile = (file: File | null | undefined) => {
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      showToast(`Ukuran "${file.name}" melebihi batas 16 MB`, 'error');
      return;
    }
    const kind: PendingAttachment['kind'] = file.type.startsWith('image/')
      ? 'image'
      : file.type.startsWith('video/')
        ? 'video'
        : 'document';

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) {
        showToast('Gagal membaca berkas', 'error');
        return;
      }
      setAttachment({
        kind,
        dataUrl,
        filename: file.name || 'lampiran',
        size: file.size,
        previewUrl: kind !== 'document' ? dataUrl : undefined,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSending) return;

    const trimmed = text.trim();
    if (!trimmed && !attachment) return;

    const quoted: MessageQuote | undefined = replyDraft
      ? {
          id: replyDraft.id,
          fromMe: replyDraft.fromMe,
          sender: replyDraft.fromMe ? 'Anda' : replyDraft.senderName || displayName,
          preview: previewLabel(replyDraft),
        }
      : undefined;

    pinnedToBottomRef.current = true;

    if (attachment) {
      const currentAtt = attachment;
      setAttachment(null);
      setText('');
      setReplyDraft(null);

      let res: { success: boolean; error?: string };
      if (currentAtt.kind === 'image') {
        res = await onSendImage(currentAtt.dataUrl, trimmed, quoted);
      } else if (currentAtt.kind === 'video') {
        res = await onSendVideo(currentAtt.dataUrl, trimmed, quoted);
      } else {
        res = await onSendDocument(currentAtt.dataUrl, currentAtt.filename, trimmed, quoted);
      }

      if (!res.success) {
        showToast(res.error || 'Gagal mengirim lampiran', 'error');
      }
      return;
    }

    setText('');
    setReplyDraft(null);
    const res = await onSendMessage(trimmed, quoted);
    if (!res.success) {
      showToast(res.error || 'Gagal mengirim pesan', 'error');
    }
  };

  const handleDelete = async (m: Message) => {
    setActiveMsgMenuId(null);
    if (m.fromMe && !m.revoked && m.status !== 'failed') {
      const ok = await confirm({
        title: 'Tarik Pesan untuk Semua Orang?',
        message: 'Pesan akan ditarik dari obrolan WhatsApp penerima dan pengirim.',
        confirmText: 'Tarik Pesan',
        destructive: true,
      });
      if (!ok) return;
      const res = await onDeleteMessage(m.id, 'forEveryone');
      if (!res.success) {
        showToast(res.error || 'Gagal menarik pesan dari server', 'error');
      } else {
        showToast('Pesan berhasil ditarik', 'success');
      }
    } else {
      await onDeleteMessage(m.id, 'forMe');
      showToast('Pesan dihapus dari browser', 'info');
    }
  };

  const handleCopyMessage = async (m: Message) => {
    setActiveMsgMenuId(null);
    try {
      await navigator.clipboard.writeText(m.text);
      showToast('Teks pesan disalin', 'success');
    } catch {
      showToast('Gagal menyalin teks', 'error');
    }
  };

  const handleHeaderClear = async () => {
    setHeaderMenuOpen(false);
    const ok = await confirm({
      title: 'Kosongkan Riwayat Pesan?',
      message: `Seluruh isi pesan pada "${displayName}" di browser ini akan dihapus.`,
      confirmText: 'Kosongkan',
      destructive: true,
    });
    if (ok) {
      onClearChat(chat.id);
      showToast('Isi pesan dikosongkan', 'success');
    }
  };

  const handleHeaderDelete = async () => {
    setHeaderMenuOpen(false);
    const ok = await confirm({
      title: 'Hapus Percakapan?',
      message: `Percakapan "${displayName}" akan dihapus dari daftar Inbox di browser ini.`,
      confirmText: 'Hapus Chat',
      destructive: true,
    });
    if (ok) {
      onDeleteChat(chat.id);
      showToast('Percakapan dihapus', 'success');
    }
  };

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: 0,
        minWidth: 0,
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const dropped = e.dataTransfer.files?.[0];
        if (dropped) attachFile(dropped);
      }}
    >
      {/* Drag & Drop File Overlay matching wa-gateway */}
      {dragging && (
        <div
          style={{
            position: 'absolute',
            inset: '10px',
            zIndex: 40,
            borderRadius: '14px',
            border: '2px dashed var(--accent)',
            backgroundColor: 'var(--bg-sidebar)',
            opacity: 0.94,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '14px',
            fontWeight: 600,
            color: 'var(--accent)',
            pointerEvents: 'none',
          }}
        >
          Lepaskan file untuk melampirkan
        </div>
      )}

      {/* Header matching wa-gateway Inbox */}
      <header
        style={{
          height: '64px',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '0 10px',
          backgroundColor: 'var(--bg-header)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <button
          type="button"
          className="icon-btn mobile-only"
          onClick={onBackMobile}
          aria-label="Kembali ke daftar chat"
        >
          <ArrowLeft size={20} />
        </button>

        <button
          type="button"
          onClick={() => setInfoOpen(true)}
          aria-label="Info obrolan"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            flex: 1,
            minWidth: 0,
            padding: '4px 6px',
            borderRadius: '10px',
            border: 'none',
            background: 'transparent',
            textAlign: 'left',
            cursor: 'pointer',
          }}
        >
          <ChatAvatar
            name={displayName}
            isGroup={group}
            color={group ? undefined : chat.avatarColor}
            size={40}
          />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <p
                style={{
                  fontSize: '14.5px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {displayName}
              </p>
              {chat.muted && <BellOff size={13} color="var(--text-muted)" />}
            </div>
            <p
              style={{
                fontSize: '12px',
                color: 'var(--text-muted)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {subtitle}
            </p>
          </div>
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={() => setInfoOpen(true)}
          title="Info Obrolan"
          aria-label="Info Obrolan"
        >
          <Info size={19} />
        </button>

        <div ref={headerMenuRef} style={{ position: 'relative' }}>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setHeaderMenuOpen((v) => !v)}
            title="Opsi Lainnya"
            aria-label="Opsi Obrolan"
          >
            <MoreVertical size={19} />
          </button>

          {headerMenuOpen && (
            <div
              className="animate-in"
              style={{
                position: 'absolute',
                top: '44px',
                right: 0,
                width: '210px',
                backgroundColor: 'var(--bg-sidebar)',
                border: '1px solid var(--border-strong)',
                borderRadius: '12px',
                boxShadow: 'var(--shadow-md)',
                padding: '6px',
                zIndex: 60,
                display: 'flex',
                flexDirection: 'column',
                gap: '2px',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  onTogglePin(chat.id);
                  setHeaderMenuOpen(false);
                }}
                style={menuItemStyle}
              >
                <Pin size={15} /> {chat.pinned ? 'Lepas Sematan' : 'Sematkan Chat'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleMute(chat.id);
                  setHeaderMenuOpen(false);
                }}
                style={menuItemStyle}
              >
                {chat.muted ? <Bell size={15} /> : <BellOff size={15} />}
                {chat.muted ? 'Bunyikan Notifikasi' : 'Bisukan Notifikasi'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleArchive(chat.id);
                  setHeaderMenuOpen(false);
                }}
                style={menuItemStyle}
              >
                {chat.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                {chat.archived ? 'Keluarkan dari Arsip' : 'Arsipkan Chat'}
              </button>
              <div style={{ height: '1px', backgroundColor: 'var(--border)', margin: '4px 0' }} />
              <button type="button" onClick={handleHeaderClear} style={menuItemStyle}>
                <Trash2 size={15} color="var(--warning)" /> Bersihkan Pesan
              </button>
              <button
                type="button"
                onClick={handleHeaderDelete}
                style={{ ...menuItemStyle, color: 'var(--danger)' }}
              >
                <Trash2 size={15} /> Hapus Percakapan
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Scrollable Message Viewport */}
      <div
        ref={scrollerRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
          pinnedToBottomRef.current = dist < 80;
          setShowScrollBottom(dist > 200);
        }}
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          backgroundColor: 'var(--bg-chat)',
          padding: '16px 14px',
        }}
      >
        <div
          style={{
            maxWidth: '880px',
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          {messages.length === 0 && (
            <div style={{ padding: '44px 16px', textAlign: 'center' }}>
              <span
                style={{
                  display: 'inline-block',
                  padding: '8px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-sidebar)',
                  border: '1px solid var(--border)',
                  fontSize: '12.5px',
                  color: 'var(--text-muted)',
                  boxShadow: 'var(--shadow-xs)',
                }}
              >
                Belum ada riwayat pesan untuk obrolan ini. Ketik pesan di bawah untuk memulai.
              </span>
            </div>
          )}

          {messages.map((m, i) => {
            const prev = messages[i - 1];
            const newDay = !prev || dayStart(new Date(prev.timestamp)) !== dayStart(new Date(m.timestamp));
            const grouped =
              !newDay &&
              prev?.fromMe === m.fromMe &&
              (prev?.senderPhone || prev?.senderName || '') === (m.senderPhone || m.senderName || '');
            const isSticker = Boolean(m.media?.sticker && !m.revoked);
            const hasDoc = Boolean(m.media?.document);
            const hasAudio = Boolean(m.media?.audio);
            const hasVideo = Boolean(m.media?.video);
            const hasImage = Boolean(m.media?.image);

            const hideAutoCaption =
              (hasImage && m.text === '[Foto]') ||
              (hasVideo && m.text === '[Video]') ||
              (hasAudio && m.text === '[Audio]') ||
              (isSticker && m.text === '[Stiker]') ||
              (hasDoc && m.text.startsWith('[Dokumen:'));

            const docName =
              m.media?.filename ||
              (m.media?.document ? extractFilename(m.media.document, m.text) : 'Berkas');

            return (
              <div
                key={m.id}
                id={`msg-${m.id}`}
                style={{ paddingTop: !grouped && i > 0 ? '8px' : '0' }}
              >
                {newDay && (
                  <div style={{ display: 'flex', justifyContent: 'center', margin: '12px 0' }}>
                    <span
                      style={{
                        padding: '4px 11px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--bg-sidebar)',
                        border: '1px solid var(--border)',
                        fontSize: '11.5px',
                        fontWeight: 500,
                        color: 'var(--text-muted)',
                        boxShadow: 'var(--shadow-xs)',
                      }}
                    >
                      {dayLabel(m.timestamp)}
                    </span>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    justifyContent: m.fromMe ? 'flex-end' : 'flex-start',
                  }}
                >
                  <div className="msg-bubble-wrap" data-msg-menu="true">
                    {!m.revoked && (
                      <button
                        type="button"
                        className="msg-menu-trigger"
                        aria-label="Menu pesan"
                        aria-expanded={activeMsgMenuId === m.id}
                        onClick={() =>
                          setActiveMsgMenuId((prevId) => (prevId === m.id ? null : m.id))
                        }
                      >
                        <ChevronDown size={14} />
                      </button>
                    )}

                    {activeMsgMenuId === m.id && (
                      <div
                        className="animate-in"
                        style={{
                          position: 'absolute',
                          top: '36px',
                          ...(m.fromMe ? { right: 0 } : { left: 0 }),
                          width: '196px',
                          backgroundColor: 'var(--bg-sidebar)',
                          border: '1px solid var(--border-strong)',
                          borderRadius: '11px',
                          boxShadow: 'var(--shadow-md)',
                          padding: '5px',
                          zIndex: 55,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '2px',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setReplyDraft(m);
                            setActiveMsgMenuId(null);
                            textareaRef.current?.focus();
                          }}
                          style={menuItemStyle}
                        >
                          <CornerUpLeft size={14} /> Balas
                        </button>
                        {m.text && (
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(m)}
                            style={menuItemStyle}
                          >
                            <Copy size={14} /> Salin teks
                          </button>
                        )}
                        <div
                          style={{ height: '1px', backgroundColor: 'var(--border)', margin: '3px 0' }}
                        />
                        <button
                          type="button"
                          onClick={() => handleDelete(m)}
                          style={{ ...menuItemStyle, color: 'var(--danger)' }}
                        >
                          <Trash2 size={14} />{' '}
                          {m.fromMe && m.status !== 'failed'
                            ? 'Tarik untuk semua'
                            : 'Hapus dari saya'}
                        </button>
                      </div>
                    )}

                    <div
                      style={
                        isSticker
                          ? { padding: '2px' }
                          : {
                              borderRadius: '16px',
                              borderTopRightRadius: m.fromMe ? '5px' : '16px',
                              borderTopLeftRadius: !m.fromMe ? '5px' : '16px',
                              padding: '8px 12px',
                              fontSize: '14px',
                              boxShadow: 'var(--shadow-xs)',
                              backgroundColor: m.fromMe
                                ? 'var(--bg-bubble-out)'
                                : 'var(--bg-bubble-in)',
                              border: m.fromMe
                                ? '1px solid var(--bg-bubble-out-border)'
                                : '1px solid var(--border)',
                            }
                      }
                    >
                      {group && !m.fromMe && !grouped && (m.senderName || m.senderPhone) && (
                        <p
                          style={{
                            fontSize: '12px',
                            fontWeight: 600,
                            color: 'var(--accent)',
                            marginBottom: '3px',
                          }}
                        >
                          {m.senderName || m.senderPhone}
                        </p>
                      )}

                      {m.revoked ? (
                        <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                          Pesan ini telah ditarik / dihapus
                        </p>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {m.quoted && (
                            <button
                              type="button"
                              onClick={() => jumpToMessage(m.quoted!.id)}
                              style={{
                                display: 'block',
                                width: '100%',
                                minWidth: 0,
                                border: 'none',
                                borderLeft: '4px solid var(--accent)',
                                borderRadius: '7px',
                                backgroundColor: 'var(--bg-muted)',
                                padding: '6px 9px',
                                textAlign: 'left',
                                cursor: 'pointer',
                              }}
                            >
                              <span
                                style={{
                                  display: 'block',
                                  fontSize: '11.5px',
                                  fontWeight: 600,
                                  color: 'var(--accent)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {m.quoted.fromMe ? 'Anda' : m.quoted.sender || 'Kontak'}
                              </span>
                              <span
                                style={{
                                  display: 'block',
                                  fontSize: '12px',
                                  color: 'var(--text-secondary)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {waInline(m.quoted.preview)}
                              </span>
                            </button>
                          )}

                          {isSticker && m.media?.sticker && (
                            <img
                              src={resolveMediaUrl(m.media.sticker, settings.gatewayUrl, settings.apiKey)}
                              alt="Stiker"
                              loading="lazy"
                              style={{ width: '128px', height: '128px', objectFit: 'contain' }}
                            />
                          )}

                          {hasImage && m.media?.image && (
                            <MediaImage
                              src={resolveMediaUrl(m.media.image, settings.gatewayUrl, settings.apiKey)}
                              onPreview={(src) => setPreviewImage(src)}
                            />
                          )}

                          {hasVideo && m.media?.video && (
                            <video
                              src={resolveMediaUrl(m.media.video, settings.gatewayUrl, settings.apiKey)}
                              controls
                              playsInline
                              preload="metadata"
                              style={{
                                maxWidth: '290px',
                                width: '100%',
                                maxHeight: '300px',
                                borderRadius: '10px',
                                backgroundColor: '#000',
                              }}
                            />
                          )}

                          {hasAudio && m.media?.audio && (
                            <div
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '6px',
                                padding: '8px 10px',
                                borderRadius: '10px',
                                backgroundColor: 'var(--bg-muted)',
                                border: '1px solid var(--border)',
                                width: '250px',
                                maxWidth: '100%',
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  fontSize: '12px',
                                  fontWeight: 500,
                                  color: 'var(--accent)',
                                }}
                              >
                                <Music size={14} /> Pesan Suara / Audio
                              </div>
                              <audio
                                src={resolveMediaUrl(
                                  m.media.audio,
                                  settings.gatewayUrl,
                                  settings.apiKey
                                )}
                                controls
                                preload="none"
                                style={{ width: '100%', height: '36px' }}
                              />
                            </div>
                          )}

                          {hasDoc && m.media?.document && (
                            <a
                              href={resolveMediaUrl(
                                m.media.document,
                                settings.gatewayUrl,
                                settings.apiKey
                              )}
                              download={docName}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                padding: '9px 11px',
                                borderRadius: '10px',
                                backgroundColor: 'var(--bg-muted)',
                                border: '1px solid var(--border)',
                                textDecoration: 'none',
                                color: 'var(--text-primary)',
                                width: '260px',
                                maxWidth: '100%',
                              }}
                            >
                              <FileText size={24} color="var(--accent)" style={{ flexShrink: 0 }} />
                              <span style={{ flex: 1, minWidth: 0 }}>
                                <span
                                  style={{
                                    display: 'block',
                                    fontSize: '13px',
                                    fontWeight: 500,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {docName}
                                </span>
                                <span style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                                  Unduh berkas
                                </span>
                              </span>
                              <Download size={15} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                            </a>
                          )}

                          {!hideAutoCaption && m.text && <WaText text={m.text} />}
                        </div>
                      )}

                      <div
                        style={{
                          marginTop: '3px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: '4px',
                          fontSize: '11px',
                          color: 'var(--text-muted)',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        <span>{clockLabel(m.timestamp)}</span>
                        {m.fromMe && <Ticks status={m.status} />}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Scroll to Bottom Button */}
      {showScrollBottom && (
        <button
          type="button"
          onClick={() => scrollToBottom(true)}
          aria-label="Gulir ke pesan terbaru"
          style={{
            position: 'absolute',
            right: '16px',
            bottom: '84px',
            zIndex: 30,
            width: '44px',
            height: '44px',
            borderRadius: '9999px',
            border: '1px solid var(--border-strong)',
            backgroundColor: 'var(--bg-sidebar)',
            color: 'var(--text-primary)',
            boxShadow: 'var(--shadow-md)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <ChevronDown size={20} />
        </button>
      )}

      {/* Composer Bar matching wa-gateway */}
      <div
        style={{
          flexShrink: 0,
          backgroundColor: 'var(--bg-header)',
          borderTop: '1px solid var(--border)',
        }}
      >
        {replyDraft && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '8px 14px',
              borderBottom: '1px solid var(--border)',
              backgroundColor: 'var(--bg-muted)',
            }}
          >
            <CornerUpLeft size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
            <div
              style={{
                flex: 1,
                minWidth: 0,
                borderLeft: '4px solid var(--accent)',
                paddingLeft: '9px',
              }}
            >
              <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--accent)' }}>
                Membalas {replyDraft.fromMe ? 'diri sendiri' : replyDraft.senderName || displayName}
              </p>
              <p
                style={{
                  fontSize: '12.5px',
                  color: 'var(--text-secondary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {waInline(previewLabel(replyDraft))}
              </p>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setReplyDraft(null)}
              aria-label="Batal balas"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {attachment && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 14px',
              borderBottom: '1px solid var(--border)',
              backgroundColor: 'var(--bg-muted)',
            }}
          >
            {attachment.kind === 'image' && attachment.previewUrl ? (
              <img
                src={attachment.previewUrl}
                alt=""
                style={{ width: '52px', height: '52px', borderRadius: '8px', objectFit: 'cover' }}
              />
            ) : (
              <span
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--bg-sidebar)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {attachment.kind === 'video' ? (
                  <VideoIcon size={22} color="var(--accent)" />
                ) : (
                  <FileText size={22} color="var(--accent)" />
                )}
              </span>
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <p
                style={{
                  fontSize: '13.5px',
                  fontWeight: 500,
                  color: 'var(--text-primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {attachment.filename}
              </p>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                {attachment.kind === 'image'
                  ? 'Foto'
                  : attachment.kind === 'video'
                    ? 'Video'
                    : 'Dokumen'}{' '}
                · {formatSize(attachment.size)}
              </p>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setAttachment(null)}
              aria-label="Hapus lampiran"
            >
              <X size={18} />
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: '8px',
            padding: '10px 12px',
            paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
          }}
        >
          <input
            ref={filePickerRef}
            type="file"
            hidden
            accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip,.rar"
            onChange={(e) => {
              attachFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="icon-btn"
            onClick={() => filePickerRef.current?.click()}
            title="Lampirkan foto, video, atau dokumen"
            aria-label="Lampirkan berkas"
          >
            <Paperclip size={19} />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void handleSubmit();
              }
              if (e.key === 'Escape') {
                if (replyDraft) setReplyDraft(null);
                else if (attachment) setAttachment(null);
              }
            }}
            onPaste={(e) => {
              const pastedFile = e.clipboardData.files?.[0];
              if (pastedFile) {
                e.preventDefault();
                attachFile(pastedFile);
              }
            }}
            placeholder={attachment ? 'Tambahkan keterangan (opsional)…' : 'Ketik pesan…'}
            aria-label={attachment ? 'Keterangan lampiran' : 'Pesan'}
            style={{
              flex: 1,
              minWidth: 0,
              minHeight: '42px',
              maxHeight: '144px',
              padding: '10px 13px',
              borderRadius: '11px',
              border: '1px solid var(--border-strong)',
              backgroundColor: 'var(--bg-input)',
              color: 'var(--text-primary)',
              fontSize: '14px',
              lineHeight: 1.4,
              resize: 'none',
              outline: 'none',
            }}
          />

          <button
            type="submit"
            disabled={(!text.trim() && !attachment) || isSending}
            aria-label="Kirim pesan"
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '11px',
              border: 'none',
              backgroundColor:
                (!text.trim() && !attachment) || isSending ? 'var(--bg-muted)' : 'var(--accent)',
              color:
                (!text.trim() && !attachment) || isSending ? 'var(--text-muted)' : '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: (!text.trim() && !attachment) || isSending ? 'not-allowed' : 'pointer',
              flexShrink: 0,
              transition: 'background-color 0.15s ease',
            }}
          >
            {isSending ? (
              <Loader2 size={18} className="spin-animate" />
            ) : (
              <SendHorizontal size={18} />
            )}
          </button>
        </form>
      </div>

      {/* Info Drawer (matching wa-gateway Sheet) */}
      <ChatInfoDrawer
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        chat={chat}
        messages={messages}
        settings={settings}
        onTogglePin={onTogglePin}
        onToggleMute={onToggleMute}
        onToggleArchive={onToggleArchive}
        onClearChat={onClearChat}
        onDeleteChat={onDeleteChat}
        onOpenDirectChat={onOpenDirectChat}
        onPreviewImage={(src) => setPreviewImage(src)}
      />

      {/* Fullscreen Image Lightbox */}
      {previewImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewImage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100,
            backgroundColor: 'rgba(0, 0, 0, 0.88)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: '14px',
              right: '14px',
              display: 'flex',
              gap: '8px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <a
              href={previewImage}
              download="affichat-media.jpg"
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '10px',
                backgroundColor: 'rgba(255, 255, 255, 0.14)',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              aria-label="Unduh gambar"
            >
              <Download size={20} />
            </a>
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              aria-label="Tutup pratinjau"
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: 'rgba(255, 255, 255, 0.14)',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={20} />
            </button>
          </div>
          <img
            src={previewImage}
            alt="Pratinjau Media"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '94vw',
              maxHeight: '84dvh',
              borderRadius: '10px',
              objectFit: 'contain',
            }}
          />
        </div>
      )}
    </div>
  );
};

const menuItemStyle: React.CSSProperties = {
  width: '100%',
  minHeight: '38px',
  padding: '0 10px',
  borderRadius: '8px',
  border: 'none',
  background: 'transparent',
  color: 'var(--text-primary)',
  fontSize: '13px',
  fontWeight: 500,
  textAlign: 'left',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  gap: '9px',
};
