import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ArrowLeft, Key } from 'lucide-react';

const ADMIN_PASSCODE = '0000';

export default function AdminLogin() {
  const navigate = useNavigate();
  const [code, setCode]     = useState('');
  const [error, setError]   = useState('');
  const [shaking, setShake] = useState(false);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (code === ADMIN_PASSCODE) {
      sessionStorage.setItem('admin_auth', '1');
      navigate('/admin/dashboard');
    } else {
      setError('Incorrect passcode');
      setShake(true);
      setCode('');
      setTimeout(() => setShake(false), 500);
    }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: '1.5rem',
      background: 'radial-gradient(ellipse at 50% 0%, rgba(16, 185, 129, 0.15) 0%, transparent 60%), var(--color-bg)',
      overflowY: 'auto'
    }}>
      <div style={{ width: '100%', maxWidth: 380 }} className="animate-fade-up">
        {/* Back Button */}
        <button className="btn-ghost" onClick={() => navigate('/')} style={{ marginBottom: '1.5rem', padding: '0.45rem 1rem' }}>
          <ArrowLeft size={13} /> Back to Gateway
        </button>

        <div className="glass" style={{ padding: '2.5rem 2rem', border: '1px solid rgba(255, 255, 255, 0.05)', animation: shaking ? 'none' : undefined }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{ 
              width: 44, height: 44, borderRadius: 12, 
              background: 'rgba(16, 185, 129, 0.08)', 
              border: '1px solid rgba(16, 185, 129, 0.2)', 
              display: 'flex', alignItems: 'center', justifyContent: 'center', 
              margin: '0 auto 1rem', color: 'var(--color-success)' 
            }}>
              <Lock size={20} />
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.01em' }}>Operator Portal</h1>
            <p style={{ fontSize: 13, color: 'var(--color-muted)', marginTop: 4 }}>Read-only key tree visualization</p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div>
              <label style={{ fontSize: 11, color: 'var(--color-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <Key size={12} /> ENTER PASSCODE
              </label>
              <input
                className="input"
                type="password"
                placeholder="••••"
                value={code}
                onChange={e => { setCode(e.target.value); setError(''); }}
                maxLength={8}
                autoFocus
                style={{ textAlign: 'center', letterSpacing: '0.25em', fontSize: 16 }}
              />
            </div>
            {error && <p style={{ color: 'var(--color-danger)', fontSize: 12, textAlign: 'center', fontWeight: 500 }}>{error}</p>}
            <button
              className="btn-primary"
              type="submit"
              style={{ background: 'linear-gradient(135deg, var(--color-success), #047857)', boxShadow: '0 4px 15px rgba(16, 185, 129, 0.25)' }}
            >
              Access Dashboard →
            </button>
          </form>

          <p style={{ marginTop: '1.5rem', fontSize: 11, color: 'rgba(255, 255, 255, 0.2)', textAlign: 'center' }}>
            Demo Passcode: <code style={{ fontFamily: 'var(--font-mono)' }}>0000</code> (Local session storage)
          </p>
        </div>
      </div>
    </div>
  );
}
