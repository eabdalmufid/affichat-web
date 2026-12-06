import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { AppSettings, Chat, Message, MessageQuote } from './types';
import {
  loadSettings,
  saveSettings,
  loadChats,
  saveChats,
  loadMessages,
  saveMessages,
  sortChats,
  checkIsAppLocked,
  touchLastActive,
  clearLastActive,
} from './utils/storage';
import {
  getAvatarColor,
  isGroupJid,
  normalizePhoneNumber,
  toJid,
} from './utils/phone';
import { playNotificationSound } from './utils/sound';
import { WebhookReceiver } from './services/webhookReceiver';
import type { ParsedWebhookMessage, WebhookStatus } from './services/webhookReceiver';
import { GatewayApiClient } from './services/gatewayApi';

import { SidebarHeader } from './components/SidebarHeader';
import { ChatList } from './components/ChatList';
import { ChatArea } from './components/ChatArea';
import { EmptyChat } from './components/EmptyChat';
import { SettingsModal } from './components/SettingsModal';
import { NewChatModal } from './components/NewChatModal';
import { LockScreen } from './components/LockScreen';
import { useUi } from './components/ToastProvider';

export const App: React.FC = () => {
  const { showToast } = useUi();

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [isLocked, setIsLocked] = useState<boolean>(() => checkIsAppLocked(loadSettings()));
  const [chats, setChats] = useState<Chat[]>(() => loadChats());
  const [messagesMap, setMessagesMap] = useState<Record<string, Message[]>>(() => loadMessages());
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [webhookStatus, setWebhookStatus] = useState<WebhookStatus>('disconnected');
  const [isSending, setIsSending] = useState(false);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');

  const activeChatIdRef = useRef<string | null>(activeChatId);
  const settingsRef = useRef<AppSettings>(settings);
  const receiverRef = useRef<WebhookReceiver | null>(null);

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  useEffect(() => {
    settingsRef.current = settings;
    const theme = settings.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
  }, [settings]);

  // PIN auto-lock monitor
  useEffect(() => {
    if (!settings.pinHash || isLocked) return;

    const handleActivity = () => touchLastActive();
    touchLastActive();

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, handleActivity, { passive: true }));

    const interval = setInterval(() => {
      if (checkIsAppLocked(settingsRef.current)) {
        setIsLocked(true);
      }
    }, 30_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleActivity));
      clearInterval(interval);
    };
  }, [settings.pinHash, settings.autoLockMinutes, isLocked]);

  // Incoming webhook handler (supports incoming & outgoing sync from phone/bot)
  const handleIncomingMessage = useCallback((parsed: ParsedWebhookMessage) => {
    const currentSettings = settingsRef.current;

    if (
      parsed.sessionId &&
      currentSettings.sessionId &&
      parsed.sessionId !== currentSettings.sessionId
    ) {
      return;
    }

    const { chatId, senderPhone, senderName, isGroup, message } = parsed;
    const isCurrentlyActive = activeChatIdRef.current === chatId;

    let inserted = false;

    setMessagesMap((prev) => {
      const existingList = prev[chatId] || [];
      if (existingList.some((m) => m.id === message.id)) {
        return prev;
      }
      inserted = true;
      const updatedList = [...existingList, message];
      const next = { ...prev, [chatId]: updatedList };
      saveMessages(next);
      return next;
    });

    if (!inserted && message.fromMe) {
      return;
    }

    setChats((prevChats) => {
      const existingIndex = prevChats.findIndex((c) => c.id === chatId);
      const targetChat = existingIndex >= 0 ? prevChats[existingIndex] : null;
      const isMuted = Boolean(targetChat?.muted);

      if (!message.fromMe && currentSettings.enableSound && !isMuted) {
        playNotificationSound();
      }

      if (targetChat) {
        const updatedChat: Chat = {
          ...targetChat,
          isGroup: targetChat.isGroup ?? isGroup,
          name:
            !message.fromMe && !isGroup && senderName && senderName !== senderPhone
              ? senderName
              : targetChat.name,
          lastMessage: message.text,
          lastMessageFromMe: message.fromMe,
          lastTimestamp: message.timestamp,
          archived: message.fromMe ? targetChat.archived : false,
          unreadCount:
            isCurrentlyActive || message.fromMe
              ? targetChat.unreadCount
              : targetChat.unreadCount + 1,
        };
        const rest = prevChats.filter((c) => c.id !== chatId);
        const sorted = sortChats([updatedChat, ...rest]);
        saveChats(sorted);
        return sorted;
      }

      const newChat: Chat = {
        id: chatId,
        phone: isGroup ? chatId : senderPhone,
        name: senderName || senderPhone,
        isGroup,
        lastMessage: message.text,
        lastMessageFromMe: message.fromMe,
        lastTimestamp: message.timestamp,
        unreadCount: isCurrentlyActive || message.fromMe ? 0 : 1,
        avatarColor: getAvatarColor(chatId),
      };
      const sorted = sortChats([newChat, ...prevChats]);
      saveChats(sorted);
      return sorted;
    });
  }, []);

  // Live Smee SSE connection
  useEffect(() => {
    if (receiverRef.current) {
      receiverRef.current.disconnect();
      receiverRef.current = null;
    }

    if (!settings.smeeChannel) {
      setWebhookStatus('disconnected');
      return;
    }

    const receiver = new WebhookReceiver(
      settings.smeeChannel,
      handleIncomingMessage,
      (status) => setWebhookStatus(status),
      (sessionState, sid) => {
        if (sid && settingsRef.current.sessionId && sid !== settingsRef.current.sessionId) return;
        showToast(
          `Status perangkat WhatsApp: ${sessionState}`,
          sessionState === 'connected' ? 'success' : 'warning'
        );
      }
    );

    receiver.connect();
    receiverRef.current = receiver;

    return () => receiver.disconnect();
  }, [settings.smeeChannel, handleIncomingMessage, showToast]);

  const handleSelectChat = (chatId: string) => {
    setActiveChatId(chatId);
    setMobileView('chat');

    setChats((prev) => {
      const updated = prev.map((c) => (c.id === chatId ? { ...c, unreadCount: 0 } : c));
      saveChats(updated);
      return updated;
    });
  };

  const handleStartNewChat = (phoneOrJid: string, name?: string) => {
    const cleanTarget = normalizePhoneNumber(phoneOrJid);
    const chatId = toJid(cleanTarget);
    const group = isGroupJid(chatId);

    setChats((prev) => {
      const existing = prev.find((c) => c.id === chatId);
      if (existing) {
        if (name && name !== existing.name) {
          const updated = prev.map((c) => (c.id === chatId ? { ...c, name } : c));
          saveChats(updated);
          return updated;
        }
        return prev;
      }

      const newChat: Chat = {
        id: chatId,
        phone: group ? chatId : cleanTarget,
        name: name || cleanTarget,
        isGroup: group,
        lastMessage: '',
        lastTimestamp: Date.now(),
        unreadCount: 0,
        avatarColor: getAvatarColor(chatId),
      };
      const sorted = sortChats([newChat, ...prev]);
      saveChats(sorted);
      return sorted;
    });

    setActiveChatId(chatId);
    setMobileView('chat');
  };

  const appendOutgoingMessage = (
    chatId: string,
    msg: Message,
    snippet: string
  ) => {
    setMessagesMap((prev) => {
      const list = prev[chatId] || [];
      const updated = { ...prev, [chatId]: [...list, msg] };
      saveMessages(updated);
      return updated;
    });

    setChats((prev) => {
      const updated = sortChats(
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                lastMessage: snippet,
                lastMessageFromMe: true,
                lastTimestamp: msg.timestamp,
              }
            : c
        )
      );
      saveChats(updated);
      return updated;
    });
  };

  const finalizeOutgoingStatus = (
    chatId: string,
    tempId: string,
    success: boolean,
    realId?: string
  ) => {
    setMessagesMap((prev) => {
      const list = prev[chatId] || [];
      const updatedList = list.map((m) =>
        m.id === tempId
          ? {
              ...m,
              id: success && realId ? realId : tempId,
              status: success ? ('sent' as const) : ('failed' as const),
            }
          : m
      );
      const updated = { ...prev, [chatId]: updatedList };
      saveMessages(updated);
      return updated;
    });
  };

  const handleSendMessage = async (
    text: string,
    quoted?: MessageQuote
  ): Promise<{ success: boolean; error?: string }> => {
    if (!activeChatId) return { success: false, error: 'Tidak ada percakapan aktif' };
    const currentChat = chats.find((c) => c.id === activeChatId);
    if (!currentChat) return { success: false, error: 'Kontak tidak ditemukan' };

    const tempId = `outgoing_${Date.now()}`;
    const outgoingMsg: Message = {
      id: tempId,
      chatId: activeChatId,
      fromMe: true,
      text,
      timestamp: Date.now(),
      status: 'pending',
      quoted,
    };

    appendOutgoingMessage(activeChatId, outgoingMsg, text);
    setIsSending(true);
    const res = await GatewayApiClient.sendTextMessage(settings, {
      to: currentChat.isGroup ? currentChat.id : currentChat.phone,
      text,
    });
    setIsSending(false);
    finalizeOutgoingStatus(activeChatId, tempId, res.success, res.messageId);
    return res.success ? { success: true } : { success: false, error: res.error };
  };

  const handleSendImage = async (
    dataUrl: string,
    caption?: string,
    quoted?: MessageQuote
  ): Promise<{ success: boolean; error?: string }> => {
    if (!activeChatId) return { success: false, error: 'Tidak ada percakapan aktif' };
    const currentChat = chats.find((c) => c.id === activeChatId);
    if (!currentChat) return { success: false, error: 'Kontak tidak ditemukan' };

    const tempId = `outgoing_img_${Date.now()}`;
    const snippet = caption || '[Foto]';
    appendOutgoingMessage(
      activeChatId,
      {
        id: tempId,
        chatId: activeChatId,
        fromMe: true,
        text: snippet,
        timestamp: Date.now(),
        status: 'pending',
        media: { image: dataUrl },
        quoted,
      },
      snippet
    );

    setIsSending(true);
    const res = await GatewayApiClient.sendImageMessage(settings, {
      to: currentChat.isGroup ? currentChat.id : currentChat.phone,
      image: dataUrl,
      caption: caption || '',
    });
    setIsSending(false);
    finalizeOutgoingStatus(activeChatId, tempId, res.success, res.messageId);
    return res.success ? { success: true } : { success: false, error: res.error };
  };

  const handleSendVideo = async (
    dataUrl: string,
    caption?: string,
    quoted?: MessageQuote
  ): Promise<{ success: boolean; error?: string }> => {
    if (!activeChatId) return { success: false, error: 'Tidak ada percakapan aktif' };
    const currentChat = chats.find((c) => c.id === activeChatId);
    if (!currentChat) return { success: false, error: 'Kontak tidak ditemukan' };

    const tempId = `outgoing_vid_${Date.now()}`;
    const snippet = caption || '[Video]';
    appendOutgoingMessage(
      activeChatId,
      {
        id: tempId,
        chatId: activeChatId,
        fromMe: true,
        text: snippet,
        timestamp: Date.now(),
        status: 'pending',
        media: { video: dataUrl },
        quoted,
      },
      snippet
    );

    setIsSending(true);
    const res = await GatewayApiClient.sendVideoMessage(settings, {
      to: currentChat.isGroup ? currentChat.id : currentChat.phone,
      video: dataUrl,
      caption: caption || '',
    });
    setIsSending(false);
    finalizeOutgoingStatus(activeChatId, tempId, res.success, res.messageId);
    return res.success ? { success: true } : { success: false, error: res.error };
  };

  const handleSendDocument = async (
    dataUrl: string,
    filename: string,
    caption?: string,
    quoted?: MessageQuote
  ): Promise<{ success: boolean; error?: string }> => {
    if (!activeChatId) return { success: false, error: 'Tidak ada percakapan aktif' };
    const currentChat = chats.find((c) => c.id === activeChatId);
    if (!currentChat) return { success: false, error: 'Kontak tidak ditemukan' };

    const tempId = `outgoing_doc_${Date.now()}`;
    const snippet = caption || `[Dokumen: ${filename}]`;
    appendOutgoingMessage(
      activeChatId,
      {
        id: tempId,
        chatId: activeChatId,
        fromMe: true,
        text: snippet,
        timestamp: Date.now(),
        status: 'pending',
        media: { document: dataUrl, filename },
        quoted,
      },
      snippet
    );

    setIsSending(true);
    const res = await GatewayApiClient.sendDocumentMessage(settings, {
      to: currentChat.isGroup ? currentChat.id : currentChat.phone,
      document: dataUrl,
      filename,
      caption: caption || '',
    });
    setIsSending(false);
    finalizeOutgoingStatus(activeChatId, tempId, res.success, res.messageId);
    return res.success ? { success: true } : { success: false, error: res.error };
  };

  const handleDeleteMessage = async (
    messageId: string,
    mode: 'forEveryone' | 'forMe'
  ): Promise<{ success: boolean; error?: string }> => {
    if (!activeChatId) return { success: false, error: 'Tidak ada percakapan aktif' };
    const currentChat = chats.find((c) => c.id === activeChatId);
    if (!currentChat) return { success: false, error: 'Kontak tidak ditemukan' };

    if (mode === 'forEveryone') {
      setIsSending(true);
      const res = await GatewayApiClient.deleteMessage(settings, {
        to: currentChat.isGroup ? currentChat.id : currentChat.phone,
        messageId,
      });
      setIsSending(false);
      if (!res.success) {
        return { success: false, error: res.error || 'Gagal menarik pesan dari server' };
      }

      setMessagesMap((prev) => {
        const list = prev[activeChatId] || [];
        const updatedList = list.map((m) =>
          m.id === messageId
            ? { ...m, revoked: true, text: 'Pesan ini telah ditarik / dihapus', media: undefined }
            : m
        );
        const updated = { ...prev, [activeChatId]: updatedList };
        saveMessages(updated);
        return updated;
      });
      return { success: true };
    }

    setMessagesMap((prev) => {
      const list = prev[activeChatId] || [];
      const updated = { ...prev, [activeChatId]: list.filter((m) => m.id !== messageId) };
      saveMessages(updated);
      return updated;
    });
    return { success: true };
  };

  const updateChatFlag = (chatId: string, updater: (c: Chat) => Chat, toastMsg?: string) => {
    setChats((prev) => {
      const updated = sortChats(prev.map((c) => (c.id === chatId ? updater(c) : c)));
      saveChats(updated);
      return updated;
    });
    if (toastMsg) showToast(toastMsg, 'info');
  };

  const handleTogglePin = (chatId: string) => {
    const target = chats.find((c) => c.id === chatId);
    updateChatFlag(
      chatId,
      (c) => ({ ...c, pinned: !c.pinned }),
      target?.pinned ? 'Sematan chat dilepas' : 'Chat disematkan'
    );
  };

  const handleToggleMute = (chatId: string) => {
    const target = chats.find((c) => c.id === chatId);
    updateChatFlag(
      chatId,
      (c) => ({ ...c, muted: !c.muted }),
      target?.muted ? 'Notifikasi obrolan dibunyikan' : 'Notifikasi obrolan dibisukan'
    );
  };

  const handleToggleArchive = (chatId: string) => {
    const target = chats.find((c) => c.id === chatId);
    const archiving = !target?.archived;
    updateChatFlag(
      chatId,
      (c) => ({ ...c, archived: archiving }),
      archiving ? 'Obrolan diarsipkan' : 'Obrolan dikeluarkan dari arsip'
    );
    if (archiving && activeChatId === chatId) {
      setActiveChatId(null);
      setMobileView('list');
    }
  };

  const handleClearChat = (chatId: string) => {
    setMessagesMap((prev) => {
      const next = { ...prev, [chatId]: [] };
      saveMessages(next);
      return next;
    });
    setChats((prev) => {
      const updated = prev.map((c) =>
        c.id === chatId ? { ...c, lastMessage: '', lastMessageFromMe: false } : c
      );
      saveChats(updated);
      return updated;
    });
  };

  const handleDeleteChat = (chatId: string) => {
    setMessagesMap((prev) => {
      const next = { ...prev };
      delete next[chatId];
      saveMessages(next);
      return next;
    });
    setChats((prev) => {
      const next = prev.filter((c) => c.id !== chatId);
      saveChats(next);
      return next;
    });
    if (activeChatId === chatId) {
      setActiveChatId(null);
      setMobileView('list');
    }
  };

  const handleSaveSettings = (newSettings: AppSettings) => {
    touchLastActive();
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleToggleTheme = () => {
    const nextTheme: 'light' | 'dark' = settings.theme === 'dark' ? 'light' : 'dark';
    const next = { ...settings, theme: nextTheme };
    setSettings(next);
    saveSettings(next);
  };

  const activeChat = chats.find((c) => c.id === activeChatId) || null;
  const activeMessages = activeChatId ? messagesMap[activeChatId] || [] : [];

  return (
    <div className="inbox-shell">
      {isLocked && settings.pinHash && (
        <LockScreen
          pinHash={settings.pinHash}
          onUnlock={() => {
            touchLastActive();
            setIsLocked(false);
          }}
          onResetApp={() => {
            localStorage.clear();
            setSettings(loadSettings());
            setChats([]);
            setMessagesMap({});
            setActiveChatId(null);
            setIsLocked(false);
          }}
        />
      )}

      {/* Left Sidebar (List & Search & Tabs matching wa-gateway Inbox) */}
      <aside className={`inbox-sidebar ${mobileView === 'chat' ? 'pane-hidden-mobile' : ''}`}>
        <SidebarHeader
          sessionId={settings.sessionId}
          webhookStatus={webhookStatus}
          onOpenSettings={() => setIsSettingsOpen(true)}
          hasPin={Boolean(settings.pinHash)}
          onLockNow={() => {
            clearLastActive();
            setIsLocked(true);
          }}
          theme={settings.theme === 'dark' ? 'dark' : 'light'}
          onToggleTheme={handleToggleTheme}
        />
        <ChatList
          chats={chats}
          activeChatId={activeChatId}
          onSelectChat={handleSelectChat}
          onOpenNewChat={() => setIsNewChatOpen(true)}
        />
      </aside>

      {/* Main Conversation Section */}
      <section className={`inbox-main ${mobileView === 'list' ? 'pane-hidden-mobile' : ''}`}>
        {activeChat ? (
          <ChatArea
            key={activeChat.id}
            chat={activeChat}
            messages={activeMessages}
            settings={settings}
            isSending={isSending}
            onSendMessage={handleSendMessage}
            onSendImage={handleSendImage}
            onSendVideo={handleSendVideo}
            onSendDocument={handleSendDocument}
            onDeleteMessage={handleDeleteMessage}
            onBackMobile={() => setMobileView('list')}
            onTogglePin={handleTogglePin}
            onToggleMute={handleToggleMute}
            onToggleArchive={handleToggleArchive}
            onClearChat={handleClearChat}
            onDeleteChat={handleDeleteChat}
            onOpenDirectChat={handleStartNewChat}
          />
        ) : (
          <EmptyChat
            onOpenSettings={() => setIsSettingsOpen(true)}
            onOpenNewChat={() => setIsNewChatOpen(true)}
            isConfigured={Boolean(settings.apiKey.trim())}
          />
        )}
      </section>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
        webhookStatus={webhookStatus}
        onClearChats={() => {
          setChats([]);
          setMessagesMap({});
          setActiveChatId(null);
          setMobileView('list');
        }}
      />

      <NewChatModal
        isOpen={isNewChatOpen}
        onClose={() => setIsNewChatOpen(false)}
        onStartChat={handleStartNewChat}
        settings={settings}
      />
    </div>
  );
};

export default App;
