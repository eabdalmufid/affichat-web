import React, { useEffect, useState, useMemo } from 'react';
import {
  X,
  Copy,
  Pin,
  BellOff,
  Bell,
  Archive,
  ArchiveRestore,
  Trash2,
  ShieldCheck,
  Loader2,
  FileText,
  Music,
  Download,
  Play,
  Users,
} from 'lucide-react';
import type { AppSettings, Chat, GroupInfo, Message } from '../types';
import { formatPhoneDisplay, isGroupJid, isLidJid, extractPhoneFromJid } from '../utils/phone';
import { extractFilename, resolveMediaUrl } from '../utils/media';
import { GatewayApiClient } from '../services/gatewayApi';
import { ChatAvatar } from './ChatAvatar';
import { WaText } from './WaText';
import { MediaImage } from './MediaImage';
import { useUi } from './ToastProvider';

interface ChatInfoDrawerProps {
  open: boolean;
  onClose: () => void;
  chat: Chat;
  messages: Message[];
  settings: AppSettings;
  onTogglePin: (chatId: string) => void;
  onToggleMute: (chatId: string) => void;
  onToggleArchive: (chatId: string) => void;
  onClearChat: (chatId: string) => void;
  onDeleteChat: (chatId: string) => void;
  onOpenDirectChat: (phoneOrJid: string, name?: string) => void;
  onPreviewImage: (src: string) => void;
}

