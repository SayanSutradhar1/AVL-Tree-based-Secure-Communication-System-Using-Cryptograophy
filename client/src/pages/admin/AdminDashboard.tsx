import { useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Activity, RefreshCw, ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAdmin } from '../../hooks/useAdmin';
import GroupCard from '../../components/admin/GroupCard';
import Spinner from '../../components/shared/Spinner';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { groups, loading, error, refresh } = useAdmin(10000);

  useEffect(() => {
    if (!sessionStorage.getItem('admin_auth')) navigate('/admin');
  }, [navigate]);

  const totalMembers = groups.reduce((s, g) => s + (g.members?.length ?? 0), 0);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)', padding: '1.5rem' }}>
      <div style={{ maxWidth: 1060, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '2rem' }}>
          <button className="btn-ghost" onClick={() => navigate('/')} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, padding: '0.4rem 0.8rem' }}>
            <ArrowLeft size={13} /> Home
          </button>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: 22, fontWeight: 800 }}>Admin Dashboard</h1>
            <p style={{ fontSize: 12, color: 'var(--color-muted)' }}>Read-only group monitoring · Refreshes every 10s</p>
          </div>
          <button className="btn-ghost" onClick={() => void refresh()} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        {/* Privacy notice */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '1.5rem', padding: '0.75rem 1rem', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 10 }}>
          <ShieldAlert size={14} style={{ color: '#f59e0b', flexShrink: 0 }} />
          <p style={{ fontSize: 12, color: 'rgba(245,158,11,0.9)' }}>
            Sensitive information (cryptographic keys, message content) is restricted to group members only and is not visible here.
          </p>
        </div>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
          <StatCard icon={<Activity size={20} />} label="Active Groups" value={groups.length} color="var(--color-primary)" />
          <StatCard icon={<Users size={20} />} label="Total Members" value={totalMembers} color="#10b981" />
        </div>

        {/* Group grid */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Spinner /></div>
        ) : error ? (
          <p style={{ color: 'var(--color-danger)', textAlign: 'center', fontSize: 13 }}>{error}</p>
        ) : !groups.length ? (
          <div className="glass" style={{ padding: '3rem', textAlign: 'center' }}>
            <Users size={40} style={{ color: 'rgba(255,255,255,0.1)', marginBottom: 12 }} />
            <p style={{ color: 'var(--color-muted)', fontSize: 14 }}>No active groups yet.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem' }}>
            {groups.map(g => <GroupCard key={g.groupId} group={g} />)}
          </div>
        )}
      </div>
    </div>
  );
}

interface StatCardProps {
  icon: ReactNode;
  label: string;
  value: number;
  color: string;
}

function StatCard({ icon, label, value, color }: StatCardProps) {
  return (
    <div className="glass" style={{ padding: '1.25rem' }}>
      <div style={{ color, marginBottom: 8 }}>{icon}</div>
      <p style={{ fontSize: 28, fontWeight: 800, lineHeight: 1 }}>{value}</p>
      <p style={{ fontSize: 12, color: 'var(--color-muted)', marginTop: 4 }}>{label}</p>
    </div>
  );
}
