import { useNavigate } from 'react-router-dom';
import { ShieldCheck, User, Lock } from 'lucide-react';
import type { ReactNode } from 'react';

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: '2rem',
      background: 'radial-gradient(ellipse at 50% 0%, hsla(258,80%,30%,0.3) 0%, transparent 60%), var(--color-bg)',
    }}>
      {/* Hero */}
      <div style={{ textAlign: 'center', marginBottom: '4rem', maxWidth: 560 }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 10,
          background: 'hsla(258,80%,65%,0.12)', border: '1px solid hsla(258,80%,65%,0.25)',
          borderRadius: 999, padding: '6px 18px', marginBottom: '1.5rem', fontSize: 12,
          color: 'hsl(258,80%,80%)', fontWeight: 600, letterSpacing: '0.05em',
        }}>
          <ShieldCheck size={13} /> AVL TREE BASED SECURE COMMUNICATION
        </div>
        <h1 style={{ fontSize: 'clamp(2rem, 5vw, 3.2rem)', fontWeight: 800, lineHeight: 1.15, marginBottom: '1rem' }}>
          Cryptographic Group{' '}
          <span style={{ background: 'linear-gradient(90deg, hsl(258,80%,70%), hsl(300,70%,65%))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Messaging
          </span>
        </h1>
        <p style={{ fontSize: 15, color: 'var(--color-muted)', lineHeight: 1.7 }}>
          Every group is an AVL balanced key tree. Users occupy leaf nodes.
          All messages are encrypted with the root node's derived master key.
          Rekeying on every membership change enforces forward and backward secrecy.
        </p>
      </div>

      {/* Portal cards */}
      <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', justifyContent: 'center', width: '100%', maxWidth: 700 }}>
        <PortalCard
          icon={<User size={28} />}
          title="User Portal"
          desc="Join secure groups, send and receive encrypted messages in real time."
          color="hsl(258,80%,65%)"
          glow="hsla(258,80%,65%,0.25)"
          onClick={() => navigate('/user')}
          cta="Enter as User"
        />
        <PortalCard
          icon={<Lock size={28} />}
          title="Admin Panel"
          desc="Monitor active groups, inspect AVL tree structure, and manage membership."
          color="#10b981"
          glow="rgba(16,185,129,0.2)"
          onClick={() => navigate('/admin')}
          cta="Open Admin Panel"
        />
      </div>

      {/* Footer tech stack pills */}
      <div style={{ marginTop: '3rem', display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {['AVL Tree', 'HMAC-SHA256', 'AES-256-CBC', 'Socket.IO', 'MongoDB'].map(t => (
          <span key={t} style={{
            fontSize: 11, padding: '4px 12px', borderRadius: 999,
            background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)',
            color: 'rgba(255,255,255,0.5)', fontWeight: 500,
          }}>{t}</span>
        ))}
      </div>
    </div>
  );
}

interface PortalCardProps {
  icon: ReactNode;
  title: string;
  desc: string;
  color: string;
  glow: string;
  onClick: () => void;
  cta: string;
}

function PortalCard({ icon, title, desc, color, glow, onClick, cta }: PortalCardProps) {
  return (
    <div
      className="glass"
      onClick={onClick}
      style={{
        flex: '1 1 280px', maxWidth: 320, padding: '2rem',
        cursor: 'pointer', transition: 'transform .2s, box-shadow .2s',
        display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '1rem',
      }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = `0 20px 40px ${glow}`; }}
      onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
    >
      <div style={{ width: 52, height: 52, borderRadius: 14, background: `${color}20`, border: `1px solid ${color}40`, display: 'flex', alignItems: 'center', justifyContent: 'center', color }}>
        {icon}
      </div>
      <div>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>{title}</h2>
        <p style={{ fontSize: 13, color: 'var(--color-muted)', lineHeight: 1.6 }}>{desc}</p>
      </div>
      <button
        onClick={onClick}
        style={{
          marginTop: 'auto', background: `${color}18`, border: `1px solid ${color}40`,
          color, borderRadius: 8, padding: '0.5rem 1.1rem',
          fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'background .2s',
        }}
      >
        {cta} →
      </button>
    </div>
  );
}
