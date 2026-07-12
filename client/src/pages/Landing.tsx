import { useNavigate } from 'react-router-dom';
import { ShieldCheck, User, Lock, Server, GitBranch, ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: '2rem',
      background: 'radial-gradient(ellipse at 50% 0%, rgba(124, 58, 237, 0.12) 0%, transparent 65%), var(--color-bg)',
      overflowY: 'auto'
    }}>
      {/* Hero Header */}
      <div style={{ textAlign: 'center', marginBottom: '3.5rem', maxWidth: 650 }} className="animate-fade-up">
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          background: 'rgba(124, 58, 237, 0.08)', border: '1px solid rgba(124, 58, 237, 0.2)',
          borderRadius: 999, padding: '6px 18px', marginBottom: '1.5rem', fontSize: 12,
          color: 'var(--color-primary-light)', fontWeight: 600, letterSpacing: '0.05em',
          fontFamily: 'var(--font-display)'
        }}>
          <ShieldCheck size={14} /> AVL TREE LOGICAL KEY HIERARCHY (LKH)
        </div>
        <h1 style={{ fontSize: 'clamp(2.2rem, 6vw, 3.8rem)', fontWeight: 800, lineHeight: 1.1, marginBottom: '1.25rem', letterSpacing: '-0.02em' }}>
          E2EE Group Messaging{' '}
          <span style={{ background: 'linear-gradient(90deg, #8b5cf6, #ec4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Perfected.
          </span>
        </h1>
        <p style={{ fontSize: 15.5, color: 'var(--color-muted)', lineHeight: 1.75 }}>
          A secure communication platform where group membership is mapped to a self-balancing key tree. 
          Enjoy $O(\log N)$ scale re-keying and cryptographically guaranteed backward and forward secrecy.
        </p>
      </div>

      {/* Portal Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-3xl px-4 animate-fade-up" style={{ animationDelay: '0.1s' }}>
        <PortalCard
          icon={<User size={26} />}
          title="User Workspace"
          desc="Access secure chatrooms, share encrypted messages, and transfer files via our cryptographically protected pipeline."
          color="var(--color-primary)"
          onClick={() => navigate('/user')}
          cta="Launch Client"
        />
        <PortalCard
          icon={<Lock size={26} />}
          title="Operator Console"
          desc="Monitor active communication groups, view live AVL balance calculations, and audit log histories."
          color="var(--color-success)"
          onClick={() => navigate('/admin')}
          cta="Access Console"
        />
      </div>

      {/* Tech Specifications */}
      <div style={{ marginTop: '4.5rem', textAlign: 'center', animationDelay: '0.2s' }} className="animate-fade-up">
        <p style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255, 255, 255, 0.2)', letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: '1rem' }}>
          Engine Architecture
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          {[
            { name: 'AVL Tree Balancing', icon: <GitBranch size={11} /> },
            { name: 'AES-256-GCM / CBC', icon: <ShieldCheck size={11} /> },
            { name: 'HMAC-SHA256 KEK', icon: <Server size={11} /> }
          ].map(t => (
            <span key={t.name} style={{
              fontSize: 11.5, padding: '5px 14px', borderRadius: 999,
              background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--color-border)',
              color: 'rgba(255, 255, 255, 0.5)', fontWeight: 500,
              display: 'inline-flex', alignItems: 'center', gap: 6
            }}>{t.icon}{t.name}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

interface PortalCardProps {
  icon: ReactNode;
  title: string;
  desc: string;
  color: string;
  onClick: () => void;
  cta: string;
}

function PortalCard({ icon, title, desc, color, onClick, cta }: PortalCardProps) {
  return (
    <div
      className="glass-premium"
      onClick={onClick}
      style={{
        padding: '2.25rem 2rem',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: '1.25rem',
        height: '100%'
      }}
    >
      <div style={{ 
        width: 48, height: 48, borderRadius: 12, 
        background: `rgba(${color === 'var(--color-primary)' ? '124, 58, 237' : '16, 185, 129'}, 0.1)`, 
        border: `1px solid ${color}30`, 
        display: 'flex', alignItems: 'center', justifyContent: 'center', 
        color 
      }}>
        {icon}
      </div>
      <div>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, letterSpacing: '-0.01em' }}>{title}</h2>
        <p style={{ fontSize: 13.5, color: 'var(--color-muted)', lineHeight: 1.65 }}>{desc}</p>
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        className="btn-ghost"
        style={{
          marginTop: 'auto',
          width: '100%',
          borderColor: `${color}35`,
          color: color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6
        }}
      >
        {cta} <ArrowRight size={13} />
      </button>
    </div>
  );
}
