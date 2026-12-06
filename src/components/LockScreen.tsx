import React, { useState, useEffect, useRef } from 'react';
import { Lock, Delete, AlertCircle } from 'lucide-react';
import { verifyPin } from '../utils/security';
import logoImg from '../assets/logo-nobg.png';

interface LockScreenProps {
  pinHash: string;
  onUnlock: () => void;
  onResetApp: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  pinHash,
  onUnlock,
  onResetApp,
}) => {
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  const handleDigitPress = (digit: string) => {
    if (cooldownSeconds > 0) return;
    if (pin.length < 8) {
      setPin((prev) => prev + digit);
      setErrorMsg(null);
    }
  };

  const handleBackspace = () => {
    if (cooldownSeconds > 0) return;
    setPin((prev) => prev.slice(0, -1));
    setErrorMsg(null);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (cooldownSeconds > 0 || !pin) return;

    const isValid = await verifyPin(pin, pinHash);
    if (isValid) {
      setPin('');
      setErrorMsg(null);
      setFailedAttempts(0);
      onUnlock();
      return;
    }

    const newAttempts = failedAttempts + 1;
    setFailedAttempts(newAttempts);
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 450);
    setPin('');

    if (newAttempts >= 5) {
      setCooldownSeconds(30);
      setErrorMsg('Terlalu banyak percobaan salah. Silakan tunggu 30 detik.');
    } else {
      setErrorMsg(`PIN salah (${5 - newAttempts} kesempatan tersisa).`);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'var(--bg-app)',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '350px',
          backgroundColor: 'var(--bg-sidebar)',
          border: '1px solid var(--border)',
          borderRadius: '18px',
          padding: '28px 22px 24px',
          boxShadow: 'var(--shadow-md)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '14px',
            backgroundColor: 'var(--accent-soft)',
            border: '1px solid var(--accent-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '14px',
          }}
        >
          <img src={logoImg} alt="AffiChat" style={{ width: '34px', height: '34px', objectFit: 'contain' }} />
        </div>

        <h2
          style={{
            fontSize: '18px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            marginBottom: '4px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <Lock size={16} color="var(--accent)" /> Layar Terkunci
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
          Masukkan PIN untuk membuka AffiChat Inbox
        </p>

        {/* PIN Dots + Hidden Keyboard Input */}
        <form
          onSubmit={handleSubmit}
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            marginBottom: '18px',
          }}
        >
          <input
            ref={inputRef}
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/\D/g, '').slice(0, 8);
              setPin(cleaned);
              setErrorMsg(null);
            }}
            style={{ position: 'absolute', opacity: 0, width: '1px', height: '1px', pointerEvents: 'none' }}
          />
          <div
            onClick={() => inputRef.current?.focus()}
            style={{
              display: 'flex',
              gap: '10px',
              minHeight: '32px',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'text',
              transform: isShaking ? 'translateX(6px)' : 'none',
              transition: 'transform 0.1s ease',
            }}
          >
            {Array.from({ length: Math.max(4, Math.min(8, pin.length || 4)) }).map((_, idx) => {
              const filled = idx < pin.length;
              return (
                <span
                  key={idx}
                  style={{
                    width: '14px',
                    height: '14px',
                    borderRadius: '9999px',
                    backgroundColor: filled ? 'var(--accent)' : 'transparent',
                    border: `2px solid ${filled ? 'var(--accent)' : 'var(--border-strong)'}`,
                    transition: 'all 0.12s ease',
                  }}
                />
              );
            })}
          </div>
        </form>

        {errorMsg && (
          <div
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: '9px',
              backgroundColor: 'var(--danger-soft)',
              color: 'var(--danger)',
              fontSize: '12px',
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <AlertCircle size={14} /> {errorMsg}
          </div>
        )}

        {/* Numeric Keypad */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '10px',
            width: '100%',
            marginBottom: '16px',
          }}
        >
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={cooldownSeconds > 0}
              onClick={() => handleDigitPress(digit)}
              style={{
                height: '52px',
                borderRadius: '11px',
                backgroundColor: 'var(--bg-muted)',
                border: '1px solid var(--border)',
                color: 'var(--text-primary)',
                fontSize: '19px',
                fontWeight: 600,
                cursor: cooldownSeconds > 0 ? 'not-allowed' : 'pointer',
              }}
            >
              {digit}
            </button>
          ))}

          <div />

          <button
            type="button"
            disabled={cooldownSeconds > 0}
            onClick={() => handleDigitPress('0')}
            style={{
              height: '52px',
              borderRadius: '11px',
              backgroundColor: 'var(--bg-muted)',
              border: '1px solid var(--border)',
              color: 'var(--text-primary)',
              fontSize: '19px',
              fontWeight: 600,
              cursor: cooldownSeconds > 0 ? 'not-allowed' : 'pointer',
            }}
          >
            0
          </button>

          <button
            type="button"
            disabled={cooldownSeconds > 0 || pin.length === 0}
            onClick={handleBackspace}
            aria-label="Hapus digit"
            style={{
              height: '52px',
              borderRadius: '11px',
              backgroundColor: 'var(--bg-muted)',
              border: '1px solid var(--border)',
              color: pin.length > 0 ? 'var(--text-primary)' : 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: pin.length > 0 && cooldownSeconds === 0 ? 'pointer' : 'default',
            }}
          >
            <Delete size={20} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleSubmit()}
          disabled={cooldownSeconds > 0 || pin.length === 0}
          style={{
            width: '100%',
            height: '44px',
            borderRadius: '10px',
            backgroundColor:
              pin.length > 0 && cooldownSeconds === 0 ? 'var(--accent)' : 'var(--bg-muted)',
            color: pin.length > 0 && cooldownSeconds === 0 ? '#ffffff' : 'var(--text-muted)',
            fontSize: '14px',
            fontWeight: 600,
            border: 'none',
            cursor: pin.length > 0 && cooldownSeconds === 0 ? 'pointer' : 'default',
            marginBottom: '12px',
          }}
        >
          {cooldownSeconds > 0 ? `Tunggu ${cooldownSeconds} dtk…` : 'Buka Kunci'}
        </button>

        {!showResetConfirm ? (
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            style={{
              minHeight: '36px',
              padding: '0 8px',
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: '12.5px',
              cursor: 'pointer',
              textDecoration: 'underline',
            }}
          >
            Lupa PIN keamanan?
          </button>
        ) : (
          <div
            style={{
              width: '100%',
              marginTop: '6px',
              padding: '12px',
              borderRadius: '10px',
              backgroundColor: 'var(--danger-soft)',
              textAlign: 'left',
            }}
          >
            <p style={{ fontSize: '12px', color: 'var(--text-primary)', lineHeight: 1.45, marginBottom: '10px' }}>
              Untuk mereset PIN, semua data lokal di browser ini akan dibersihkan. Akun WhatsApp Anda di gateway tetap aman.
            </p>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                style={{
                  minHeight: '36px',
                  padding: '0 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'var(--bg-sidebar)',
                  fontSize: '12.5px',
                  cursor: 'pointer',
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onResetApp}
                style={{
                  minHeight: '36px',
                  padding: '0 12px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: 'var(--danger)',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Reset Data Lokal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
