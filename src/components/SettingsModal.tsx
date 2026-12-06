import React, { useState, useEffect } from 'react';
import {
  X,
  Key,
  Smartphone,
  Radio,
  Copy,
  Check,
  Volume2,
  Trash2,
  Download,
  ExternalLink,
  AlertTriangle,
  Lock,
  ShieldCheck,
  Loader2,
  Sun,
  Moon,
} from 'lucide-react';
import type { AppSettings } from '../types';
import { exportBackup, clearAllData } from '../utils/storage';
import type { WebhookStatus } from '../services/webhookReceiver';
import { GatewayApiClient } from '../services/gatewayApi';
import { hashPin, verifyPin } from '../utils/security';
import { useUi } from './ToastProvider';
import logoImg from '../assets/logo-nobg.png';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (settings: AppSettings) => void;
  webhookStatus: WebhookStatus;
  onClearChats: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
  webhookStatus,
  onClearChats,
}) => {
  const { showToast, confirm } = useUi();
  const [formData, setFormData] = useState<AppSettings>({ ...settings });
  const [isCopied, setIsCopied] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const [pinDialogMode, setPinDialogMode] = useState<'setup' | 'change' | 'disable' | null>(null);
  const [oldPinInput, setOldPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFormData({ ...settings });
      setTestResult(null);
      setPinDialogMode(null);
      setPinError(null);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleOpenPinDialog = (mode: 'setup' | 'change' | 'disable') => {
    setPinDialogMode(mode);
    setOldPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
    setPinError(null);
  };

  const handleApplyPinAction = async () => {
    setPinError(null);

    if (pinDialogMode === 'setup') {
      if (!/^\d{4,8}$/.test(newPinInput)) {
        setPinError('PIN harus berupa 4 hingga 8 digit angka.');
        return;
      }
      if (newPinInput !== confirmPinInput) {
        setPinError('Konfirmasi PIN tidak cocok.');
        return;
      }
      const hashed = await hashPin(newPinInput);
      const updated = { ...formData, pinHash: hashed };
      setFormData(updated);
      onSaveSettings(updated);
      setPinDialogMode(null);
      showToast('PIN keamanan diaktifkan', 'success');
      return;
    }

    if (pinDialogMode === 'disable') {
      const isValid = await verifyPin(oldPinInput, formData.pinHash || '');
      if (!isValid) {
        setPinError('PIN saat ini salah.');
        return;
      }
      const updated = { ...formData, pinHash: null };
      setFormData(updated);
      onSaveSettings(updated);
      setPinDialogMode(null);
      showToast('PIN keamanan dinonaktifkan', 'info');
      return;
    }

    if (pinDialogMode === 'change') {
      const isValid = await verifyPin(oldPinInput, formData.pinHash || '');
      if (!isValid) {
        setPinError('PIN lama salah.');
        return;
      }
      if (!/^\d{4,8}$/.test(newPinInput)) {
        setPinError('PIN baru harus berupa 4 hingga 8 digit angka.');
        return;
      }
      if (newPinInput !== confirmPinInput) {
        setPinError('Konfirmasi PIN baru tidak cocok.');
        return;
      }
      const hashed = await hashPin(newPinInput);
      const updated = { ...formData, pinHash: hashed };
      setFormData(updated);
      onSaveSettings(updated);
      setPinDialogMode(null);
      showToast('PIN keamanan diperbarui', 'success');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(formData);
    showToast('Pengaturan disimpan', 'success');
    onClose();
  };

  const handleGenerateSmee = () => {
    const randomId = Math.random().toString(36).substring(2, 10);
    setFormData((prev) => ({ ...prev, smeeChannel: `https://smee.io/affichat_${randomId}` }));
  };

  const handleTestApiKey = async () => {
    if (!formData.apiKey.trim()) {
      setTestResult({ success: false, message: 'Masukkan API Key terlebih dahulu.' });
      return;
    }
    setIsTestingKey(true);
    setTestResult(null);
    const res = await GatewayApiClient.testConnection(formData.gatewayUrl, formData.apiKey);
    setIsTestingKey(false);
    setTestResult(res);
  };

  const handleCopySmee = () => {
    if (!formData.smeeChannel) return;
    navigator.clipboard.writeText(formData.smeeChannel);
    setIsCopied(true);
    showToast('URL Webhook disalin', 'success');
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleExport = () => {
    const json = exportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `affichat_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Cadangan JSON diunduh', 'success');
  };

  const handleClearAllChats = async () => {
    const ok = await confirm({
      title: 'Hapus Semua Riwayat Chat?',
      message: 'Seluruh percakapan dan pesan yang tersimpan di browser ini akan dihapus permanen.',
      confirmText: 'Hapus Semua',
      destructive: true,
    });
    if (ok) {
      clearAllData();
      onClearChats();
      showToast('Seluruh riwayat chat dihapus', 'info');
    }
  };

  const isWebhookReady = webhookStatus === 'connected';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan Inbox"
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
          maxWidth: '540px',
          maxHeight: '90dvh',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: 'var(--bg-sidebar)',
          borderRadius: '14px',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-md)',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid var(--border)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img src={logoImg} alt="AffiChat" style={{ width: '28px', height: '28px', objectFit: 'contain' }} />
            <div>
              <h3 style={{ fontSize: '15.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Pengaturan Gateway &amp; Inbox
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Koneksi REST API &amp; Webhook Live AffiChat
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <form
          onSubmit={handleSave}
          style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}
        >
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            {/* Webhook Status Banner */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '10px 14px',
                borderRadius: '10px',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--bg-muted)',
              }}
            >
              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                Status Listener Webhook
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: isWebhookReady
                    ? 'var(--accent)'
                    : webhookStatus === 'connecting'
                      ? 'var(--warning)'
                      : 'var(--danger)',
                }}
              >
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '9999px',
                    backgroundColor: 'currentColor',
                  }}
                />
                {isWebhookReady
                  ? 'Terhubung'
                  : webhookStatus === 'connecting'
                    ? 'Menghubungkan…'
                    : 'Terputus'}
              </span>
            </div>

            {/* API Key */}
            <div>
              <label style={labelStyle}>
                <Key size={14} color="var(--accent)" /> API Key AffiChat
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="password"
                  placeholder="Tempel API Key dari chat.affidev.com"
                  value={formData.apiKey}
                  onChange={(e) => {
                    setFormData({ ...formData, apiKey: e.target.value });
                    setTestResult(null);
                  }}
                  style={{ ...inputStyle, flex: 1 }}
                />
                <button
                  type="button"
                  disabled={isTestingKey}
                  onClick={handleTestApiKey}
                  style={{
                    minHeight: '42px',
                    padding: '0 14px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-strong)',
                    backgroundColor: 'var(--bg-muted)',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexShrink: 0,
                  }}
                >
                  {isTestingKey ? <Loader2 size={14} className="spin-animate" /> : 'Uji Key'}
                </button>
              </div>
              {testResult && (
                <p
                  style={{
                    marginTop: '6px',
                    fontSize: '12.5px',
                    color: testResult.success ? 'var(--accent)' : 'var(--danger)',
                  }}
                >
                  {testResult.message}
                </p>
              )}
              <a
                href="https://chat.affidev.com/dashboard/api-keys"
                target="_blank"
                rel="noreferrer"
                style={{
                  marginTop: '6px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '12px',
                  color: 'var(--accent)',
                  textDecoration: 'none',
                }}
              >
                Kelola API Key di Dashboard <ExternalLink size={12} />
              </a>
            </div>

            {/* Session ID */}
            <div>
              <label style={labelStyle}>
                <Smartphone size={14} color="var(--accent)" /> ID Sesi WhatsApp (Session ID)
              </label>
              <input
                type="text"
                placeholder="Contoh: default atau affichat_xxxx"
                value={formData.sessionId}
                onChange={(e) => setFormData({ ...formData, sessionId: e.target.value })}
                style={inputStyle}
              />
              <p style={{ marginTop: '5px', fontSize: '12px', color: 'var(--text-muted)' }}>
                Samakan persis dengan ID perangkat di menu <strong>Perangkat</strong> dashboard AffiChat.
              </p>
            </div>

            {/* Webhook Smee URL */}
            <div>
              <label style={labelStyle}>
                <Radio size={14} color="var(--accent)" /> Link Webhook Smee (Untuk Pesan Masuk Live)
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="url"
                  placeholder="https://smee.io/affichat_xxxx"
                  value={formData.smeeChannel}
                  onChange={(e) => setFormData({ ...formData, smeeChannel: e.target.value })}
                  style={{ ...inputStyle, flex: 1 }}
                />
                <button
                  type="button"
                  onClick={handleCopySmee}
                  disabled={!formData.smeeChannel}
                  title="Salin link webhook"
                  aria-label="Salin link webhook"
                  style={{
                    minWidth: '42px',
                    minHeight: '42px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-strong)',
                    backgroundColor: 'var(--bg-muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  {isCopied ? <Check size={16} color="var(--accent)" /> : <Copy size={16} />}
                </button>
              </div>
              <div
                style={{
                  marginTop: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <button
                  type="button"
                  onClick={handleGenerateSmee}
                  style={{
                    minHeight: '34px',
                    padding: '0 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--accent-border)',
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Buat Link Webhook Baru
                </button>
                <a
                  href="https://chat.affidev.com/dashboard/webhooks"
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    textDecoration: 'none',
                  }}
                >
                  Tempel di Menu Webhooks <ExternalLink size={12} />
                </a>
              </div>
            </div>

            {/* Theme + Sound */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '10px',
              }}
            >
              <button
                type="button"
                onClick={() =>
                  setFormData((prev) => ({
                    ...prev,
                    theme: prev.theme === 'dark' ? 'light' : 'dark',
                  }))
                }
                style={{
                  minHeight: '44px',
                  padding: '0 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--bg-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: 500,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  {formData.theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
                  Tampilan
                </span>
                <span style={{ color: 'var(--accent)', fontWeight: 600 }}>
                  {formData.theme === 'dark' ? 'Gelap' : 'Terang'}
                </span>
              </button>

              <label
                style={{
                  minHeight: '44px',
                  padding: '0 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--bg-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: 500,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Volume2 size={15} /> Suara Notifikasi
                </span>
                <input
                  type="checkbox"
                  checked={formData.enableSound}
                  onChange={(e) => setFormData({ ...formData, enableSound: e.target.checked })}
                  style={{ width: '17px', height: '17px', accentColor: 'var(--accent)' }}
                />
              </label>
            </div>

            {/* Security PIN Section */}
            <div
              style={{
                padding: '14px',
                borderRadius: '12px',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--bg-muted)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: 600 }}>
                  {formData.pinHash ? (
                    <ShieldCheck size={16} color="var(--accent)" />
                  ) : (
                    <Lock size={16} color="var(--text-muted)" />
                  )}
                  Kunci Layar PIN Lokal
                </div>
                <span
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 600,
                    color: formData.pinHash ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  {formData.pinHash ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>

              {formData.pinHash ? (
                <>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => handleOpenPinDialog('change')}
                      style={secondaryBtnStyle}
                    >
                      Ubah PIN
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenPinDialog('disable')}
                      style={{ ...secondaryBtnStyle, color: 'var(--danger)' }}
                    >
                      Matikan PIN
                    </button>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                    <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                      Kunci otomatis saat idle:
                    </span>
                    <select
                      value={formData.autoLockMinutes ?? 5}
                      onChange={(e) =>
                        setFormData({ ...formData, autoLockMinutes: Number(e.target.value) })
                      }
                      style={{
                        height: '36px',
                        padding: '0 10px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-strong)',
                        backgroundColor: 'var(--bg-sidebar)',
                        fontSize: '12.5px',
                      }}
                    >
                      <option value={0}>Setiap refresh halaman</option>
                      <option value={5}>Setelah 5 menit</option>
                      <option value={15}>Setelah 15 menit</option>
                      <option value={30}>Setelah 30 menit</option>
                    </select>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOpenPinDialog('setup')}
                  style={secondaryBtnStyle}
                >
                  Aktifkan PIN Keamanan
                </button>
              )}

              {pinDialogMode && (
                <div
                  style={{
                    marginTop: '4px',
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-sidebar)',
                    border: '1px solid var(--border-strong)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  {(pinDialogMode === 'change' || pinDialogMode === 'disable') && (
                    <input
                      type="password"
                      inputMode="numeric"
                      placeholder="Masukkan PIN saat ini"
                      value={oldPinInput}
                      onChange={(e) => setOldPinInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
                      style={inputStyle}
                    />
                  )}
                  {(pinDialogMode === 'setup' || pinDialogMode === 'change') && (
                    <>
                      <input
                        type="password"
                        inputMode="numeric"
                        placeholder="PIN baru (4–8 digit angka)"
                        value={newPinInput}
                        onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
                        style={inputStyle}
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        placeholder="Ulangi PIN baru"
                        value={confirmPinInput}
                        onChange={(e) =>
                          setConfirmPinInput(e.target.value.replace(/\D/g, '').slice(0, 8))
                        }
                        style={inputStyle}
                      />
                    </>
                  )}
                  {pinError && (
                    <p style={{ fontSize: '12px', color: 'var(--danger)' }}>{pinError}</p>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setPinDialogMode(null)}
                      style={secondaryBtnStyle}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyPinAction}
                      style={{
                        minHeight: '36px',
                        padding: '0 14px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: 'var(--accent)',
                        color: '#ffffff',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Terapkan
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Backup & Clear */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" onClick={handleExport} style={{ ...secondaryBtnStyle, flex: 1 }}>
                <Download size={14} /> Cadangkan JSON
              </button>
              <button
                type="button"
                onClick={handleClearAllChats}
                style={{ ...secondaryBtnStyle, flex: 1, color: 'var(--danger)' }}
              >
                <Trash2 size={14} /> Hapus Semua Chat
              </button>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                fontSize: '12px',
                color: 'var(--text-muted)',
              }}
            >
              <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                API Key, ID Sesi, dan riwayat chat hanya disimpan di LocalStorage browser perangkat ini.
              </span>
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              padding: '12px 18px',
              borderTop: '1px solid var(--border)',
              flexShrink: 0,
            }}
          >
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
              Simpan Pengaturan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const labelStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  fontSize: '13px',
  fontWeight: 500,
  color: 'var(--text-primary)',
  marginBottom: '6px',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  height: '42px',
  padding: '0 12px',
  borderRadius: '10px',
  border: '1px solid var(--border-strong)',
  backgroundColor: 'var(--bg-input)',
  color: 'var(--text-primary)',
  fontSize: '13.5px',
  outline: 'none',
};

const secondaryBtnStyle: React.CSSProperties = {
  minHeight: '38px',
  padding: '0 12px',
  borderRadius: '9px',
  border: '1px solid var(--border-strong)',
  backgroundColor: 'var(--bg-sidebar)',
  color: 'var(--text-primary)',
  fontSize: '12.5px',
  fontWeight: 500,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
};
