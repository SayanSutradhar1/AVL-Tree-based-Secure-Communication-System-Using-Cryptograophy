import { useEffect, type ReactNode } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, RefreshCw, GitBranch, Hash, Users, Clock, ShieldAlert } from 'lucide-react';
import { useAdminGroup } from '../../hooks/useAdmin';
import { deleteGroup } from '../../api/groupApi';
import AVLTreeFlow from '../../components/avl/AVLTreeFlow';
import MemberList from '../../components/admin/MemberList';
import Spinner from '../../components/shared/Spinner';
import type { AVLNode } from '../../types';

export default function GroupDetail() {
  const { groupId } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  const { group, userMap, loading, error, refresh } = useAdminGroup(groupId);

  useEffect(() => {
    if (!sessionStorage.getItem('admin_auth')) navigate('/admin');
  }, [navigate]);

  const handleDissolve = async () => {
    if (!groupId || !confirm(`Dissolve "${group?.name}"? This is irreversible.`)) return;
    try {
      await deleteGroup(groupId);
      navigate('/admin/dashboard');
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } }; message: string };
      alert(err.response?.data?.error ?? err.message);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)', padding: '1.5rem' }}>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '2rem' }}>
          <button className="btn-ghost" onClick={() => navigate('/admin/dashboard')} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, padding: '0.4rem 0.8rem' }}>
            <ArrowLeft size={13} /> Dashboard
          </button>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: 20, fontWeight: 800 }}>{loading ? '…' : group?.name}</h1>
            {group && <p style={{ fontSize: 11, color: 'var(--color-muted)', fontFamily: 'monospace' }}>{group.groupId}</p>}
          </div>
          <button className="btn-ghost" onClick={() => void refresh()} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}><RefreshCw size={13} /></button>
          {group && <button className="btn-danger" onClick={() => void handleDissolve()} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '0.45rem 0.9rem' }}><Trash2 size={13} /> Dissolve</button>}
        </div>

        {/* Privacy notice */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '1.5rem', padding: '0.75rem 1rem', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 10 }}>
          <ShieldAlert size={13} style={{ color: '#f59e0b', flexShrink: 0 }} />
          <p style={{ fontSize: 12, color: 'rgba(245,158,11,0.8)' }}>
            Cryptographic keys and message content are hidden. The tree structure and node types are shown for monitoring only.
          </p>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Spinner /></div>
        ) : error ? (
          <p style={{ color: 'var(--color-danger)', fontSize: 13 }}>{error}</p>
        ) : group && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
            {/* Metadata */}
            <div className="glass" style={{ padding: '1.5rem' }}>
              <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: '1rem', color: 'var(--color-muted)' }}>GROUP INFO</h2>
              <Info icon={<Users size={13} />} label="Members" value={group.members?.length ?? 0} />
              <Info icon={<Hash size={13} />} label="Key Epoch" value={`#${group.keyEpoch}`} />
              <Info icon={<Clock size={13} />} label="Created" value={group.createdAt ? new Date(group.createdAt).toLocaleString() : '—'} />
              <Info icon={<GitBranch size={13} />} label="Tree Height" value={calcHeight(group.tree)} />
            </div>

            {/* Member list */}
            <div className="glass" style={{ padding: '1.5rem' }}>
              <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: '1rem', color: 'var(--color-muted)' }}>MEMBERS (LEAF NODES)</h2>
              <MemberList members={group.members} />
            </div>

            {/* AVL Tree */}
            <div className="glass" style={{ padding: '1.5rem', gridColumn: '1 / -1' }}>
              <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: '1rem', color: 'var(--color-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <GitBranch size={14} /> AVL KEY TREE STRUCTURE
                <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 400, color: 'var(--color-muted)' }}>(Keys masked — admin view)</span>
              </h2>
              <AVLTreeFlow tree={group.tree} userMap={userMap} maskKeys />
            </div>

            {/* Audit logs */}
            <div className="glass" style={{ padding: '1.5rem', gridColumn: '1 / -1' }}>
              <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: '1rem', color: 'var(--color-muted)' }}>AUDIT LOG</h2>
              {!group.logs?.length ? (
                <p style={{ color: 'var(--color-muted)', fontSize: 13 }}>No events yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 280, overflowY: 'auto' }}>
                  {group.logs.map((l, i) => (
                    <div key={i} style={{ display: 'flex', gap: 12, padding: '5px 0', borderBottom: i < (group.logs?.length ?? 0) - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none' }}>
                      <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', flexShrink: 0, fontFamily: 'monospace' }}>{l.time}</span>
                      <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>{l.event}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface InfoProps {
  icon: ReactNode;
  label: string;
  value: string | number;
}

function Info({ icon, label, value }: InfoProps) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-muted)', fontSize: 12 }}>{icon}{label}</div>
      <span style={{ fontSize: 13, fontWeight: 600 }}>{value}</span>
    </div>
  );
}

function calcHeight(node: AVLNode | undefined): number {
  if (!node) return 0;
  return 1 + Math.max(calcHeight(node.left), calcHeight(node.right));
}
