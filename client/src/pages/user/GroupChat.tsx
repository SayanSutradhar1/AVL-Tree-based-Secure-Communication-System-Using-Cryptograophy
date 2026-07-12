import { useEffect, useRef, useCallback, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageSquare, GitBranch, X, Users, ShieldAlert, FileText, Info } from 'lucide-react';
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
  const [showSidebar, setShowSidebar] = useState(() => window.innerWidth > 1024);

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
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: 'var(--color-bg)', overflow: 'hidden' }} className="fixed inset-0">
      
      {/* Premium Header/Controls Bar */}
      <header style={{
        display: 'flex', alignItems: 'center', gap: 14, padding: '0.9rem 1.5rem',
        borderBottom: '1px solid var(--color-border)', background: 'rgba(12, 12, 20, 0.5)', backdropFilter: 'blur(16px)', flexShrink: 0,
      }} className="flex-wrap md:flex-nowrap">
        <button className="btn-ghost" onClick={() => navigate('/user/home')} style={{ padding: '0.45rem 0.9rem', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, borderRadius: 10 }}>
          <ArrowLeft size={14} /> Back
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 15, flex: 1, minWidth: '220px' }} className="justify-between md:justify-start">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <h1 style={{ fontWeight: 800, fontSize: 16, fontFamily: 'var(--font-display)', letterSpacing: '-0.01em' }} className="truncate max-w-[150px] sm:max-w-none">
              {groupInfo?.name ?? 'Secure Room'}
            </h1>
            {groupInfo && (
              <span style={{ fontSize: 10.5, color: 'var(--color-muted)' }} className="flex items-center gap-1.5 font-mono">
                <Users size={11} /> {groupInfo.members?.length} nodes · Epoch #{groupInfo.keyEpoch}
              </span>
            )}
          </div>

          {/* Styled View Toggle Tab */}
          {groupInfo && (
            <div style={{ display: 'flex', gap: 2, background: 'rgba(0,0,0,0.3)', borderRadius: 10, padding: 3, marginLeft: 15 }}>
              <button
                onClick={() => setActiveView('chat')}
                style={{
                  border: 'none', background: activeView === 'chat' ? 'var(--color-primary)' : 'transparent',
                  color: activeView === 'chat' ? '#fff' : 'var(--color-muted)',
                  padding: '5px 12px', borderRadius: 7, fontSize: 11.5, fontWeight: 650, cursor: 'pointer', transition: 'all 0.2s',
                  display: 'flex', alignItems: 'center', gap: 5, fontFamily: 'var(--font-display)'
                }}
              >
                <MessageSquare size={12} /> Chat
              </button>
              <button
                onClick={() => setActiveView('files')}
                style={{
                  border: 'none', background: activeView === 'files' ? 'var(--color-primary)' : 'transparent',
                  color: activeView === 'files' ? '#fff' : 'var(--color-muted)',
                  padding: '5px 12px', borderRadius: 7, fontSize: 11.5, fontWeight: 650, cursor: 'pointer', transition: 'all 0.2s',
                  display: 'flex', alignItems: 'center', gap: 5, fontFamily: 'var(--font-display)'
                }}
              >
                <FileText size={12} /> Files
              </button>
            </div>
          )}
        </div>

        {groupInfo && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button 
              className="btn-ghost" 
              onClick={() => setShowTree(true)} 
              style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, padding: '0.45rem 1rem', background: 'rgba(124, 58, 237, 0.08)', borderColor: 'rgba(124, 58, 237, 0.25)', color: 'var(--color-primary-light)', borderRadius: 10 }}
            >
              <GitBranch size={13} /> <span className="hidden sm:inline">Inspect Tree</span>
            </button>
            <button 
              className="btn-ghost lg:hidden" 
              onClick={() => setShowSidebar(prev => !prev)} 
              style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, padding: '0.45rem 0.9rem', borderRadius: 10 }}
            >
              <Info size={14} />
            </button>
          </div>
        )}
      </header>

      {/* Body Area */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
        
        {/* Messages / Files main container */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'rgba(0,0,0,0.05)' }}>
          {activeView === 'chat' ? (
            <>
              {/* Messages viewport */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem' }}>
                {loading ? (
                  <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}><Spinner /></div>
                ) : error ? (
                  <div className="glass" style={{ margin: '2rem auto', padding: '1.5rem', maxWidth: 450, border: '1px solid rgba(239,68,68,0.15)', background: 'rgba(239,68,68,0.05)', borderRadius: 16 }}>
                    <ShieldAlert size={20} color="var(--color-danger)" style={{ marginBottom: 10 }} />
                    <p style={{ color: 'var(--color-danger)', fontSize: 13.5, fontWeight: 500 }}>{error}</p>
                  </div>
                ) : !messages.length ? (
                  <div style={{ textAlign: 'center', paddingTop: '6rem' }}>
                    <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem', color: 'rgba(255,255,255,0.15)' }}>
                      <MessageSquare size={26} />
                    </div>
                    <p style={{ color: 'var(--color-muted)', fontSize: 14 }}>All communications are encrypted. Say hello!</p>
                  </div>
                ) : (
                  <div style={{ maxWidth: 800, margin: '0 auto', width: '100%' }}>
                    {messages.map(msg => (
                      <MessageBubble
                        key={msg.messageId}
                        msg={msg}
                        isMine={msg.sender === user?.userId}
                        userMap={userMap}
                        onDecrypt={decryptMessage}
                      />
                    ))}
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Message Input box */}
              <div style={{ maxWidth: 800, margin: '0 auto', width: '100%', padding: '0 1.5rem 1.5rem' }}>
                <MessageInput onSend={sendMessage} disabled={!groupInfo} />
              </div>
            </>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ maxWidth: 800, margin: '0 auto', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', padding: '1.5rem', overflow: 'hidden' }}>
                <GroupFileTransfer groupId={groupId!} />
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Slide-in Panel */}
        <div 
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            right: 0,
            zIndex: 50,
            height: '100%',
            display: 'flex',
          }} 
          className={`lg:relative lg:translate-x-0 transition-transform duration-300 ${showSidebar ? 'translate-x-0' : 'translate-x-full'}`}
        >
          {showSidebar && (
            <div 
              style={{
                position: 'fixed',
                top: 0,
                bottom: 0,
                left: 0,
                background: 'rgba(0,0,0,0.5)',
                backdropFilter: 'blur(4px)',
                zIndex: -1,
              }} 
              className="lg:hidden w-screen"
              onClick={() => setShowSidebar(false)} 
            />
          )}
          <GroupSidebar groupInfo={groupInfo} currentUserId={user?.userId} userMap={userMap} onLeave={handleLeave} />
        </div>
      </div>

      {/* Tree Visualization Modal */}
      {showTree && groupInfo && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(4, 4, 6, 0.85)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: '1.5rem'
        }}>
          <div className="glass-premium animate-fade-up" style={{
            width: '100%', maxWidth: 1050, height: '82vh',
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
            border: '1px solid rgba(139, 92, 246, 0.25)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.15rem 1.5rem', borderBottom: '1px solid var(--color-border)', background: 'rgba(12, 12, 20, 0.4)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <h2 style={{ fontSize: 16, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-display)' }}>
                  <GitBranch size={16} color="var(--color-primary-light)" />
                  Logical Key Tree Hierarchy Topology
                </h2>
                <span style={{ fontSize: 11, color: 'var(--color-muted)' }}>Real-time self-balancing visual node audit</span>
              </div>
              <button className="btn-ghost" onClick={() => setShowTree(false)} style={{ padding: 6, borderRadius: 8 }}>
                <X size={16} />
              </button>
            </div>
            
            <div style={{ flex: 1, padding: '1rem', background: 'rgba(0,0,0,0.3)', position: 'relative' }}>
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
