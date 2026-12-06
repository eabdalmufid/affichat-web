import React, { useState, useEffect } from 'react';
import { X, Phone, User, Users, Loader2, RefreshCw } from 'lucide-react';
import type { AppSettings, GroupInfo } from '../types';
import { normalizePhoneNumber, formatPhoneDisplay } from '../utils/phone';
import { GatewayApiClient } from '../services/gatewayApi';
import { ChatAvatar } from './ChatAvatar';

interface NewChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartChat: (phoneOrJid: string, name?: string) => void;
  settings: AppSettings;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({
  isOpen,
  onClose,
  onStartChat,
  settings,
}) => {
  const [mode, setMode] = useState<'direct' | 'group'>('direct');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const [groups, setGroups] = useState<GroupInfo[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [groupError, setGroupError] = useState('');
  const [groupSearch, setGroupSearch] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setGroupError('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmitDirect = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = normalizePhoneNumber(phone);
    if (!cleanPhone || cleanPhone.length < 9) {
      setError('Masukkan nomor WhatsApp yang valid (contoh: 08123456789)');
      return;
    }

    onStartChat(cleanPhone, name.trim() || undefined);
    setPhone('');
    setName('');
    setError('');
    onClose();
  };

  const handleFetchGroups = async () => {
    setLoadingGroups(true);
    setGroupError('');
    const res = await GatewayApiClient.getGroups(settings);
    setLoadingGroups(false);
    if (res.success && res.groups) {
      setGroups(res.groups);
    } else {
      setGroupError(res.error || 'Gagal memuat daftar grup');
    }
  };

  const filteredGroups = groups.filter((g) => {
    const q = groupSearch.toLowerCase().trim();
    return !q || (g.subject || '').toLowerCase().includes(q);
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mulai Obrolan Baru"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'var(--bg-overlay)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 90,
        padding: '16px',
      }}
    >
      <div
        className="animate-in"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '430px',
          maxHeight: '88dvh',
          backgroundColor: 'var(--bg-sidebar)',
          borderRadius: '14px',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-md)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 16px',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <h3 style={{ fontSize: '15.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
            Obrolan Baru
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        {/* Mode Switcher: Direct Number vs Group */}
        <div style={{ padding: '12px 16px 0' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '4px',
              padding: '3px',
              borderRadius: '10px',
              backgroundColor: 'var(--bg-muted)',
              border: '1px solid var(--border)',
            }}
          >
            <button
              type="button"
              onClick={() => setMode('direct')}
              style={{
                minHeight: '36px',
                borderRadius: '7px',
                border: 'none',
                fontSize: '13px',
                fontWeight: mode === 'direct' ? 600 : 500,
                backgroundColor: mode === 'direct' ? 'var(--bg-sidebar)' : 'transparent',
                color: mode === 'direct' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: mode === 'direct' ? 'var(--shadow-xs)' : 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
              }}
            >
              <Phone size={14} /> Nomor HP
            </button>
            <button
              type="button"
              onClick={() => setMode('group')}
              style={{
                minHeight: '36px',
                borderRadius: '7px',
                border: 'none',
                fontSize: '13px',
                fontWeight: mode === 'group' ? 600 : 500,
                backgroundColor: mode === 'group' ? 'var(--bg-sidebar)' : 'transparent',
                color: mode === 'group' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: mode === 'group' ? 'var(--shadow-xs)' : 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
              }}
            >
              <Users size={14} /> Pilih Grup WA
            </button>
          </div>
        </div>

        {mode === 'direct' ? (
          <form onSubmit={handleSubmitDirect} style={{ padding: '16px' }}>
            {error && (
              <div
                style={{
                  padding: '9px 12px',
                  backgroundColor: 'var(--danger-soft)',
                  borderRadius: '8px',
                  color: 'var(--danger)',
                  fontSize: '12.5px',
                  marginBottom: '12px',
                }}
              >
                {error}
              </div>
            )}

            <div style={{ marginBottom: '14px' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12.5px',
                  fontWeight: 500,
                  color: 'var(--text-secondary)',
                  marginBottom: '6px',
                }}
              >
                <Phone size={13} color="var(--accent)" /> Nomor WhatsApp
              </label>
              <input
                type="text"
                placeholder="Contoh: 081234567890 atau 6281234567890"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError('');
                }}
                autoFocus
                style={{
                  width: '100%',
                  height: '42px',
                  padding: '0 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'var(--bg-input)',
                  color: 'var(--text-primary)',
                  fontSize: '14px',
                  outline: 'none',
                }}
              />
              {phone && normalizePhoneNumber(phone).length >= 9 && (
                <p style={{ fontSize: '11.5px', color: 'var(--accent)', marginTop: '5px' }}>
                  Format: {formatPhoneDisplay(phone)}
                </p>
              )}
            </div>

            <div style={{ marginBottom: '18px' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12.5px',
                  fontWeight: 500,
                  color: 'var(--text-secondary)',
                  marginBottom: '6px',
                }}
              >
                <User size={13} color="var(--accent)" /> Nama Kontak (Opsional)
              </label>
              <input
                type="text"
                placeholder="Nama tampilan di Inbox"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{
                  width: '100%',
                  height: '42px',
                  padding: '0 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'var(--bg-input)',
                  color: 'var(--text-primary)',
                  fontSize: '14px',
                  outline: 'none',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={onClose}
                style={{
                  minHeight: '42px',
                  padding: '0 16px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'transparent',
                  fontSize: '13.5px',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                Batal
              </button>
              <button
                type="submit"
                style={{
                  minHeight: '42px',
                  padding: '0 18px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: '#ffffff',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Mulai Obrolan
              </button>
            </div>
          </form>
        ) : (
          <div
            style={{
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              minHeight: '260px',
              maxHeight: '60dvh',
            }}
          >
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Filter nama grup…"
                value={groupSearch}
                onChange={(e) => setGroupSearch(e.target.value)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  height: '40px',
                  padding: '0 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'var(--bg-input)',
                  fontSize: '13.5px',
                  outline: 'none',
                }}
              />
              <button
                type="button"
                disabled={loadingGroups}
                onClick={handleFetchGroups}
                style={{
                  minHeight: '40px',
                  padding: '0 12px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexShrink: 0,
                }}
              >
                {loadingGroups ? (
                  <Loader2 size={14} className="spin-animate" />
                ) : (
                  <RefreshCw size={14} />
                )}
                {groups.length ? 'Segarkan' : 'Muat Grup'}
              </button>
            </div>

            {groupError && (
              <div
                style={{
                  padding: '9px 12px',
                  backgroundColor: 'var(--danger-soft)',
                  borderRadius: '8px',
                  color: 'var(--danger)',
                  fontSize: '12.5px',
                }}
              >
                {groupError}
              </div>
            )}

            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
              {loadingGroups ? (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: '40px',
                  }}
                >
                  <Loader2 size={24} className="spin-animate" color="var(--accent)" />
                </div>
              ) : filteredGroups.length === 0 ? (
                <p
                  style={{
                    textAlign: 'center',
                    padding: '32px 12px',
                    fontSize: '13px',
                    color: 'var(--text-muted)',
                  }}
                >
                  {groups.length
                    ? 'Tidak ada grup yang cocok dengan pencarian.'
                    : 'Klik "Muat Grup" untuk mengambil daftar grup dari sesi WhatsApp Anda.'}
                </p>
              ) : (
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {filteredGroups.map((g) => (
                    <li key={g.jid || g.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onStartChat(g.jid || g.id, g.subject);
                          onClose();
                        }}
                        style={{
                          width: '100%',
                          minHeight: '52px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '8px 10px',
                          borderRadius: '10px',
                          border: '1px solid var(--border)',
                          backgroundColor: 'var(--bg-muted)',
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        <ChatAvatar name={g.subject} isGroup size={36} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p
                            style={{
                              fontSize: '13.5px',
                              fontWeight: 600,
                              color: 'var(--text-primary)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {g.subject || 'Grup Tanpa Nama'}
                          </p>
                          <p style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                            {g.participantsCount ?? g.size ?? 0} anggota
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
