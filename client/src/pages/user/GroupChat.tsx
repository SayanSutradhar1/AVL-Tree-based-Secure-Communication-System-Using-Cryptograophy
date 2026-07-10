import { useEffect, useRef, useCallback, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageSquare, GitBranch, X } from 'lucide-react';
import { useUser } from '../../context/UserContext';
import { useGroupChat } from '../../hooks/useGroupChat';
import MessageBubble from '../../components/user/MessageBubble';
import MessageInput from '../../components/user/MessageInput';
import GroupSidebar from '../../components/user/GroupSidebar';
import Spinner from '../../components/shared/Spinner';
import AVLTreeFlow from '../../components/avl/AVLTreeFlow';
import GroupFileTransfer from '../../components/user/GroupFileTransfer';

export default function GroupChat() {
  const { groupId } = useParams<{ groupId: string }>();
  const { user } = useUser();
  const navigate = useNavigate();
  const bottomRef = useRef<HTMLDivElement>(null);
  const [showTree, setShowTree] = useState(false);
  const [activeView, setActiveView] = useState<'chat' | 'files'>('chat');

  const handleDissolved = useCallback(() => {
    navigate('/user/home');
  }, [navigate]);

  const { groupInfo, userMap, messages, loading, error, sendMessage, decryptMessage, leaveGroup } =
    useGroupChat(groupId, user, handleDissolved);

  // Redirect if not logged in
  useEffect(() => { if (!user) navigate('/user'); }, [user, navigate]);

  // Auto-scroll to bottom on new message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleLeave = async () => {
    await leaveGroup();
    navigate('/user/home');
  };

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--color-bg)' }}>
      {/* Top bar */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '0.75rem 1.25rem',
        borderBottom: '1px solid var(--color-border)', background: 'rgba(0,0,0,0.3)', flexShrink: 0,
      }}>
        <button className="btn-ghost" onClick={() => navigate('/user/home')} style={{ padding: '0.4rem 0.8rem', display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
          <ArrowLeft size={13} /> Back
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 15, flex: 1 }}>
          <span style={{ fontWeight: 700, fontSize: 15 }}>{groupInfo?.name ?? '…'}</span>
          {groupInfo && (
            <span style={{ fontSize: 11, color: 'var(--color-muted)' }}>
              {groupInfo.members?.length} member{groupInfo.members?.length !== 1 ? 's' : ''} · Epoch #{groupInfo.keyEpoch}
            </span>
          )}
          {groupInfo && (
            <div style={{ display: 'flex', gap: 4, background: 'rgba(255,255,255,0.05)', borderRadius: 8, padding: 3, marginLeft: 15 }}>
              <button
                onClick={() => setActiveView('chat')}
                style={{
                  border: 'none', background: activeView === 'chat' ? 'var(--color-primary)' : 'transparent',
                  color: activeView === 'chat' ? '#fff' : 'var(--color-muted)',
                  padding: '3px 10px', borderRadius: 5, fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s'
                }}
              >
                Chat
              </button>
              <button
                onClick={() => setActiveView('files')}
                style={{
                  border: 'none', background: activeView === 'files' ? 'var(--color-primary)' : 'transparent',
                  color: activeView === 'files' ? '#fff' : 'var(--color-muted)',
                  padding: '3px 10px', borderRadius: 5, fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s'
                }}
              >
                Secure Files
              </button>
            </div>
          )}
        </div>
        {groupInfo && (
          <button 
            className="btn-ghost" 
            onClick={() => setShowTree(true)} 
            style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '0.4rem 0.8rem', background: 'rgba(255,255,255,0.05)' }}
          >
            <GitBranch size={13} /> View Encryption Tree
          </button>
        )}
      </div>

      {/* Body */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Messages / Files main container */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {activeView === 'chat' ? (
            <>
              <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem' }}>
                {loading ? (
                  <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '3rem' }}><Spinner /></div>
                ) : error ? (
                  <p style={{ color: 'var(--color-danger)', textAlign: 'center', paddingTop: '2rem', fontSize: 13 }}>{error}</p>
                ) : !messages.length ? (
                  <div style={{ textAlign: 'center', paddingTop: '4rem' }}>
                    <MessageSquare size={36} style={{ color: 'rgba(255,255,255,0.1)', marginBottom: 12 }} />
                    <p style={{ color: 'var(--color-muted)', fontSize: 14 }}>No messages yet. Say hello!</p>
                  </div>
                ) : (
                  messages.map(msg => (
                    <MessageBubble
                      key={msg.messageId}
                      msg={msg}
                      isMine={msg.sender === user?.userId}
                      onDecrypt={decryptMessage}
                    />
                  ))
                )}
                <div ref={bottomRef} />
              </div>

              <MessageInput onSend={sendMessage} disabled={!groupInfo} />
            </>
          ) : (
            <GroupFileTransfer groupId={groupId!} />
          )}
        </div>

        {/* Sidebar */}
        <GroupSidebar groupInfo={groupInfo} currentUserId={user?.userId} onLeave={handleLeave} />
      </div>

      {/* Tree Modal */}
      {showTree && groupInfo && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: '2rem'
        }}>
          <div style={{
            background: 'var(--color-bg)', border: '1px solid var(--color-border)',
            borderRadius: 12, width: '100%', maxWidth: 1000, height: '80vh',
            display: 'flex', flexDirection: 'column', overflow: 'hidden'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.5rem', borderBottom: '1px solid var(--color-border)' }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <GitBranch size={16} color="var(--color-primary)" />
                Dynamic Encryption Tree (Live)
              </h2>
              <button className="btn-ghost" onClick={() => setShowTree(false)} style={{ padding: 6 }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ flex: 1, padding: '1.5rem', background: 'rgba(0,0,0,0.2)' }}>
              {/* Full height container for React Flow */}
              <div style={{ width: '100%', height: '100%' }}>
                <AVLTreeFlow tree={groupInfo.tree} userMap={userMap} maskKeys={false} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
