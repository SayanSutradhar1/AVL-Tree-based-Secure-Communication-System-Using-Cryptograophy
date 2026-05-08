import { useState, useEffect, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, LogIn, Users, ArrowRight, LogOut, Copy, Check } from 'lucide-react';
import { createGroup, joinGroup } from '../../api/groupApi';
import { getUser } from '../../api/userApi';
import { useUser } from '../../context/UserContext';
import Spinner from '../../components/shared/Spinner';
import type { GroupSummary } from '../../types';

export default function UserHome() {
  const { user, logout } = useUser();
  const navigate = useNavigate();

  const [myGroups, setMyGroups]     = useState<GroupSummary[]>([]);
  const [loading, setLoading]       = useState(true);
  const [groupName, setGroupName]   = useState('');
  const [joinId, setJoinId]         = useState('');
  const [error, setError]           = useState('');
  const [creating, setCreating]     = useState(false);
  const [joining, setJoining]       = useState(false);
  const [newGroupId, setNewGroupId] = useState<string | null>(null);
  const [copied, setCopied]         = useState(false);

  useEffect(() => {
    if (!user) { navigate('/user'); return; }
    getUser(user.userId)
      .then(({ data }) => setMyGroups(data.groups ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user, navigate]);

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setError(''); setCreating(true);
    try {
      if (!user) return;
      const { data } = await createGroup(user.userId, groupName.trim() || undefined);
      setNewGroupId(data.groupId);
      setGroupName('');
      setMyGroups(prev => [...prev, data]);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } }; message: string };
      setError(e.response?.data?.error ?? e.message);
    } finally { setCreating(false); }
  };

  const handleJoin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setError(''); setJoining(true);
    try {
      if (!user) return;
      await joinGroup(joinId.trim(), user.userId);
      navigate(`/user/group/${joinId.trim()}`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } }; message: string };
      setError(e.response?.data?.error ?? e.message);
    } finally { setJoining(false); }
  };

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  if (!user) return null;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)', padding: '1.5rem' }}>
      {/* Header */}
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800 }}>Welcome, {user.username}</h1>
            <p style={{ fontSize: 12, color: 'var(--color-muted)', fontFamily: 'monospace' }}>ID: {user.userId}</p>
          </div>
          <button className="btn-ghost" onClick={logout} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <LogOut size={13} /> Sign Out
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '2rem' }}>
          {/* Create Group */}
          <div className="glass" style={{ padding: '1.5rem' }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Plus size={16} style={{ color: 'var(--color-primary)' }} /> Create Group
            </h2>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <input className="input" placeholder="Group name (optional)" value={groupName} onChange={e => setGroupName(e.target.value)} />
              <button className="btn-primary" type="submit" disabled={creating} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                {creating ? <><Spinner size={13} /> Creating…</> : 'Create & Get ID'}
              </button>
            </form>
            {newGroupId && (
              <div className="animate-fade" style={{ marginTop: '0.75rem', background: 'hsla(258,80%,65%,0.08)', border: '1px solid hsla(258,80%,65%,0.2)', borderRadius: 8, padding: '0.75rem' }}>
                <p style={{ fontSize: 11, color: 'hsl(258,80%,75%)', fontWeight: 600, marginBottom: 4 }}>Share this Group ID:</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <code style={{ fontSize: 11, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--color-text)' }}>{newGroupId}</code>
                  <button onClick={() => copy(newGroupId)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-primary)' }}>
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                </div>
                <button className="btn-primary" onClick={() => navigate(`/user/group/${newGroupId}`)} style={{ width: '100%', marginTop: 8, fontSize: 12 }}>
                  Open Chat →
                </button>
              </div>
            )}
          </div>

          {/* Join Group */}
          <div className="glass" style={{ padding: '1.5rem' }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <LogIn size={16} style={{ color: '#10b981' }} /> Join Group
            </h2>
            <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <input className="input" placeholder="Paste Group ID from creator" value={joinId} onChange={e => setJoinId(e.target.value)} required />
              <button className="btn-primary" type="submit" disabled={joining || !joinId.trim()} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                {joining ? <><Spinner size={13} /> Joining…</> : 'Join Group'}
              </button>
            </form>
          </div>
        </div>

        {error && <p className="animate-fade" style={{ color: 'var(--color-danger)', fontSize: 13, marginBottom: '1rem' }}>{error}</p>}

        {/* My Groups */}
        <div className="glass" style={{ padding: '1.5rem' }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Users size={15} style={{ color: 'var(--color-primary)' }} /> My Groups
          </h2>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}><Spinner /></div>
          ) : !myGroups.length ? (
            <p style={{ color: 'var(--color-muted)', fontSize: 13 }}>No groups yet — create or join one above.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {myGroups.map(g => (
                <div key={g._id ?? g.groupId} onClick={() => navigate(`/user/group/${g._id ?? g.groupId}`)}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0.75rem 1rem', background: 'rgba(255,255,255,0.04)', borderRadius: 10, border: '1px solid var(--color-border)', cursor: 'pointer', transition: 'background .15s' }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: 'hsla(258,80%,65%,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)', flexShrink: 0 }}>
                    <Users size={16} />
                  </div>
                  <div style={{ flex: 1, overflow: 'hidden' }}>
                    <p style={{ fontWeight: 600, fontSize: 14 }}>{g.name || 'Unnamed Group'}</p>
                    <p style={{ fontSize: 11, color: 'var(--color-muted)', fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g._id ?? g.groupId}</p>
                  </div>
                  <ArrowRight size={15} style={{ color: 'var(--color-muted)', flexShrink: 0 }} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
