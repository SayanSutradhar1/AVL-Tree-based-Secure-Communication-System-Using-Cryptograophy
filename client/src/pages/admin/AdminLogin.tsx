import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ArrowLeft } from 'lucide-react';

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
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '1rem',
      background: 'radial-gradient(ellipse at 50% 0%, rgba(16,185,129,0.12) 0%, transparent 55%), var(--color-bg)',
    }}>
      <div style={{ width: '100%', maxWidth: 380 }}>
        <button className="btn-ghost" onClick={() => navigate('/')} style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
          <ArrowLeft size={14} /> Back
        </button>

        <div className="glass" style={{ padding: '2.5rem 2rem', animation: shaking ? 'none' : undefined }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{ width: 52, height: 52, borderRadius: 14, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', color: '#10b981' }}>
              <Lock size={24} />
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 800 }}>Admin Access</h1>
            <p style={{ fontSize: 13, color: 'var(--color-muted)', marginTop: 4 }}>
              Monitor groups without accessing sensitive data
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--color-muted)', fontWeight: 600, display: 'block', marginBottom: 6 }}>PASSCODE</label>
              <input
                className="input"
                type="password"
                placeholder="Enter passcode"
                value={code}
                onChange={e => { setCode(e.target.value); setError(''); }}
                maxLength={10}
                autoFocus
                style={{ textAlign: 'center', letterSpacing: '0.3em', fontSize: 18 }}
              />
            </div>
            {error && <p style={{ color: 'var(--color-danger)', fontSize: 12, textAlign: 'center' }}>{error}</p>}
            <button
              className="btn-primary"
              type="submit"
              style={{ background: 'linear-gradient(135deg, #059669, #10b981)' }}
            >
              Access Dashboard →
            </button>
          </form>

          <p style={{ marginTop: '1rem', fontSize: 11, color: 'rgba(255,255,255,0.25)', textAlign: 'center' }}>
            Demo passcode: 0000 — No backend auth
          </p>
        </div>
      </div>
    </div>
  );
}
