import { Users, Hash, Activity } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { GroupSummary } from '../../types';

interface GroupCardProps {
  group: GroupSummary;
}

export default function GroupCard({ group }: GroupCardProps) {
  const navigate = useNavigate();

  return (
    <div
      className="glass"
      onClick={() => navigate(`/admin/group/${group.groupId}`)}
      style={{ padding: '1.25rem', cursor: 'pointer', transition: 'border-color .2s, transform .15s' }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.18)'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = ''; e.currentTarget.style.transform = ''; }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
        <h3 style={{ fontWeight: 700, fontSize: 15 }}>{group.name}</h3>
        <span className="badge badge-green"><Activity size={9} /> ACTIVE</span>
      </div>

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--color-muted)' }}>
          <Users size={12} /> {group.members?.length ?? 0} members
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--color-muted)' }}>
          <Hash size={12} /> Epoch {group.keyEpoch}
        </div>
      </div>

      <div style={{ marginTop: 10, fontSize: 11, color: 'rgba(255,255,255,0.25)', fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {group.groupId}
      </div>
    </div>
  );
}
