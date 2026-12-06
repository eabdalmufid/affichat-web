import React from 'react';
import { Settings, Lock, Sun, Moon } from 'lucide-react';
import type { WebhookStatus } from '../services/webhookReceiver';
import logoImg from '../assets/logo-nobg.png';

interface SidebarHeaderProps {
  onOpenSettings: () => void;
  webhookStatus: WebhookStatus;
  sessionId: string;
  hasPin?: boolean;
  onLockNow?: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const SidebarHeader: React.FC<SidebarHeaderProps> = ({
  onOpenSettings,
  webhookStatus,
  sessionId,
  hasPin,
  onLockNow,
  theme,
  onToggleTheme,
}) => {
  const statusColor =
    webhookStatus === 'connected'
      ? 'var(--accent)'
      : webhookStatus === 'connecting'
        ? 'var(--warning)'
        : 'var(--danger)';

  const statusLabel =
    webhookStatus === 'connected'
      ? 'Live'
      : webhookStatus === 'connecting'
        ? 'Menghubungkan…'
        : 'Offline';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        padding: '0 12px',
        backgroundColor: 'var(--bg-header)',
        height: '64px',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0,
      }}
    >
      {/* Left: Brand & Session Pill matching wa-gateway Inbox top session selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
        <img
          src={logoImg}
          alt="AffiChat"
          style={{
            width: '30px',
            height: '30px',
            objectFit: 'contain',
            flexShrink: 0,
          }}
        />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '15px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                letterSpacing: '-0.01em',
              }}
            >
              Inbox
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              title={`Sesi aktif: ${sessionId || 'default'} (${statusLabel})`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                minWidth: 0,
                maxWidth: '165px',
                padding: '3px 9px',
                borderRadius: '9999px',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--bg-muted)',
                fontSize: '12px',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '9999px',
                  backgroundColor: statusColor,
                  flexShrink: 0,
                }}
              />
              <span
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  fontWeight: 500,
                }}
              >
                {sessionId || 'default'}
              </span>
            </button>
          </div>
          <p
            style={{
              fontSize: '11.5px',
              color: 'var(--text-muted)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            Webhook: {statusLabel}
          </p>
        </div>
      </div>

      {/* Right actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          aria-label="Ubah tema"
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        {hasPin && onLockNow && (
          <button
            type="button"
            className="icon-btn"
            onClick={onLockNow}
            title="Kunci Layar Sekarang"
            aria-label="Kunci Layar"
          >
            <Lock size={18} />
          </button>
        )}
        <button
          type="button"
          className="icon-btn"
          onClick={onOpenSettings}
          title="Pengaturan Gateway & Webhook"
          aria-label="Pengaturan"
        >
          <Settings size={18} />
        </button>
      </div>
    </div>
  );
};
