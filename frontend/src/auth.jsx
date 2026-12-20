import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, session, setUnauthorizedHandler } from './api';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => session.load()?.user || null);

  const logout = useCallback(() => { session.clear(); setUser(null); }, []);
  useEffect(() => { setUnauthorizedHandler(logout); }, [logout]);

  const login = async (email, password) => {
    const data = await api.login(email, password);
    session.save(data);
    setUser(data.user);
  };

  return <AuthCtx.Provider value={{ user, login, logout }}>{children}</AuthCtx.Provider>;
}
