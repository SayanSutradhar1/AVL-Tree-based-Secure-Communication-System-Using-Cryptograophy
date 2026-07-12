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
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)', padding: '1.5rem', overflowY: 'auto' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto' }} className="animate-fade-up">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 pb-6" style={{ borderBottom: '1px solid var(--color-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
            <button className="btn-ghost" onClick={() => navigate('/admin/dashboard')} style={{ padding: '0.45rem 1rem' }}>
              <ArrowLeft size={13} /> Dashboard
            </button>
            <div>
              <h1 style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.01em' }}>{loading ? 'Loading Hub…' : group?.name}</h1>
              {group && <p style={{ fontSize: 11, color: 'var(--color-muted)', fontFamily: 'var(--font-mono)' }}>{group.groupId}</p>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }} className="w-full sm:w-auto justify-end">
            <button className="btn-ghost" onClick={() => void refresh()} style={{ padding: '0.5rem' }}><RefreshCw size={13} /></button>
            {group && (
              <button className="btn-danger" onClick={() => void handleDissolve()} style={{ fontSize: 12, padding: '0.5rem 1.1rem' }}>
                <Trash2 size={13} /> Dissolve Hub
              </button>
            )}
          </div>
        </div>

        {/* Warning Notification */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '2rem', padding: '1rem', background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.15)', borderRadius: 12 }}>
          <ShieldAlert size={14} style={{ color: 'var(--color-danger)', flexShrink: 0 }} />
          <p style={{ fontSize: 12.5, color: 'var(--color-muted)', lineHeight: 1.5 }}>
            <strong>Cryptographic Privacy Boundary:</strong> Keys are heavily masked. The AVL tree balance properties and parent hashes are visible strictly to monitor active operations.
          </p>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Spinner /></div>
        ) : error ? (
          <p style={{ color: 'var(--color-danger)', fontSize: 13.5, fontWeight: 500 }}>{error}</p>
        ) : group && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Metadata Card */}
            <div className="glass" style={{ padding: '1.75rem', border: '1px solid rgba(255,255,255,0.05)' }}>
              <h2 style={{ fontSize: 13, fontWeight: 750, marginBottom: '1.25rem', color: 'var(--color-primary-light)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Hub Configuration</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Info icon={<Users size={13} />} label="Total Members" value={group.members?.length ?? 0} />
                <Info icon={<Hash size={13} />} label="Active Epoch" value={`#${group.keyEpoch}`} />
                <Info icon={<Clock size={13} />} label="Created At" value={group.createdAt ? new Date(group.createdAt).toLocaleString() : '—'} />
                <Info icon={<GitBranch size={13} />} label="Tree Height" value={calcHeight(group.tree)} />
              </div>
            </div>

            {/* Member list Card */}
            <div className="glass" style={{ padding: '1.75rem', border: '1px solid rgba(255,255,255,0.05)', maxHeight: 350, overflowY: 'auto' }}>
              <h2 style={{ fontSize: 13, fontWeight: 750, marginBottom: '1.25rem', color: 'var(--color-primary-light)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Leaf Node Directory</h2>
              <MemberList members={group.members} userMap={userMap} />
            </div>

            {/* AVL Tree Card */}
            <div className="glass" style={{ padding: '1.75rem', border: '1px solid rgba(255,255,255,0.05)', gridColumn: '1 / -1' }}>
              <h2 style={{ fontSize: 13, fontWeight: 750, marginBottom: '1.25rem', color: 'var(--color-primary-light)', letterSpacing: '0.08em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 8 }}>
                <GitBranch size={14} /> AVL KEY TREE STRUCTURE
                <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--color-muted)', textTransform: 'none', letterSpacing: 'none' }}>(Hex keys cryptographically masked)</span>
              </h2>
              <div style={{ width: '100%', height: '550px' }}>
                <AVLTreeFlow tree={group.tree} userMap={userMap} maskKeys />
              </div>
            </div>

            {/* Audit logs Card */}
            <div className="glass" style={{ padding: '1.75rem', border: '1px solid rgba(255,255,255,0.05)', gridColumn: '1 / -1' }}>
              <h2 style={{ fontSize: 13, fontWeight: 750, marginBottom: '1.25rem', color: 'var(--color-primary-light)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Cryptographic Audit Ledger</h2>
              {!group.logs?.length ? (
                <p style={{ color: 'var(--color-muted)', fontSize: 13 }}>No cryptographic mutations recorded.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 300, overflowY: 'auto' }}>
                  {group.logs.map((l, i) => (
                    <div key={i} style={{ display: 'flex', gap: 16, padding: '8px 0', borderBottom: i < (group.logs?.length ?? 0) - 1 ? '1px solid rgba(255,255,255,0.03)' : 'none' }}>
                      <span style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.25)', flexShrink: 0, fontFamily: 'var(--font-mono)' }}>{l.time}</span>
                      <span style={{ fontSize: 13, color: 'var(--color-text)', opacity: 0.9 }}>{l.event}</span>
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
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 0', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-muted)', fontSize: 12.5 }}>{icon}{label}</div>
      <span style={{ fontSize: 13.5, fontWeight: 600 }}>{value}</span>
    </div>
  );
}

function calcHeight(node: AVLNode | undefined): number {
  if (!node) return 0;
  return 1 + Math.max(calcHeight(node.left), calcHeight(node.right));
}
