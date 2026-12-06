import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}

interface UiContextValue {
  showToast: (message: string, type?: ToastType) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const UiContext = createContext<UiContextValue | null>(null);

export const useUi = (): UiContextValue => {
  const ctx = useContext(UiContext);
  if (!ctx) {
    throw new Error('useUi must be used within UiProvider');
  }
  return ctx;
};

let nextToastId = 1;

export const UiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<{
    options: ConfirmOptions;
    resolve: (ok: boolean) => void;
  } | null>(null);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = nextToastId++;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setPendingConfirm({ options, resolve });
    });
  }, []);

  const resolveConfirm = (value: boolean) => {
    if (pendingConfirm) {
      pendingConfirm.resolve(value);
      setPendingConfirm(null);
    }
  };

  return (
    <UiContext.Provider value={{ showToast, confirm }}>
      {children}

      {/* Floating Toast Stack */}
      <div
        aria-live="polite"
        style={{
          position: 'fixed',
          top: '16px',
          right: '16px',
          zIndex: 99990,
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          maxWidth: 'calc(100vw - 32px)',
          width: '340px',
          pointerEvents: 'none',
        }}
      >
        {toasts.map((t) => {
          const icon =
            t.type === 'success' ? (
              <CheckCircle2 size={17} color="var(--accent)" />
            ) : t.type === 'error' ? (
              <XCircle size={17} color="var(--danger)" />
            ) : t.type === 'warning' ? (
              <AlertTriangle size={17} color="var(--warning)" />
            ) : (
              <Info size={17} color="var(--sky)" />
            );

          return (
            <div
              key={t.id}
              className="animate-in"
              style={{
                pointerEvents: 'auto',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '11px 14px',
                borderRadius: '10px',
                backgroundColor: 'var(--bg-sidebar)',
                border: '1px solid var(--border-strong)',
                boxShadow: 'var(--shadow-md)',
                color: 'var(--text-primary)',
                fontSize: '13px',
                lineHeight: 1.4,
              }}
            >
              <span style={{ flexShrink: 0, display: 'inline-flex' }}>{icon}</span>
              <span style={{ flex: 1, minWidth: 0 }}>{t.message}</span>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'inline-flex',
                  borderRadius: '6px',
                }}
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Custom Confirmation Modal */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => resolveConfirm(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99995,
            backgroundColor: 'var(--bg-overlay)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="animate-in"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '400px',
              backgroundColor: 'var(--bg-sidebar)',
              borderRadius: '14px',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-md)',
              padding: '20px',
            }}
          >
            <h3
              style={{
                fontSize: '16px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                marginBottom: '8px',
              }}
            >
              {pendingConfirm.options.title}
            </h3>
            <p
              style={{
                fontSize: '13.5px',
                color: 'var(--text-secondary)',
                lineHeight: 1.55,
                marginBottom: '18px',
              }}
            >
              {pendingConfirm.options.message}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => resolveConfirm(false)}
                style={{
                  minHeight: '44px',
                  padding: '0 16px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-primary)',
                  fontSize: '13.5px',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                {pendingConfirm.options.cancelText || 'Batal'}
              </button>
              <button
                type="button"
                onClick={() => resolveConfirm(true)}
                style={{
                  minHeight: '44px',
                  padding: '0 18px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: pendingConfirm.options.destructive
                    ? 'var(--danger)'
                    : 'var(--accent)',
                  color: '#ffffff',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {pendingConfirm.options.confirmText || 'Ya, Lanjutkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </UiContext.Provider>
  );
};
