import { User } from 'lucide-react';

interface MemberListProps {
  members?: string[];
  userMap?: Record<string, string>;
}

export default function MemberList({ members = [], userMap = {} }: MemberListProps) {
  if (!members.length) return (
    <p style={{ color: 'var(--color-muted)', fontSize: 13, padding: '0.5rem 0' }}>No members</p>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {members.map((uid, i) => (
        <div key={uid} style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '0.5rem 0.75rem',
          background: 'rgba(255,255,255,0.04)',
          borderRadius: 8,
          border: '1px solid var(--color-border)',
        }}>
          <div style={{
            width: 32, height: 32, borderRadius: '50%',
            background: `hsl(${(i * 47 + 220) % 360},60%,45%)`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            <User size={14} color="#fff" />
          </div>
          <div>
            <p style={{ fontSize: 13, fontWeight: 600 }}>
              {userMap[uid] || `${uid.slice(0, 12)}…`}
            </p>
            <p style={{ fontSize: 11, color: 'var(--color-muted)', fontFamily: 'monospace' }}>{uid}</p>
          </div>
          <span className="badge badge-purple" style={{ marginLeft: 'auto' }}>LEAF</span>
        </div>
      ))}
    </div>
  );
}
