import { useState, useEffect, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, LogIn, Users, ArrowRight, LogOut, Copy, Check, Search, Shield, Activity } from 'lucide-react';
import { createGroup, joinGroup, leaveGroup } from '../../api/groupApi';
import { getUser } from '../../api/userApi';
import { useUser } from '../../context/UserContext';
import Spinner from '../../components/shared/Spinner';
import type { GroupSummary } from '../../types';

export default function UserHome() {
  const { user, logout } = useUser();
  const navigate = useNavigate();

  const [myGroups, setMyGroups]     = useState<GroupSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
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
      .then(({ data }) => {
        // Filter out completely deleted (null) or dissolved (isActive = false) groups
        const activeGroups = (data.groups ?? []).filter((g: any) => g && g.isActive !== false);
        setMyGroups(activeGroups);
      })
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

  const handleLeave = async (groupId: string, name: string) => {
    if (!user) return;
    if (!confirm(`Are you sure you want to leave the group "${name || 'Secure Channel'}"? This is irreversible.`)) return;
    setError('');
    try {
      await leaveGroup(groupId, user.userId);
      setMyGroups(prev => prev.filter(g => (g._id ?? g.groupId) !== groupId));
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } }; message: string };
      setError(e.response?.data?.error ?? e.message);
    }
  };

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  // Filter groups based on search query
  const filteredGroups = myGroups.filter(g => 
    g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (g._id ?? g.groupId).toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!user) return null;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)', overflowY: 'auto' }} className="flex flex-col">
      
      {/* Premium Header/Navigation Bar */}
      <header style={{ borderBottom: '1px solid var(--color-border)', background: 'rgba(12, 12, 20, 0.4)', backdropFilter: 'blur(16px)' }} className="sticky top-0 z-30">
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '1rem 1.5rem' }} className="flex justify-between items-center">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: 'linear-gradient(135deg, var(--color-primary), #6d28d9)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', boxShadow: '0 4px 12px rgba(124, 58, 237, 0.3)' }}>
              <Shield size={16} />
            </div>
            <span style={{ fontSize: 16, fontWeight: 800, fontFamily: 'var(--font-display)', letterSpacing: '-0.02em', background: 'linear-gradient(90deg, #fff, var(--color-muted))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Secure Chat
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {/* User Profile Summary */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingRight: 14, borderRight: '1px solid var(--color-border)' }} className="hidden sm:flex">
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 650, fontSize: 12, color: 'var(--color-primary-light)' }}>
                {user.username.slice(0, 2).toUpperCase()}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <span style={{ fontSize: 12.5, fontWeight: 650, lineHeight: 1.2 }}>{user.username}</span>
                <span style={{ fontSize: 9.5, color: 'var(--color-muted)', fontFamily: 'var(--font-mono)' }}>{user.userId.slice(0, 8)}…</span>
              </div>
            </div>

            <button className="btn-ghost" onClick={logout} style={{ fontSize: 12, padding: '0.45rem 1rem', display: 'flex', alignItems: 'center', gap: 6, borderRadius: 10 }}>
              <LogOut size={13} /> Exit Workspace
            </button>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main style={{ maxWidth: 1100, width: '100%', margin: '0 auto', padding: '2.5rem 1.5rem' }} className="flex-1 flex flex-col gap-8 animate-fade-up">
        
        {/* Banner Card */}
        <div className="glass" style={{ padding: '2.25rem 2rem', background: 'radial-gradient(circle at top right, rgba(124, 58, 237, 0.07), transparent 70%), rgba(12, 12, 20, 0.6)', border: '1px solid rgba(139, 92, 246, 0.15)', borderRadius: 20 }}>
          <div style={{ maxWidth: 650 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 99, background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.2)', fontSize: 10.5, fontWeight: 600, color: 'var(--color-success)', textTransform: 'uppercase', marginBottom: 12, letterSpacing: '0.05em' }}>
              <Activity size={10} /> Active Secure Mode
            </span>
            <h2 style={{ fontSize: 'clamp(1.5rem, 4vw, 2.2rem)', fontWeight: 800, lineHeight: 1.15, marginBottom: '0.75rem', letterSpacing: '-0.02em' }}>
              Dynamic Key Tree Environment
            </h2>
            <p style={{ fontSize: 14, color: 'var(--color-muted)', lineHeight: 1.65 }}>
              Welcome to your private cryptographic workspace. All interactions, files, and messages are secured using dynamic bottom-up key derivations.
            </p>
          </div>
        </div>

        {/* Workspace Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Columns - Messaging Channels (List) */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Users size={16} style={{ color: 'var(--color-primary-light)' }} /> Messaging Channels
                </h3>

                {/* Modern Search Filter */}
                <div style={{ position: 'relative', width: '100%', maxWidth: '280px' }} className="w-full sm:w-auto">
                  <Search size={13} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-muted)' }} />
                  <input 
                    className="input" 
                    placeholder="Search channels..." 
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    style={{ paddingLeft: '2.25rem', fontSize: 12.5, borderRadius: 10, height: 34 }}
                  />
                </div>
              </div>

              {loading ? (
                <div className="glass" style={{ display: 'flex', justifyContent: 'center', padding: '4rem', borderRadius: 16 }}><Spinner /></div>
              ) : !filteredGroups.length ? (
                <div className="glass" style={{ padding: '4rem 2rem', textAlign: 'center', border: '1px solid rgba(255, 255, 255, 0.04)', borderRadius: 16 }}>
                  <Users size={32} style={{ color: 'rgba(255,255,255,0.05)', marginBottom: 12 }} />
                  <p style={{ color: 'var(--color-muted)', fontSize: 13.5 }}>
                    {searchQuery ? 'No matching channels found.' : 'No active messaging channels found.'}
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {filteredGroups.map(g => (
                    <div 
                      key={g._id ?? g.groupId} 
                      onClick={() => navigate(`/user/group/${g._id ?? g.groupId}`)}
                      className="glass"
                      style={{ 
                        display: 'flex', alignItems: 'center', gap: 14, 
                        padding: '1.15rem 1.25rem', 
                        cursor: 'pointer',
                        borderRadius: 16,
                        border: '1px solid var(--color-border)'
                      }}
                      onMouseEnter={e => { 
                        e.currentTarget.style.borderColor = 'rgba(124,58,237,0.3)'; 
                        e.currentTarget.style.boxShadow = '0 8px 24px rgba(124,58,237,0.06)';
                      }}
                      onMouseLeave={e => { 
                        e.currentTarget.style.borderColor = 'var(--color-border)';
                        e.currentTarget.style.boxShadow = '';
                      }}
                    >
                      {/* Avatar */}
                      <div style={{ width: 42, height: 42, borderRadius: 12, background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.1), rgba(139, 92, 246, 0.02))', border: '1px solid rgba(124,58,237,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary-light)', flexShrink: 0 }}>
                        <Users size={18} />
                      </div>

                      {/* Info */}
                      <div style={{ flex: 1, overflow: 'hidden' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                          <span style={{ fontWeight: 700, fontSize: 14.5 }}>{g.name || 'Secure Channel'}</span>
                          <span className="badge badge-purple" style={{ fontSize: 9 }}>EPOCH #{g.keyEpoch}</span>
                        </div>
                        <p style={{ fontSize: 11, color: 'var(--color-muted)', fontFamily: 'var(--font-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {g._id ?? g.groupId}
                        </p>
                      </div>

                      {/* Actions */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }} onClick={e => e.stopPropagation()}>
                        <button
                          onClick={() => handleLeave(g._id ?? g.groupId, g.name)}
                          title="Leave Group"
                          className="btn-ghost"
                          style={{
                            padding: '6px 10px',
                            borderRadius: 10,
                            borderColor: 'rgba(239, 68, 68, 0.15)',
                            color: 'var(--color-danger)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 12,
                            height: 32
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239, 68, 68, 0.05)'; }}
                          onMouseLeave={e => { e.currentTarget.style.background = ''; }}
                        >
                          <LogOut size={12} /> <span className="hidden sm:inline">Leave</span>
                        </button>
                        
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--color-muted)', fontSize: 12.5, fontWeight: 500 }} className="hidden sm:flex" onClick={() => navigate(`/user/group/${g._id ?? g.groupId}`)}>
                          <span>Enter</span>
                          <ArrowRight size={13} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column - Action Panels */}
          <div className="flex flex-col gap-6">
            
            {/* Create Group Box */}
            <div className="glass" style={{ padding: '1.75rem', borderRadius: 18, border: '1px solid rgba(255,255,255,0.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '1.25rem' }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(124, 58, 237, 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary-light)' }}>
                  <Plus size={14} />
                </div>
                <h3 style={{ fontSize: 15, fontWeight: 700 }}>Initialize Secure Group</h3>
              </div>
              <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <input className="input" placeholder="e.g. Project Alpha Team" value={groupName} onChange={e => setGroupName(e.target.value)} style={{ fontSize: 13, padding: '0.65rem 0.9rem' }} />
                <button className="btn-primary" type="submit" disabled={creating} style={{ width: '100%', fontSize: 13 }}>
                  {creating ? <><Spinner size={12} /> Allocating Node Keys…</> : 'Generate Group Hub'}
                </button>
              </form>

              {newGroupId && (
                <div className="animate-fade" style={{ marginTop: '1rem', background: 'rgba(124,58,237,0.04)', border: '1px solid rgba(124,58,237,0.15)', borderRadius: 12, padding: '1rem' }}>
                  <span style={{ fontSize: 9.5, color: 'var(--color-primary-light)', fontWeight: 700, display: 'block', marginBottom: 6, letterSpacing: '0.08em' }}>SHARE HIERARCHY ID:</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <code style={{ fontSize: 10.5, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--color-text)', fontFamily: 'var(--font-mono)' }}>{newGroupId}</code>
                    <button onClick={() => copy(newGroupId)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-primary-light)', padding: 4 }}>
                      {copied ? <Check size={13} color="var(--color-success)" /> : <Copy size={13} />}
                    </button>
                  </div>
                  <button className="btn-primary" onClick={() => navigate(`/user/group/${newGroupId}`)} style={{ width: '100%', padding: '0.45rem', fontSize: 12 }}>
                    Open Channel
                  </button>
                </div>
              )}
            </div>

            {/* Join Group Box */}
            <div className="glass" style={{ padding: '1.75rem', borderRadius: 18, border: '1px solid rgba(255,255,255,0.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '1.25rem' }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(16, 185, 129, 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-success)' }}>
                  <LogIn size={14} />
                </div>
                <h3 style={{ fontSize: 15, fontWeight: 700 }}>Connect to Group ID</h3>
              </div>
              <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <input className="input" placeholder="Paste secure group ID" value={joinId} onChange={e => setJoinId(e.target.value)} required style={{ fontSize: 13, padding: '0.65rem 0.9rem' }} />
                <button className="btn-primary" type="submit" disabled={joining || !joinId.trim()} style={{ width: '100%', fontSize: 13, background: 'linear-gradient(135deg, var(--color-success), #047857)', boxShadow: '0 4px 15px rgba(16, 185, 129, 0.2)' }}>
                  {joining ? <><Spinner size={12} /> Rekeying Key Tree…</> : 'Attach to Hub'}
                </button>
              </form>
            </div>
            
            {error && <p style={{ color: 'var(--color-danger)', fontSize: 12.5, fontWeight: 500, textAlign: 'center' }} className="animate-fade">{error}</p>}
          </div>

        </div>

      </main>
    </div>
  );
}
