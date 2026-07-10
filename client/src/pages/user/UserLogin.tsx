import { useState, type FormEvent } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import { createUser, loginUser } from '../../api/userApi';
import { useUser } from '../../context/UserContext';
import Spinner from '../../components/shared/Spinner';

export default function UserLogin() {
  const { login, user } = useUser();
  const navigate = useNavigate();

  const [tab, setTab]           = useState<'new' | 'existing'>('new');
  const [username, setUsername] = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [existingEmail, setExistingEmail] = useState('');
  const [existingPassword, setExistingPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');

  // Already logged in — use Navigate component, not imperative navigate()
  if (user) return <Navigate to="/user/home" replace />;

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const { data } = await createUser(username.trim(), email.trim(), password);
      login({ userId: data.userId, username: data.username, token: data.token });
      navigate('/user/home');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } }; message: string };
      setError(e.response?.data?.error ?? e.message);
    } finally { setLoading(false); }
  };

  const handleExisting = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!existingEmail.trim() || !existingPassword) return;
    setError(''); setLoading(true);
    try {
      const { data } = await loginUser(existingEmail.trim(), existingPassword);
      login({ userId: data.userId, username: data.username, token: data.token });
      navigate('/user/home');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } }; message: string };
      setError(e.response?.data?.error ?? e.message);
    } finally { setLoading(false); }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '1rem',
      background: 'radial-gradient(ellipse at 50% 0%, hsla(258,80%,30%,0.25) 0%, transparent 55%), var(--color-bg)',
    }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        {/* Back */}
        <button className="btn-ghost" onClick={() => navigate('/')} style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
          <ArrowLeft size={14} /> Back
        </button>

        <div className="glass" style={{ padding: '2rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
            <div style={{ width: 48, height: 48, borderRadius: 14, background: 'hsla(258,80%,65%,0.15)', border: '1px solid hsla(258,80%,65%,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', color: 'var(--color-primary)' }}>
              <ShieldCheck size={22} />
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 800 }}>User Portal</h1>
            <p style={{ fontSize: 13, color: 'var(--color-muted)', marginTop: 4 }}>Create or access your account</p>
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', background: 'rgba(0,0,0,0.25)', borderRadius: 10, padding: 4, marginBottom: '1.5rem' }}>
            {(['new', 'existing'] as const).map(t => (
              <button key={t} onClick={() => setTab(t)} style={{
                flex: 1, padding: '0.45rem', borderRadius: 7, border: 'none',
                background: tab === t ? 'rgba(255,255,255,0.08)' : 'transparent',
                color: tab === t ? 'var(--color-text)' : 'var(--color-muted)',
                fontWeight: tab === t ? 600 : 400, fontSize: 13, cursor: 'pointer', transition: 'all .15s',
              }}>{t === 'new' ? 'New Account' : 'Existing'}</button>
            ))}
          </div>

          {tab === 'new' ? (
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--color-muted)', fontWeight: 600, display: 'block', marginBottom: 5 }}>USERNAME</label>
                <input className="input" placeholder="alice" value={username} onChange={e => setUsername(e.target.value)} required minLength={2} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--color-muted)', fontWeight: 600, display: 'block', marginBottom: 5 }}>EMAIL</label>
                <input className="input" type="email" placeholder="alice@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--color-muted)', fontWeight: 600, display: 'block', marginBottom: 5 }}>PASSWORD</label>
                <input className="input" type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
              </div>
              {error && <p style={{ fontSize: 12, color: 'var(--color-danger)' }}>{error}</p>}
              <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                {loading ? <><Spinner size={14} /> Creating…</> : 'Create Account'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleExisting} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--color-muted)', fontWeight: 600, display: 'block', marginBottom: 5 }}>EMAIL</label>
                <input className="input" type="email" placeholder="alice@example.com" value={existingEmail} onChange={e => setExistingEmail(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--color-muted)', fontWeight: 600, display: 'block', marginBottom: 5 }}>PASSWORD</label>
                <input className="input" type="password" placeholder="••••••••" value={existingPassword} onChange={e => setExistingPassword(e.target.value)} required />
              </div>
              {error && <p style={{ fontSize: 12, color: 'var(--color-danger)' }}>{error}</p>}
              <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                {loading ? <><Spinner size={14} /> Loading…</> : 'Continue →'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
