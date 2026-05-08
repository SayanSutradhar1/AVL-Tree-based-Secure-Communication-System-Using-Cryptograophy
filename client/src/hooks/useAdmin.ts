import { useState, useEffect, useCallback } from 'react';
import { listGroups, getGroup } from '../api/groupApi';
import { listUsers } from '../api/userApi';
import type { GroupSummary, GroupDetail } from '../types';

interface UseAdminReturn {
  groups: GroupSummary[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

/** Polls active groups and provides helpers for the admin dashboard. */
export function useAdmin(pollInterval = 10000): UseAdminReturn {
  const [groups,  setGroups]  = useState<GroupSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  const fetchGroups = useCallback(async () => {
    try {
      const { data } = await listGroups();
      setGroups(data);
      setError(null);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } }; message: string };
      setError(err.response?.data?.error ?? err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchGroups();
    const id = setInterval(() => void fetchGroups(), pollInterval);
    return () => clearInterval(id);
  }, [fetchGroups, pollInterval]);

  return { groups, loading, error, refresh: fetchGroups };
}

interface UseAdminGroupReturn {
  group: GroupDetail | null;
  userMap: Record<string, string>;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

/** Fetches a single group for the admin detail view. */
export function useAdminGroup(groupId: string | undefined): UseAdminGroupReturn {
  const [group,   setGroup]   = useState<GroupDetail | null>(null);
  const [userMap, setUserMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  const fetchGroup = useCallback(async () => {
    if (!groupId) return;
    try {
      setLoading(true);
      const [groupRes, usersRes] = await Promise.all([
        getGroup(groupId),
        listUsers()
      ]);
      setGroup(groupRes.data);
      
      const map: Record<string, string> = {};
      usersRes.data.forEach((u: any) => {
        const id = u._id || u.userId;
        if (id) map[id] = u.username;
      });
      setUserMap(map);
      
      setError(null);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } }; message: string };
      setError(err.response?.data?.error ?? err.message);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => { void fetchGroup(); }, [fetchGroup]);

  return { group, userMap, loading, error, refresh: fetchGroup };
}
