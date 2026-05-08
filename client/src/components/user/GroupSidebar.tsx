import { Users, Key, Hash, LogOut, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import type { GroupSnapshot } from '../../types';

interface GroupSidebarProps {
  groupInfo: GroupSnapshot | null;
  currentUserId: string | undefined;
  onLeave: () => void;
}

export default function GroupSidebar({ groupInfo, currentUserId, onLeave }: GroupSidebarProps) {
  const [copied, setCopied] = useState(false);

  const copyGroupId = () => {
    if (!groupInfo) return;
    void navigator.clipboard.writeText(groupInfo.groupId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!groupInfo) return (
    <aside style={{ width: 260, padding: '1.5rem 1rem', borderLeft: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: 'var(--color-muted)', fontSize: 13 }}>Connecting…</div>
    </aside>
  );

  return (
    <aside style={{
      width: 270, flexShrink: 0,
      borderLeft: '1px solid var(--color-border)',
      display: 'flex', flexDirection: 'column',
      overflow: 'hidden',
      background: 'rgba(0,0,0,0.15)',
    }}>
      {/* Header */}
      <div style={{ padding: '1rem 1rem 0.75rem', borderBottom: '1px solid var(--color-border)' }}>
        <h3 style={{ fontWeight: 700, marginBottom: 4, fontSize: 15 }}>{groupInfo.name}</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--color-muted)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {groupInfo.groupId}
          </span>
          <button onClick={copyGroupId} title="Copy Group ID" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted)', padding: 2 }}>
            {copied ? <Check size={13} color="var(--color-success)" /> : <Copy size={13} />}
          </button>
        </div>
      </div>

      {/* Key info */}
      <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <Key size={13} style={{ color: 'var(--color-primary)' }} />
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-muted)' }}>GROUP KEY (preview)</span>
        </div>
        <code style={{ fontSize: 11, fontFamily: 'monospace', color: 'hsl(258,80%,75%)', letterSpacing: '0.05em' }}>
          {groupInfo.groupKey}…
        </code>
        <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Hash size={11} style={{ color: 'var(--color-muted)' }} />
          <span style={{ fontSize: 11, color: 'var(--color-muted)' }}>Epoch #{groupInfo.keyEpoch}</span>
        </div>
      </div>

      {/* Members */}
      <div style={{ padding: '0.75rem 1rem', flex: 1, overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
          <Users size={13} style={{ color: 'var(--color-primary)' }} />
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-muted)' }}>
            MEMBERS ({groupInfo.members?.length ?? 0})
          </span>
        </div>
        {(groupInfo.members ?? []).map((uid) => (
          <div key={uid} style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '6px 8px', borderRadius: 8,
            background: uid === currentUserId ? 'hsla(258,80%,65%,0.1)' : 'transparent',
            marginBottom: 2,
          }}>
            <div style={{
              width: 8, height: 8, borderRadius: '50%',
              background: uid === currentUserId ? 'var(--color-primary)' : 'rgba(255,255,255,0.25)',
              flexShrink: 0,
            }} />
            <span style={{ fontSize: 12, color: uid === currentUserId ? 'hsl(258,80%,80%)' : 'var(--color-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {uid === currentUserId ? 'You' : uid.slice(0, 10) + '…'}
            </span>
          </div>
        ))}
      </div>

      {/* Leave */}
      <div style={{ padding: '0.75rem 1rem', borderTop: '1px solid var(--color-border)' }}>
        <button
          className="btn-danger"
          onClick={onLeave}
          style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13 }}
        >
          <LogOut size={14} /> Leave Group
        </button>
      </div>
    </aside>
  );
}
