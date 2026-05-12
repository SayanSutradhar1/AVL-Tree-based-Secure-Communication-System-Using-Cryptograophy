import { useState, useEffect, useCallback } from 'react';
import socket from '../socket/socket';
import { getGroupMessages } from '../api/messageApi';
import { listUsers } from '../api/userApi';
import { leaveGroup as apiLeaveGroup } from '../api/groupApi';
import type { ChatMessage, GroupSnapshot, UserData, RawMessage } from '../types';

interface UseGroupChatReturn {
  groupInfo: GroupSnapshot | null;
  userMap: Record<string, string>;
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  sendMessage: (text: string) => void;
  decryptMessage: (msg: ChatMessage) => void;
  leaveGroup: () => Promise<void>;
}

/**
 * Manages all group chat state and socket lifecycle for one group room.
 *
 * KEY DESIGN:
 * - The cleanup function NEVER emits `group:leave` — that only happens from
 *   the explicit leaveGroup() action to avoid React StrictMode's double-invoke
 *   of effects accidentally removing the user from the AVL tree.
 * - The socket singleton stays connected while the user is in the chat.
 */
export function useGroupChat(
  groupId: string | undefined,
  user: UserData | null,
  onDissolved?: () => void,
): UseGroupChatReturn {
  const [groupInfo, setGroupInfo] = useState<GroupSnapshot | null>(null);
  const [userMap, setUserMap]     = useState<Record<string, string>>({});
  const [messages,  setMessages]  = useState<ChatMessage[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState<string | null>(null);

  useEffect(() => {
    if (!groupId || !user) return;

    setLoading(true);
    setError(null);
    setGroupInfo(null);
    setMessages([]);

    // Load history and users for the tree map
    Promise.all([
      getGroupMessages(groupId),
      listUsers()
    ])
      .then(([msgRes, usersRes]) => {
        const hist: ChatMessage[] = (msgRes.data.messages ?? []).map((m: RawMessage) => ({
          messageId:        m._id,
          sender:           typeof m.sender === 'object' && m.sender !== null
                              ? (m.sender as { username: string }).username
                              : (m.sender as string) ?? '',
          encryptedPayload: m.encryptedPayload,
          keyEpoch:         m.keyEpoch,
          time:             new Date(m.createdAt).toLocaleTimeString(),
          plaintext:        null,
          isDecrypting:     false,
        }));
        setMessages(hist.reverse());
        
        const map: Record<string, string> = {};
        usersRes.data.forEach((u: any) => {
          const id = u._id || u.userId;
          if (id) map[id] = u.username;
        });
        setUserMap(map);
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    // Connect and subscribe to room (idempotent on server)
    if (!socket.connected) socket.connect();
    socket.emit('group:join', { groupId, userId: user.userId });

    const onUpdated    = (snap: GroupSnapshot) => setGroupInfo(snap);
    const onDissolved_ = ({ groupId: gid }: { groupId: string }) => {
      if (gid === groupId) onDissolved?.();
    };
    const onReceived = (msg: ChatMessage) =>
      setMessages(prev => [...prev, { ...msg, plaintext: msg.plaintext || null, isDecrypting: false }]);

    const onDecrypted = ({ messageId, decryptedText }: { messageId: string; decryptedText: string }) =>
      setMessages(prev => prev.map(m =>
        m.messageId === messageId ? { ...m, plaintext: decryptedText, isDecrypting: false } : m
      ));

    const onError = ({ message }: { message: string }) => setError(message);

    socket.on('group:updated',     onUpdated);
    socket.on('group:dissolved',   onDissolved_);
    socket.on('message:received',  onReceived);
    socket.on('message:decrypted', onDecrypted);
    socket.on('error',             onError);

    return () => {
      // ⚠️ Do NOT emit group:leave here — React StrictMode runs cleanup
      // immediately after mount which would remove the user from the AVL tree.
      // group:leave is only emitted from the explicit leaveGroup() callback.
      socket.off('group:updated',     onUpdated);
      socket.off('group:dissolved',   onDissolved_);
      socket.off('message:received',  onReceived);
      socket.off('message:decrypted', onDecrypted);
      socket.off('error',             onError);
    };
  }, [groupId, user?.userId, onDissolved]);

  const sendMessage = useCallback((text: string) => {
    if (!text.trim() || !user) return;
    socket.emit('message:send', { groupId, userId: user.userId, message: text });
  }, [groupId, user]);

  const decryptMessage = useCallback((msg: ChatMessage) => {
    setMessages(prev => prev.map(m =>
      m.messageId === msg.messageId ? { ...m, isDecrypting: true } : m
    ));
    socket.emit('message:decrypt', {
      groupId,
      userId:           user?.userId,
      messageId:        msg.messageId,
      encryptedPayload: msg.encryptedPayload,
    });
  }, [groupId, user]);

  /** Explicitly leave the group — calls API and disconnects socket. */
  const leaveGroup = useCallback(async () => {
    if (!groupId || !user?.userId) return;
    try {
      await apiLeaveGroup(groupId, user.userId);
    } catch (err) {
      console.error('Failed to leave group:', err);
    } finally {
      socket.disconnect();
    }
  }, [groupId, user]);

  return { groupInfo, userMap, messages, loading, error, sendMessage, decryptMessage, leaveGroup };
}
