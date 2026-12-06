import React, { useState, useEffect } from 'react';
import { ImageOff, ExternalLink, Maximize2, Loader2 } from 'lucide-react';

const blobCache = new Map<string, string>();

interface MediaImageProps {
  src: string;
  alt?: string;
  onPreview?: (src: string) => void;
  style?: React.CSSProperties;
}

export const MediaImage: React.FC<MediaImageProps> = ({
  src,
  alt = 'Foto WhatsApp',
  onPreview,
  style,
}) => {
  const [blobSrc, setBlobSrc] = useState<string>(
    () => blobCache.get(src) || (src.startsWith('blob:') || src.startsWith('data:') ? src : '')
  );
  const [loading, setLoading] = useState<boolean>(!blobSrc);
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    if (!src) {
      setHasError(true);
      setLoading(false);
      return;
    }

    if (blobCache.has(src)) {
      setBlobSrc(blobCache.get(src)!);
      setLoading(false);
      setHasError(false);
      return;
    }

    if (src.startsWith('blob:') || src.startsWith('data:')) {
      setBlobSrc(src);
      setLoading(false);
      setHasError(false);
      return;
    }

    setLoading(true);
    setHasError(false);

    fetch(src)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        blobCache.set(src, objectUrl);

        if (isMounted) {
          setBlobSrc(objectUrl);
          setLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setHasError(true);
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [src]);

  if (hasError) {
    return (
      <div
        style={{
          padding: '10px 12px',
          backgroundColor: 'var(--bg-muted)',
          borderRadius: '10px',
          border: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          fontSize: '12px',
          color: 'var(--text-muted)',
          maxWidth: '280px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 500 }}>
          <ImageOff size={15} />
          <span>Media tidak lagi tersedia</span>
        </div>
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            color: 'var(--accent)',
            fontSize: '11.5px',
            textDecoration: 'none',
          }}
        >
          <ExternalLink size={12} /> Buka tautan
        </a>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        style={{
          width: '240px',
          height: '170px',
          maxWidth: '100%',
          borderRadius: '10px',
          backgroundColor: 'var(--bg-muted)',
          border: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          color: 'var(--text-muted)',
          fontSize: '12px',
        }}
      >
        <Loader2 size={20} className="spin-animate" color="var(--accent)" />
        <span>Memuat gambar…</span>
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'relative',
        maxWidth: '290px',
        borderRadius: '10px',
        overflow: 'hidden',
        cursor: 'pointer',
        backgroundColor: 'var(--bg-muted)',
        ...style,
      }}
      onClick={() => onPreview?.(blobSrc || src)}
    >
      <img
        src={blobSrc}
        alt={alt}
        loading="lazy"
        onError={() => setHasError(true)}
        style={{
          display: 'block',
          width: '100%',
          maxHeight: '320px',
          objectFit: 'cover',
          borderRadius: '10px',
          userSelect: 'none',
        }}
      />
      <div
        title="Perbesar Foto"
        style={{
          position: 'absolute',
          top: '8px',
          right: '8px',
          padding: '5px',
          borderRadius: '8px',
          backgroundColor: 'rgba(15, 23, 42, 0.55)',
          color: '#ffffff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Maximize2 size={12} />
      </div>
    </div>
  );
};
