import { createContext, useContext, useState, type ReactNode } from 'react';
import type { UserData } from '../types';

interface UserContextValue {
  user: UserData | null;
  login: (userData: UserData) => void;
  logout: () => void;
}

const UserContext = createContext<UserContextValue | null>(null);

interface UserProviderProps {
  children: ReactNode;
}

export function UserProvider({ children }: UserProviderProps) {
  const [user, setUser] = useState<UserData | null>(() => {
    try { return JSON.parse(sessionStorage.getItem('avl_user') ?? 'null') as UserData | null; }
    catch { return null; }
  });

  const login = (userData: UserData) => {
    setUser(userData);
    sessionStorage.setItem('avl_user', JSON.stringify(userData));
  };

  const logout = () => {
    setUser(null);
    sessionStorage.removeItem('avl_user');
  };

  return (
    <UserContext.Provider value={{ user, login, logout }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useUser must be used inside <UserProvider>');
  return ctx;
}
