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
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)', padding: '1.5rem', overflowY: 'auto' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto' }} className="animate-fade-up">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 pb-6" style={{ borderBottom: '1px solid var(--color-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
            <button className="btn-ghost" onClick={() => navigate('/')} style={{ padding: '0.45rem 1rem' }}>
              <ArrowLeft size={13} /> Exit Console
            </button>
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em' }}>Operator Dashboard</h1>
              <p style={{ fontSize: 12, color: 'var(--color-muted)' }}>Real-time LKH Topology Monitor (10s polling)</p>
            </div>
          </div>
          <button className="btn-ghost" onClick={() => void refresh()} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <RefreshCw size={13} /> Force Sync
          </button>
        </div>

        {/* Security Notification */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '2rem', padding: '1rem', background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.18)', borderRadius: 12 }}>
          <ShieldAlert size={15} style={{ color: 'var(--color-warning)', flexShrink: 0 }} />
          <p style={{ fontSize: 12.5, color: 'rgba(245,158,11,0.85)', lineHeight: 1.5 }}>
            <strong>Cryptographic Zero-Knowledge Notice:</strong> Private key buffers, symmetric file encryption keys, and message plaintext payloads are strictly restricted to leaf nodes. Only logical key metadata and tree shapes are audited here.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-8">
          <StatCard icon={<Activity size={18} />} label="ACTIVE REKEYING HUBS" value={groups.length} color="var(--color-primary-light)" />
          <StatCard icon={<Users size={18} />} label="REGISTERED LEAF NODES" value={totalMembers} color="var(--color-success)" />
        </div>

        {/* Dynamic Audited Hubs Grid */}
        <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: '1.25rem', color: 'var(--color-muted)', letterSpacing: '0.05em' }}>AUDITED CRYPTOGRAPHIC HUBS</h2>
        
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Spinner /></div>
        ) : error ? (
          <p style={{ color: 'var(--color-danger)', textAlign: 'center', fontSize: 13.5, fontWeight: 500 }}>{error}</p>
        ) : !groups.length ? (
          <div className="glass" style={{ padding: '4rem 2rem', textAlign: 'center', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
            <Users size={36} style={{ color: 'rgba(255,255,255,0.06)', marginBottom: 12 }} />
            <p style={{ color: 'var(--color-muted)', fontSize: 13.5 }}>No active cryptographic groups present on this network node.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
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
    <div className="glass" style={{ padding: '1.5rem', border: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', gap: 18 }}>
      <div style={{ 
        width: 44, height: 44, borderRadius: 10, 
        background: `${color}10`, border: `1px solid ${color}25`, 
        display: 'flex', alignItems: 'center', justifyContent: 'center', 
        color, flexShrink: 0
      }}>
        {icon}
      </div>
      <div>
        <p style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.1 }}>{value}</p>
        <p style={{ fontSize: 11, color: 'var(--color-muted)', marginTop: 4, fontWeight: 600, letterSpacing: '0.05em' }}>{label}</p>
      </div>
    </div>
  );
}
