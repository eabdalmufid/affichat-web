import React, { useState, useMemo } from 'react';
import {
  Search,
  X,
  MessageSquarePlus,
  Pin,
  BellOff,
  Inbox as InboxIcon,
  SquarePen,
} from 'lucide-react';
import type { Chat } from '../types';
import { formatPhoneDisplay, isGroupJid } from '../utils/phone';
import { ChatAvatar } from './ChatAvatar';
import { waInline } from './WaText';

type TabFilter = 'all' | 'unread' | 'groups' | 'archived';

interface ChatListProps {
  chats: Chat[];
  activeChatId: string | null;
  onSelectChat: (chatId: string) => void;
  onOpenNewChat: () => void;
}

const TABS: Array<[TabFilter, string]> = [
  ['all', 'Semua'],
  ['unread', 'Belum Dibaca'],
  ['groups', 'Grup'],
  ['archived', 'Diarsipkan'],
];

const listTime = (ts: number): string => {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(d)) / 86_400_000);
  if (days === 0) return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  if (days === 1) return 'Kemarin';
  if (days < 7) return d.toLocaleDateString('id-ID', { weekday: 'short' });
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: '2-digit' });
};

export const ChatList: React.FC<ChatListProps> = ({
  chats,
  activeChatId,
  onSelectChat,
  onOpenNewChat,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [tab, setTab] = useState<TabFilter>('all');

  const unreadTotal = useMemo(
    () => chats.filter((c) => !c.archived && c.unreadCount > 0).length,
    [chats]
  );

  const filteredChats = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return chats.filter((chat) => {
      const group = Boolean(chat.isGroup || isGroupJid(chat.id));
      if (tab === 'archived') {
        if (!chat.archived) return false;
      } else {
        if (chat.archived) return false;
        if (tab === 'unread' && chat.unreadCount <= 0) return false;
        if (tab === 'groups' && !group) return false;
      }

      if (!q) return true;
      return (
        chat.name.toLowerCase().includes(q) ||
        chat.phone.toLowerCase().includes(q) ||
        chat.lastMessage.toLowerCase().includes(q)
      );
    });
  }, [chats, searchQuery, tab]);

  const emptyMessage = useMemo(() => {
    if (searchQuery.trim()) return 'Percakapan tidak ditemukan.';
    if (tab === 'unread') return 'Semua pesan sudah terbaca.';
    if (tab === 'groups') return 'Belum ada percakapan grup.';
    if (tab === 'archived') return 'Belum ada obrolan diarsipkan.';
    return 'Belum ada percakapan masuk atau keluar.';
  }, [searchQuery, tab]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {/* Search + New Chat row matching wa-gateway Inbox */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 12px 8px',
          flexShrink: 0,
        }}
      >
        <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: '11px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            placeholder="Cari nama atau nomor…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              height: '38px',
              paddingLeft: '34px',
              paddingRight: searchQuery ? '32px' : '12px',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              backgroundColor: 'var(--bg-muted)',
              fontSize: '13.5px',
              color: 'var(--text-primary)',
              outline: 'none',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              style={{
                position: 'absolute',
                right: '4px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '28px',
                height: '28px',
                borderRadius: '7px',
                border: 'none',
                background: 'transparent',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={onOpenNewChat}
          title="Mulai Obrolan Baru"
          aria-label="Obrolan Baru"
          style={{
            border: '1px solid var(--border)',
            backgroundColor: 'var(--bg-sidebar)',
          }}
        >
          <SquarePen size={17} />
        </button>
      </div>

      {/* 4-Tab Segmented Filter matching wa-gateway */}
      <div style={{ padding: '0 12px 10px', flexShrink: 0 }}>
        <div
          role="tablist"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '2px',
            padding: '3px',
            borderRadius: '10px',
            backgroundColor: 'var(--bg-muted)',
            border: '1px solid var(--border)',
          }}
        >
          {TABS.map(([value, label]) => {
            const active = tab === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(value)}
                style={{
                  minHeight: '32px',
                  padding: '0 4px',
                  borderRadius: '7px',
                  border: 'none',
                  fontSize: '11.5px',
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                  backgroundColor: active ? 'var(--bg-sidebar)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  boxShadow: active ? 'var(--shadow-xs)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  transition: 'background-color 0.15s ease, color 0.15s ease',
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
                {value === 'unread' && unreadTotal > 0 && (
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      color: active ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    {unreadTotal}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat Rows Viewport */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', borderTop: '1px solid var(--border)' }}>
        {filteredChats.length === 0 ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '48px 20px',
              textAlign: 'center',
              color: 'var(--text-muted)',
              gap: '10px',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '9999px',
                backgroundColor: 'var(--bg-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <InboxIcon size={22} />
            </div>
            <p style={{ fontSize: '13.5px', fontWeight: 500, color: 'var(--text-secondary)' }}>
              {emptyMessage}
            </p>
            {tab === 'all' && !searchQuery.trim() && (
              <button
                type="button"
                onClick={onOpenNewChat}
                style={{
                  marginTop: '4px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  minHeight: '40px',
                  padding: '0 14px',
                  borderRadius: '9px',
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'var(--bg-sidebar)',
                  color: 'var(--text-primary)',
                  fontSize: '13px',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                <MessageSquarePlus size={15} />
                Mulai Obrolan Baru
              </button>
            )}
          </div>
        ) : (
          <ul style={{ listStyle: 'none' }}>
            {filteredChats.map((chat) => {
              const active = chat.id === activeChatId;
              const group = Boolean(chat.isGroup || isGroupJid(chat.id));
              const displayName = chat.name || formatPhoneDisplay(chat.phone || chat.id);

              return (
                <li
                  key={chat.id}
                  style={{ borderBottom: '1px solid var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectChat(chat.id)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '11px 14px',
                      border: 'none',
                      textAlign: 'left',
                      cursor: 'pointer',
                      backgroundColor: active ? 'var(--bg-selected)' : 'transparent',
                      transition: 'background-color 0.12s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!active) e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
                    }}
                    onMouseLeave={(e) => {
                      if (!active) e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <ChatAvatar
                      name={displayName}
                      isGroup={group}
                      color={group ? undefined : chat.avatarColor}
                      size={42}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'baseline',
                          justifyContent: 'space-between',
                          gap: '8px',
                          marginBottom: '2px',
                        }}
                      >
                        <span
                          style={{
                            minWidth: 0,
                            flex: 1,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            fontSize: '14px',
                            fontWeight: chat.unreadCount > 0 ? 600 : 500,
                            color: 'var(--text-primary)',
                          }}
                        >
                          {displayName}
                        </span>
                        <span
                          style={{
                            flexShrink: 0,
                            fontSize: '11.5px',
                            color: chat.unreadCount > 0 ? 'var(--accent)' : 'var(--text-muted)',
                            fontWeight: chat.unreadCount > 0 ? 600 : 400,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {listTime(chat.lastTimestamp)}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span
                          style={{
                            minWidth: 0,
                            flex: 1,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            fontSize: '13px',
                            color:
                              chat.unreadCount > 0 ? 'var(--text-primary)' : 'var(--text-secondary)',
                          }}
                        >
                          {chat.lastMessageFromMe && (
                            <span style={{ color: 'var(--text-muted)' }}>Anda: </span>
                          )}
                          {chat.lastMessage ? waInline(chat.lastMessage) : 'Mulai obrolan…'}
                        </span>

                        {chat.muted && (
                          <BellOff
                            size={13}
                            color="var(--text-muted)"
                            style={{ flexShrink: 0 }}
                            aria-label="Dibisukan"
                          />
                        )}
                        {chat.pinned && (
                          <Pin
                            size={13}
                            color="var(--text-muted)"
                            style={{ flexShrink: 0, transform: 'rotate(45deg)' }}
                            aria-label="Disematkan"
                          />
                        )}
                        {chat.unreadCount > 0 && (
                          <span
                            style={{
                              minWidth: '20px',
                              height: '20px',
                              padding: '0 6px',
                              borderRadius: '9999px',
                              backgroundColor: 'var(--accent)',
                              color: '#ffffff',
                              fontSize: '11px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