export const ChatInfoDrawer: React.FC<ChatInfoDrawerProps> = ({
  open,
  onClose,
  chat,
  messages,
  settings,
  onTogglePin,
  onToggleMute,
  onToggleArchive,
  onClearChat,
  onDeleteChat,
  onOpenDirectChat,
  onPreviewImage,
}) => {
  const { showToast, confirm } = useUi();
  const [groupMeta, setGroupMeta] = useState<GroupInfo | null>(null);
  const [loadingGroup, setLoadingGroup] = useState(false);
  const [checkingWa, setCheckingWa] = useState(false);
  const [waStatus, setWaStatus] = useState<boolean | null>(null);

  const group = Boolean(chat.isGroup || isGroupJid(chat.id));
  const lid = isLidJid(chat.id);
  const displayName = chat.name || formatPhoneDisplay(chat.phone || chat.id);
  const phoneDisplay = formatPhoneDisplay(chat.phone || chat.id);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const sharedMedia = useMemo(() => {
    const visual: Array<{ id: string; kind: 'image' | 'video'; url: string }> = [];
    const files: Array<{ id: string; kind: 'document' | 'audio'; url: string; name: string; ts: number }> = [];

    for (const m of messages) {
      if (m.revoked || !m.media) continue;
      if (m.media.image) {
        visual.push({
          id: `${m.id}_img`,
          kind: 'image',
          url: resolveMediaUrl(m.media.image, settings.gatewayUrl, settings.apiKey),
        });
      } else if (m.media.video) {
        visual.push({
          id: `${m.id}_vid`,
          kind: 'video',
          url: resolveMediaUrl(m.media.video, settings.gatewayUrl, settings.apiKey),
        });
      } else if (m.media.document) {
        files.push({
          id: `${m.id}_doc`,
          kind: 'document',
          url: resolveMediaUrl(m.media.document, settings.gatewayUrl, settings.apiKey),
          name: m.media.filename || extractFilename(m.media.document, m.text),
          ts: m.timestamp,
        });
      } else if (m.media.audio) {
        files.push({
          id: `${m.id}_aud`,
          kind: 'audio',
          url: resolveMediaUrl(m.media.audio, settings.gatewayUrl, settings.apiKey),
          name: m.media.filename || 'Pesan Suara / Audio',
          ts: m.timestamp,
        });
      }
    }

    return { visual: visual.reverse(), files: files.reverse() };
  }, [messages, settings.gatewayUrl, settings.apiKey]);

  if (!open) return null;

  const handleLoadGroupInfo = async () => {
    setLoadingGroup(true);
    const res = await GatewayApiClient.getGroupInfo(settings, chat.id);
    setLoadingGroup(false);
    if (res.success && res.group) {
      setGroupMeta(res.group);
    } else {
      showToast(res.error || 'Gagal memuat detail grup', 'error');
    }
  };

  const handleCheckWa = async () => {
    setCheckingWa(true);
    const res = await GatewayApiClient.checkProfile(settings, chat.phone || chat.id);
    setCheckingWa(false);
    if (res.success) {
      setWaStatus(Boolean(res.exists));
      showToast(
        res.exists ? 'Nomor aktif dan terdaftar di WhatsApp' : 'Nomor tidak terdaftar di WhatsApp',
        res.exists ? 'success' : 'warning'
      );
    } else {
      showToast(res.error || 'Gagal memeriksa nomor', 'error');
    }
  };

  const handleCopyNumber = async () => {
    const raw = extractPhoneFromJid(chat.phone || chat.id);
    try {
      await navigator.clipboard.writeText(raw);
      showToast('Nomor disalin ke clipboard', 'success');
    } catch {
      showToast('Gagal menyalin nomor', 'error');
    }
  };

  const handleClearHistory = async () => {
    const ok = await confirm({
      title: 'Kosongkan Riwayat Pesan?',
      message: `Semua pesan di obrolan "${displayName}" pada browser ini akan dihapus.`,
      confirmText: 'Kosongkan',
      destructive: true,
    });
    if (ok) {
      onClearChat(chat.id);
      showToast('Riwayat pesan obrolan dikosongkan', 'success');
    }
  };

  const handleRemoveChat = async () => {
    const ok = await confirm({
      title: 'Hapus Percakapan?',
      message: `Percakapan "${displayName}" beserta riwayat pesannya akan dihapus dari browser ini.`,
      confirmText: 'Hapus Chat',
      destructive: true,
    });
    if (ok) {
      onClose();
      onDeleteChat(chat.id);
      showToast('Percakapan dihapus', 'success');
    }
  };

  const participants = groupMeta?.participants || [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Info Obrolan"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        backgroundColor: 'var(--bg-overlay)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <div
        className="animate-in"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '420px',
          height: '100dvh',
          backgroundColor: 'var(--bg-sidebar)',
          borderLeft: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Top bar */}
        <div
          style={{
            height: '64px',
            padding: '0 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--border)',
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)' }}>
            {group ? 'Info Grup' : 'Info Kontak'}
          </span>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Tutup Info"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable body */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {/* Avatar + Identity */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              padding: '24px 20px',
              borderBottom: '1px solid var(--border)',
            }}
          >
            <ChatAvatar
              name={displayName}
              isGroup={group}
              color={group ? undefined : chat.avatarColor}
              size={84}
            />
            <h2
              style={{
                marginTop: '12px',
                fontSize: '18px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                wordBreak: 'break-word',
              }}
            >
              {displayName}
            </h2>
            <p style={{ marginTop: '4px', fontSize: '13px', color: 'var(--text-muted)' }}>
              {group
                ? groupMeta
                  ? `Grup · ${participants.length} anggota`
                  : 'Grup WhatsApp'
                : lid
                  ? 'Nomor disembunyikan (LID)'
                  : phoneDisplay}
            </p>

            {/* Quick action grid */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: '8px',
                marginTop: '16px',
              }}
            >
              <button
                type="button"
                onClick={() => onTogglePin(chat.id)}
                style={{
                  minHeight: '40px',
                  padding: '0 12px',
                  borderRadius: '9px',
                  border: '1px solid var(--border)',
                  backgroundColor: chat.pinned ? 'var(--accent-soft)' : 'var(--bg-muted)',
                  color: chat.pinned ? 'var(--accent)' : 'var(--text-primary)',
                  fontSize: '12.5px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Pin size={14} /> {chat.pinned ? 'Lepas Sematan' : 'Sematkan'}
              </button>

              <button
                type="button"
                onClick={() => onToggleMute(chat.id)}
                style={{
                  minHeight: '40px',
                  padding: '0 12px',
                  borderRadius: '9px',
                  border: '1px solid var(--border)',
                  backgroundColor: chat.muted ? 'var(--warning-soft)' : 'var(--bg-muted)',
                  color: chat.muted ? 'var(--warning)' : 'var(--text-primary)',
                  fontSize: '12.5px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {chat.muted ? <Bell size={14} /> : <BellOff size={14} />}
                {chat.muted ? 'Bunyikan' : 'Bisukan'}
              </button>

              <button
                type="button"
                onClick={() => onToggleArchive(chat.id)}
                style={{
                  minHeight: '40px',
                  padding: '0 12px',
                  borderRadius: '9px',
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--bg-muted)',
                  color: 'var(--text-primary)',
                  fontSize: '12.5px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {chat.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                {chat.archived ? 'Buka Arsip' : 'Arsipkan'}
              </button>
            </div>
          </div>

          {/* Direct contact details */}
          {!group && (
            <section style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
              <h3
                style={{
                  fontSize: '11.5px',
                  fontWeight: 600,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  color: 'var(--text-muted)',
                  marginBottom: '10px',
                }}
              >
                Detail Kontak
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {!lid && (
                  <button
                    type="button"
                    onClick={handleCopyNumber}
                    style={{
                      minHeight: '40px',
                      padding: '0 12px',
                      borderRadius: '9px',
                      border: '1px solid var(--border-strong)',
                      backgroundColor: 'var(--bg-sidebar)',
                      fontSize: '13px',
                      fontWeight: 500,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Copy size={14} /> Salin Nomor
                  </button>
                )}

                <button
                  type="button"
                  disabled={checkingWa}
                  onClick={handleCheckWa}
                  style={{
                    minHeight: '40px',
                    padding: '0 12px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-strong)',
                    backgroundColor: 'var(--bg-sidebar)',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  {checkingWa ? (
                    <Loader2 size={14} className="spin-animate" />
                  ) : (
                    <ShieldCheck size={14} color="var(--accent)" />
                  )}
                  {waStatus === null
                    ? 'Cek Status WA'
                    : waStatus
                      ? 'Terdaftar di WA'
                      : 'Tidak Terdaftar'}
                </button>
              </div>
            </section>
          )}

          {/* Group metadata + participants (on demand) */}
          {group && (
            <section style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '10px',
                  gap: '8px',
                }}
              >
                <h3
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                    color: 'var(--text-muted)',
                  }}
                >
                  {groupMeta ? `Anggota Grup (${participants.length})` : 'Deskripsi & Anggota'}
                </h3>
                <button
                  type="button"
                  disabled={loadingGroup}
                  onClick={handleLoadGroupInfo}
                  style={{
                    minHeight: '34px',
                    padding: '0 10px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-strong)',
                    backgroundColor: 'var(--bg-muted)',
                    fontSize: '12px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  {loadingGroup ? (
                    <Loader2 size={13} className="spin-animate" />
                  ) : (
                    <Users size={13} />
                  )}
                  {groupMeta ? 'Muat Ulang' : 'Muat Info Grup'}
                </button>
              </div>

              {groupMeta ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {groupMeta.desc ? (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        backgroundColor: 'var(--bg-muted)',
                        fontSize: '13px',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <WaText text={groupMeta.desc} />
                    </div>
                  ) : (
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                      Tidak ada deskripsi grup.
                    </p>
                  )}

                  {participants.length > 0 && (
                    <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      {participants.slice(0, 80).map((p) => {
                        const rawId = p.jid || p.id;
                        const label = p.name || p.phone || extractPhoneFromJid(rawId);
                        return (
                          <li key={rawId}>
                            <button
                              type="button"
                              onClick={() => {
                                onOpenDirectChat(rawId, p.name || undefined);
                                onClose();
                              }}
                              style={{
                                width: '100%',
                                minHeight: '44px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                padding: '6px 8px',
                                borderRadius: '9px',
                                border: 'none',
                                background: 'transparent',
                                textAlign: 'left',
                                cursor: 'pointer',
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = 'var(--bg-muted)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'transparent';
                              }}
                            >
                              <ChatAvatar name={label} size={32} />
                              <span style={{ flex: 1, minWidth: 0 }}>
                                <span
                                  style={{
                                    display: 'block',
                                    fontSize: '13.5px',
                                    fontWeight: 500,
                                    color: 'var(--text-primary)',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {label}
                                </span>
                                {p.phone && p.name && (
                                  <span style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                                    {p.phone}
                                  </span>
                                )}
                              </span>
                              {p.admin && (
                                <span
                                  style={{
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    padding: '2px 7px',
                                    borderRadius: '6px',
                                    border: '1px solid var(--accent-border)',
                                    backgroundColor: 'var(--accent-soft)',
                                    color: 'var(--accent)',
                                  }}
                                >
                                  {p.admin === 'superadmin' ? 'Owner' : 'Admin'}
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : (
                <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                  Klik &ldquo;Muat Info Grup&rdquo; untuk mengambil deskripsi dan daftar anggota langsung dari sesi aktif.
                </p>
              )}
            </section>
          )}

          {/* Shared Media */}
          <section style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
            <h3
              style={{
                fontSize: '11.5px',
                fontWeight: 600,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: 'var(--text-muted)',
                marginBottom: '10px',
              }}
            >
              Media Bersama{' '}
              {sharedMedia.visual.length + sharedMedia.files.length > 0 &&
                `· ${sharedMedia.visual.length + sharedMedia.files.length}`}
            </h3>

            {sharedMedia.visual.length === 0 && sharedMedia.files.length === 0 ? (
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                Belum ada foto, video, atau dokumen di obrolan ini.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {sharedMedia.visual.length > 0 && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                      gap: '6px',
                    }}
                  >
                    {sharedMedia.visual.slice(0, 12).map((item) =>
                      item.kind === 'image' ? (
                        <div
                          key={item.id}
                          style={{ aspectRatio: '1 / 1', overflow: 'hidden', borderRadius: '8px' }}
                        >
                          <MediaImage
                            src={item.url}
                            onPreview={onPreviewImage}
                            style={{ width: '100%', height: '100%', maxWidth: '100%' }}
                          />
                        </div>
                      ) : (
                        <a
                          key={item.id}
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            aspectRatio: '1 / 1',
                            borderRadius: '8px',
                            backgroundColor: 'var(--bg-muted)',
                            border: '1px solid var(--border)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--text-muted)',
                          }}
                        >
                          <Play size={22} />
                        </a>
                      )
                    )}
                  </div>
                )}

                {sharedMedia.files.map((f) => (
                  <a
                    key={f.id}
                    href={f.url}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '8px 10px',
                      borderRadius: '9px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--bg-muted)',
                      textDecoration: 'none',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {f.kind === 'audio' ? (
                      <Music size={18} color="var(--accent)" style={{ flexShrink: 0 }} />
                    ) : (
                      <FileText size={18} color="var(--accent)" style={{ flexShrink: 0 }} />
                    )}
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
                        {f.name}
                      </span>
                      <span style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        {new Date(f.ts).toLocaleDateString('id-ID', { dateStyle: 'medium' })}
                      </span>
                    </span>
                    <Download size={15} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                  </a>
                ))}
              </div>
            )}
          </section>

          {/* Danger Zone */}
          <section style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <button
              type="button"
              onClick={handleClearHistory}
              style={{
                width: '100%',
                minHeight: '44px',
                padding: '0 14px',
                borderRadius: '10px',
                border: '1px solid var(--border)',
                backgroundColor: 'transparent',
                color: 'var(--text-primary)',
                fontSize: '13.5px',
                fontWeight: 500,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <Trash2 size={16} color="var(--warning)" /> Bersihkan Isi Pesan
            </button>

            <button
              type="button"
              onClick={handleRemoveChat}
              style={{
                width: '100%',
                minHeight: '44px',
                padding: '0 14px',
                borderRadius: '10px',
                border: '1px solid var(--danger-soft)',
                backgroundColor: 'var(--danger-soft)',
                color: 'var(--danger)',
                fontSize: '13.5px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <Trash2 size={16} /> Hapus Obrolan dari Inbox
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
