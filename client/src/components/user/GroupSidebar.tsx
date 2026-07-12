import { Users, Key, Hash, LogOut, Copy, Check, Shield, Eye, X } from 'lucide-react';
import { useState } from 'react';
import type { GroupSnapshot } from '../../types';

interface GroupSidebarProps {
  groupInfo: GroupSnapshot | null;
  currentUserId: string | undefined;
  userMap?: Record<string, string>;
  onLeave: () => void;
}

export default function GroupSidebar({ groupInfo, currentUserId, userMap = {}, onLeave }: GroupSidebarProps) {
  const [copied, setCopied] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);

  const copyGroupId = () => {
    if (!groupInfo) return;
    void navigator.clipboard.writeText(groupInfo.groupId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!groupInfo) return (
    <aside style={{ width: 280, padding: '1.5rem 1.25rem', borderLeft: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(12, 12, 20, 0.75)' }}>
      <div style={{ color: 'var(--color-muted)', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
        <Spinner size={14} /> Connecting…
      </div>
    </aside>
  );

  return (
    <aside style={{
      width: 280, flexShrink: 0,
      borderLeft: '1px solid var(--color-border)',
      display: 'flex', flexDirection: 'column',
      overflow: 'hidden',
      background: 'rgba(8, 8, 12, 0.65)',
      backdropFilter: 'blur(30px)',
      WebkitBackdropFilter: 'blur(30px)',
    }}>
      {/* Group Header */}
      <div style={{ padding: '1.5rem 1.25rem 1.15rem', borderBottom: '1px solid var(--color-border)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
          <h3 style={{ fontWeight: 800, fontSize: 16, fontFamily: 'var(--font-display)', letterSpacing: '-0.01em', color: '#fff', wordBreak: 'break-word', flex: 1 }}>
            {groupInfo.name}
          </h3>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--color-border)', borderRadius: 8 }}>
          <span style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--color-muted)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {groupInfo.groupId}
          </span>
          <button onClick={copyGroupId} title="Copy Group ID" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted)', padding: 2, display: 'flex', alignItems: 'center' }}>
            {copied ? <Check size={12} color="var(--color-success)" /> : <Copy size={12} />}
          </button>
        </div>
      </div>

      {/* Cryptographic Key Node Card */}
      <div style={{ padding: '1.25rem' }} className="border-b border-[var(--color-border)]">
        <div style={{
          background: 'radial-gradient(circle at top left, rgba(124, 58, 237, 0.08), transparent 75%), rgba(12, 12, 20, 0.5)',
          border: '1px solid rgba(139, 92, 246, 0.18)',
          borderRadius: 14,
          padding: '1.15rem',
          boxShadow: '0 4px 12px rgba(124, 58, 237, 0.05)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
            <Key size={14} style={{ color: 'var(--color-primary-light)' }} />
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary-light)', letterSpacing: '0.05em' }}>ROOT KEY PREVIEW</span>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <code style={{ flex: 1, fontSize: 11, fontFamily: 'var(--font-mono)', color: 'rgba(255, 255, 255, 0.9)', letterSpacing: '0.04em', wordBreak: 'break-all', display: 'block', background: 'rgba(0,0,0,0.25)', padding: '6px 8px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.03)' }}>
              {groupInfo.groupKey.slice(0, 16)}…
            </code>
            <button
              onClick={() => setShowKeyModal(true)}
              title="Show Full Key"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.07)',
                borderRadius: 8,
                padding: '6px 8px',
                cursor: 'pointer',
                color: 'var(--color-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s',
                flexShrink: 0
              }}
              onMouseEnter={e => { e.currentTarget.style.color = '#fff'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)'; }}
              onMouseLeave={e => { e.currentTarget.style.color = 'var(--color-muted)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)'; }}
            >
              <Eye size={12} />
            </button>
          </div>

          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Hash size={11} style={{ color: 'var(--color-muted)' }} />
              <span style={{ fontSize: 11, color: 'var(--color-muted)' }}>Epoch #{groupInfo.keyEpoch}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Shield size={10} style={{ color: 'var(--color-success)' }} />
              <span style={{ fontSize: 9.5, color: 'var(--color-success)', fontWeight: 600, letterSpacing: '0.03em' }}>BALANCED</span>
            </div>
          </div>
        </div>
      </div>

      {/* Members Directory */}
      <div style={{ padding: '1.25rem 1.25rem 0.75rem', flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Users size={14} style={{ color: 'var(--color-primary-light)' }} />
          <span style={{ fontSize: 11, fontWeight: 750, color: 'var(--color-muted)', letterSpacing: '0.05em' }}>
            COLLABORATORS ({groupInfo.members?.length ?? 0})
          </span>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {(groupInfo.members ?? []).map((uid) => {
            const isMe = uid === currentUserId;
            const displayName = isMe ? 'You' : (userMap[uid] || uid.slice(0, 10) + '…');
            const initial = displayName.slice(0, 1).toUpperCase();
            
            return (
              <div key={uid} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '8px 10px', borderRadius: 10,
                background: isMe ? 'rgba(124, 58, 237, 0.06)' : 'transparent',
                border: isMe ? '1px solid rgba(124, 58, 237, 0.12)' : '1px solid transparent',
                transition: 'all 0.15s'
              }}
              onMouseEnter={e => {
                if (!isMe) e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
              }}
              onMouseLeave={e => {
                if (!isMe) e.currentTarget.style.background = 'transparent';
              }}>
                {/* User avatar circle */}
                <div style={{
                  width: 26, height: 26, borderRadius: '50%',
                  background: isMe ? 'linear-gradient(135deg, var(--color-primary), #6d28d9)' : 'rgba(255,255,255,0.04)',
                  border: isMe ? 'none' : '1px solid var(--color-border)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: isMe ? '#fff' : 'var(--color-muted)',
                  fontSize: 10.5, fontWeight: 700,
                  flexShrink: 0
                }}>
                  {initial}
                </div>
                
                <div style={{ flex: 1, overflow: 'hidden' }}>
                  <span 
                    style={{ 
                      fontSize: 13, 
                      fontWeight: isMe ? 650 : 500,
                      color: isMe ? 'var(--color-primary-light)' : 'var(--color-text)',
                      overflow: 'hidden', 
                      textOverflow: 'ellipsis', 
                      whiteSpace: 'nowrap',
                      display: 'block'
                    }} 
                    title={uid}
                  >
                    {displayName}
                  </span>
                </div>
                
                {/* Status Dot */}
                <div style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: isMe ? 'var(--color-success)' : 'rgba(255,255,255,0.18)',
                  flexShrink: 0
                }} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Exit Group */}
      <div style={{ padding: '1.25rem', borderTop: '1px solid var(--color-border)' }}>
        <button
          onClick={onLeave}
          className="btn-ghost"
          style={{ 
            width: '100%', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            gap: 6, 
            fontSize: 12.5,
            borderColor: 'rgba(239, 68, 68, 0.25)',
            color: 'var(--color-danger)',
            borderRadius: 10,
            padding: '0.55rem 0'
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239, 68, 68, 0.05)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = ''; }}
        >
          <LogOut size={13} /> Detach from Tree
        </button>
      </div>

      {/* Full Key Modal */}
      {showKeyModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(4, 4, 6, 0.85)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: '1.5rem'
        }}>
          <div className="glass-premium animate-fade-up" style={{
            width: '100%', maxWidth: 450,
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
            border: '1px solid rgba(139, 92, 246, 0.25)', padding: '1.5rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
              <h2 style={{ fontSize: 15, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-display)', color: 'var(--color-primary-light)' }}>
                <Key size={16} /> Full Symmetric Key
              </h2>
              <button className="btn-ghost" onClick={() => setShowKeyModal(false)} style={{ padding: 4, borderRadius: 8, border: 'none' }}>
                <X size={16} />
              </button>
            </div>
            
            <p style={{ fontSize: 12.5, color: 'var(--color-muted)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
              This 256-bit symmetric key is dynamically derived from the children keys in the AVL tree hierarchy and is used to decrypt message payloads.
            </p>

            <div style={{ position: 'relative', marginBottom: '1.25rem' }}>
              <code style={{
                display: 'block', padding: '12px 14px', background: 'rgba(0,0,0,0.3)',
                border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10,
                fontFamily: 'var(--font-mono)', fontSize: 12, color: '#fff', wordBreak: 'break-all',
                maxHeight: 150, overflowY: 'auto', letterSpacing: '0.03em'
              }}>
                {groupInfo.groupKey}
              </code>
            </div>

            <button 
              className="btn-primary" 
              onClick={() => {
                void navigator.clipboard.writeText(groupInfo.groupKey);
              }}
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            >
              <Copy size={13} /> Copy Key to Clipboard
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}

// Simple internal spinner component
function Spinner({ size = 12 }: { size?: number }) {
  return (
    <div 
      className="animate-spin" 
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        border: '2px solid rgba(255,255,255,0.1)',
        borderTopColor: 'var(--color-primary-light)',
      }} 
    />
  );
}
