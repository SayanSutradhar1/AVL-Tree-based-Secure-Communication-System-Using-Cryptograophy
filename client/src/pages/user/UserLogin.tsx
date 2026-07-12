import { useState, useEffect, useRef, type FormEvent } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, Mail, Lock, User, KeyRound } from 'lucide-react';
import { createUser, loginUser, verifyOtpApi, revokeRegistrationApi } from '../../api/userApi';
import { useUser } from '../../context/UserContext';
import Spinner from '../../components/shared/Spinner';

export default function UserLogin() {
  const { login, user } = useUser();
  const navigate = useNavigate();

  const [tab, setTab]           = useState<'new' | 'existing'>('new');
  const [username, setUsername] = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [existingEmail, setExistingEmail] = useState('');
  const [existingPassword, setExistingPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');

  // OTP Verification States
  const [otpPhase, setOtpPhase] = useState(false);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [otpCode, setOtpCode]   = useState('');

  const abortControllerRef = useRef<AbortController | null>(null);

  if (user) return <Navigate to="/user/home" replace />;

  // AbortController and window close/page switch revocation listeners
  useEffect(() => {
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const handleUnload = () => {
      if (otpPhase && pendingUserId) {
        const url = `${import.meta.env.VITE_AUTH_URL || 'http://localhost:5050'}/api/auth/revoke-registration`;
        const body = JSON.stringify({ userId: pendingUserId });
        
        if (navigator.sendBeacon) {
          const blob = new Blob([body], { type: 'application/json' });
          navigator.sendBeacon(url, blob);
        } else {
          void fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body,
            keepalive: true
          });
        }
      }
    };

    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      
      // Abort any active axios request in flight
      controller.abort();

      // If page switches or component unmounts and user is not verified, revoke registration
      if (otpPhase && pendingUserId) {
        const url = `${import.meta.env.VITE_AUTH_URL || 'http://localhost:5050'}/api/auth/revoke-registration`;
        void fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: pendingUserId }),
          keepalive: true
        });
      }
    };
  }, [otpPhase, pendingUserId]);

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const { data } = await createUser(
        username.trim(), 
        email.trim(), 
        password, 
        abortControllerRef.current?.signal
      );
      setPendingUserId(data.userId);
      setOtpPhase(true);
    } catch (err: unknown) {
      if ((err as Error).name === 'CanceledError' || (err as Error).name === 'AbortError') return;
      const e = err as { response?: { data?: { error?: string } }; message: string };
      setError(e.response?.data?.error ?? e.message);
    } finally { setLoading(false); }
  };

  const handleExisting = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!existingEmail.trim() || !existingPassword) return;
    setError(''); setLoading(true);
    try {
      const { data } = await loginUser(
        existingEmail.trim(), 
        existingPassword, 
        abortControllerRef.current?.signal
      );
      login({ userId: data.userId, username: data.username, token: data.token });
      navigate('/user/home');
    } catch (err: unknown) {
      if ((err as Error).name === 'CanceledError' || (err as Error).name === 'AbortError') return;
      const e = err as { response?: { data?: { error?: string, verified?: boolean, userId?: string } }; message: string };
      const resData = e.response?.data;
      if (resData?.verified === false && resData?.userId) {
        setPendingUserId(resData.userId);
        setOtpPhase(true);
        setError("Account verification pending. Please enter the verification code sent to your email.");
      } else {
        setError(resData?.error ?? e.message);
      }
    } finally { setLoading(false); }
  };

  const handleOtpVerify = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!pendingUserId || !otpCode.trim()) return;
    setError(''); setLoading(true);
    try {
      const { data } = await verifyOtpApi(
        pendingUserId, 
        otpCode.trim(), 
        abortControllerRef.current?.signal
      );
      login({ userId: data.userId, username: data.username, token: data.token });
      navigate('/user/home');
    } catch (err: unknown) {
      if ((err as Error).name === 'CanceledError' || (err as Error).name === 'AbortError') return;
      const e = err as { response?: { data?: { error?: string } }; message: string };
      setError(e.response?.data?.error ?? e.message);
    } finally { setLoading(false); }
  };

  const handleRevoke = async () => {
    if (!pendingUserId) return;
    setLoading(true);
    try {
      await revokeRegistrationApi(pendingUserId, abortControllerRef.current?.signal);
    } catch (err) {
      if ((err as Error).name === 'CanceledError' || (err as Error).name === 'AbortError') return;
      console.error("Revoke error", err);
    } finally {
      setLoading(false);
      setOtpPhase(false);
      setPendingUserId(null);
      setOtpCode('');
      setError('');
    }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: '1.5rem',
      background: 'radial-gradient(ellipse at 50% 0%, rgba(124, 58, 237, 0.15) 0%, transparent 60%), var(--color-bg)',
      overflowY: 'auto'
    }}>
      <div style={{ width: '100%', maxWidth: 400 }} className="animate-fade-up">
        
        {/* Gateway Navigation */}
        {!otpPhase && (
          <button className="btn-ghost" onClick={() => navigate('/')} style={{ marginBottom: '1.5rem', padding: '0.45rem 1rem' }}>
            <ArrowLeft size={13} /> Back to Gateway
          </button>
        )}

        <div className="glass" style={{ padding: '2.5rem 2rem', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
          {otpPhase ? (
            /* OTP Code Verification Form */
            <div className="animate-fade-up">
              <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                <div style={{ 
                  width: 44, height: 44, borderRadius: 12, 
                  background: 'rgba(124, 58, 237, 0.08)', 
                  border: '1px solid rgba(124, 58, 237, 0.2)', 
                  display: 'flex', alignItems: 'center', justifyContent: 'center', 
                  margin: '0 auto 1rem', color: 'var(--color-primary-light)' 
                }}>
                  <KeyRound size={20} />
                </div>
                <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.01em' }}>Verify Account</h1>
                <p style={{ fontSize: 13, color: 'var(--color-muted)', marginTop: 4 }}>
                  Enter the 6-digit OTP code sent to your email
                </p>
              </div>

              <form onSubmit={handleOtpVerify} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div>
                  <label style={{ fontSize: 11, color: 'var(--color-muted)', fontWeight: 600, display: 'block', marginBottom: 6 }}>
                    VERIFICATION CODE
                  </label>
                  <input
                    className="input"
                    placeholder="e.g. 123456"
                    value={otpCode}
                    onChange={e => setOtpCode(e.target.value)}
                    maxLength={6}
                    required
                    style={{ textAlign: 'center', letterSpacing: '0.2em', fontSize: 16 }}
                  />
                </div>
                {error && <p style={{ fontSize: 12.5, color: 'var(--color-warning)', fontWeight: 500, textAlign: 'center' }}>{error}</p>}
                
                <button className="btn-primary" type="submit" disabled={loading || otpCode.trim().length !== 6}>
                  {loading ? <><Spinner size={13} /> Authorizing OTP…</> : 'Complete Registration'}
                </button>
                
                <button className="btn-ghost" type="button" onClick={handleRevoke} disabled={loading} style={{ borderColor: 'rgba(239, 68, 68, 0.2)', color: 'var(--color-danger)' }}>
                  Cancel & Revoke
                </button>
              </form>
            </div>
          ) : (
            /* Standard Register/Login form */
            <>
              {/* Header */}
              <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                <div style={{ 
                  width: 44, height: 44, borderRadius: 12, 
                  background: 'rgba(124, 58, 237, 0.08)', 
                  border: '1px solid rgba(124, 58, 237, 0.2)', 
                  display: 'flex', alignItems: 'center', justifyContent: 'center', 
                  margin: '0 auto 1rem', color: 'var(--color-primary-light)' 
                }}>
                  <ShieldCheck size={20} />
                </div>
                <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.01em' }}>Secure User Portal</h1>
                <p style={{ fontSize: 13, color: 'var(--color-muted)', marginTop: 4 }}>Authenticating via LKH Auth API</p>
              </div>

              {/* Sliding Tabs */}
              <div style={{ display: 'flex', background: 'rgba(0,0,0,0.3)', borderRadius: 10, padding: 3, marginBottom: '2rem' }}>
                {(['new', 'existing'] as const).map(t => (
                  <button key={t} onClick={() => { setTab(t); setError(''); }} style={{
                    flex: 1, padding: '0.55rem', borderRadius: 8, border: 'none',
                    background: tab === t ? 'rgba(255,255,255,0.06)' : 'transparent',
                    color: tab === t ? 'var(--color-text)' : 'var(--color-muted)',
                    fontWeight: tab === t ? 600 : 400, fontSize: 13, cursor: 'pointer', transition: 'all .2s',
                    fontFamily: 'var(--font-display)'
                  }}>{t === 'new' ? 'Create Account' : 'Sign In'}</button>
                ))}
              </div>

              {tab === 'new' ? (
                <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div>
                    <label style={{ fontSize: 11, color: 'var(--color-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                      <User size={12} /> USERNAME
                    </label>
                    <input className="input" placeholder="e.g. alice" value={username} onChange={e => setUsername(e.target.value)} required minLength={2} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: 'var(--color-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                      <Mail size={12} /> EMAIL ADDRESS
                    </label>
                    <input className="input" type="email" placeholder="alice@company.com" value={email} onChange={e => setEmail(e.target.value)} required />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: 'var(--color-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                      <Lock size={12} /> PASSWORD
                    </label>
                    <input className="input" type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: 'var(--color-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                      <Lock size={12} /> CONFIRM PASSWORD
                    </label>
                    <input className="input" type="password" placeholder="••••••••" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required minLength={6} />
                  </div>
                  {error && <p style={{ fontSize: 12, color: 'var(--color-danger)', fontWeight: 500 }}>{error}</p>}
                  <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: 8 }}>
                    {loading ? <><Spinner size={13} /> Requesting OTP…</> : 'Register Workspace'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleExisting} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div>
                    <label style={{ fontSize: 11, color: 'var(--color-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                      <Mail size={12} /> EMAIL ADDRESS
                    </label>
                    <input className="input" type="email" placeholder="alice@company.com" value={existingEmail} onChange={e => setExistingEmail(e.target.value)} required />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: 'var(--color-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                      <Lock size={12} /> PASSWORD
                    </label>
                    <input className="input" type="password" placeholder="••••••••" value={existingPassword} onChange={e => setExistingPassword(e.target.value)} required />
                  </div>
                  {error && <p style={{ fontSize: 12, color: 'var(--color-danger)', fontWeight: 500 }}>{error}</p>}
                  <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: 8 }}>
                    {loading ? <><Spinner size={13} /> Loading Session…</> : 'Authorize Workspace'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
