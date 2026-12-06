import React from 'react';
import { MessageSquare, Settings, ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import logoImg from '../assets/logo-nobg.png';

interface EmptyChatProps {
  onOpenSettings: () => void;
  onOpenNewChat: () => void;
  isConfigured: boolean;
}

export const EmptyChat: React.FC<EmptyChatProps> = ({
  onOpenSettings,
  onOpenNewChat,
  isConfigured,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        padding: '32px 24px',
        textAlign: 'center',
        backgroundColor: 'var(--bg-chat)',
      }}
    >
      <div
        style={{
          width: '68px',
          height: '68px',
          borderRadius: '9999px',
          backgroundColor: 'var(--bg-sidebar)',
          border: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '18px',
          boxShadow: 'var(--shadow-xs)',
        }}
      >
        {isConfigured ? (
          <MessageSquare size={28} color="var(--text-muted)" />
        ) : (
          <img
            src={logoImg}
            alt="AffiChat"
            style={{ width: '40px', height: '40px', objectFit: 'contain' }}
          />
        )}
      </div>

      <h1
        style={{
          fontSize: '20px',
          fontWeight: 600,
          color: 'var(--text-primary)',
          letterSpacing: '-0.02em',
          marginBottom: '6px',
        }}
      >
        {isConfigured ? 'Pilih percakapan' : 'Hubungkan AffiChat Inbox'}
      </h1>

      <p
        style={{
          fontSize: '13.5px',
          color: 'var(--text-secondary)',
          maxWidth: '400px',
          lineHeight: 1.6,
          marginBottom: '22px',
        }}
      >
        {isConfigured
          ? 'Pilih obrolan di sebelah kiri untuk melihat pesan dan membalas secara langsung, atau mulai percakapan baru.'
          : 'Kirim dan terima pesan WhatsApp real-time dari browser menggunakan REST API & Webhook Smee AffiChat.'}
      </p>

      {isConfigured ? (
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={onOpenNewChat}
            style={{
              minHeight: '42px',
              padding: '0 16px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: 'var(--accent)',
              color: '#ffffff',
              fontSize: '13.5px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            Mulai Obrolan Baru <ArrowRight size={15} />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            style={{
              minHeight: '42px',
              padding: '0 16px',
              borderRadius: '10px',
              border: '1px solid var(--border-strong)',
              backgroundColor: 'var(--bg-sidebar)',
              color: 'var(--text-primary)',
              fontSize: '13.5px',
              fontWeight: 500,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Settings size={15} /> Pengaturan
          </button>
        </div>
      ) : (
        <div
          style={{
            width: '100%',
            maxWidth: '400px',
            backgroundColor: 'var(--bg-sidebar)',
            border: '1px solid var(--border)',
            borderRadius: '14px',
            padding: '18px',
            textAlign: 'left',
            boxShadow: 'var(--shadow-xs)',
          }}
        >
          <p
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              marginBottom: '12px',
            }}
          >
            Langkah Awal Koneksi:
          </p>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              fontSize: '13px',
              color: 'var(--text-secondary)',
              marginBottom: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <CheckCircle2
                size={16}
                color="var(--accent)"
                style={{ marginTop: '2px', flexShrink: 0 }}
              />
              <span>
                Masukkan <strong>API Key</strong> &amp; <strong>ID Sesi</strong> dari dashboard{' '}
                <strong>chat.affidev.com</strong>
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <CheckCircle2
                size={16}
                color="var(--accent)"
                style={{ marginTop: '2px', flexShrink: 0 }}
              />
              <span>
                Tempel link <strong>Webhook Smee</strong> agar pesan masuk muncul live
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            style={{
              width: '100%',
              minHeight: '44px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: 'var(--accent)',
              color: '#ffffff',
              fontSize: '13.5px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            Buka Pengaturan Koneksi <ArrowRight size={16} />
          </button>
        </div>
      )}

      <div
        style={{
          marginTop: '24px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '12px',
          color: 'var(--text-muted)',
        }}
      >
        <Lock size={12} /> Data percakapan tersimpan lokal di browser Anda
      </div>
    </div>
  );
};
