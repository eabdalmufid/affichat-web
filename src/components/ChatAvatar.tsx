import React from 'react';
import { Users, UserRound } from 'lucide-react';

interface ChatAvatarProps {
  name?: string;
  isGroup?: boolean;
  size?: number;
  color?: string;
}

function getInitials(name?: string): string {
  const clean = (name || '').trim();
  if (!clean) return '';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export const ChatAvatar: React.FC<ChatAvatarProps> = ({
  name,
  isGroup = false,
  size = 42,
  color,
}) => {
  const initials = getInitials(name);
  const hasRealInitials = initials && !/^[\d+]+$/.test(initials);

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '9999px',
        backgroundColor: isGroup
          ? 'var(--accent-soft)'
          : color || 'var(--bg-muted)',
        border: isGroup ? '1px solid var(--accent-border)' : '1px solid var(--border)',
        color: isGroup ? 'var(--accent)' : color ? '#ffffff' : 'var(--text-secondary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 600,
        fontSize: size >= 64 ? '24px' : size <= 32 ? '12px' : '14px',
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      {isGroup ? (
        <Users size={Math.round(size * 0.45)} />
      ) : hasRealInitials ? (
        initials
      ) : (
        <UserRound size={Math.round(size * 0.48)} />
      )}
    </div>
  );
};
