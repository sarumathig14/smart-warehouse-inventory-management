import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

function getStoredUser() {
  try {
    const raw = localStorage.getItem('nexuswms_user') || sessionStorage.getItem('nexuswms_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getStoredToken() {
  return localStorage.getItem('nexuswms_token') || sessionStorage.getItem('nexuswms_token') || null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getStoredUser);
  const [token, setToken] = useState(getStoredToken);
  const [loading, setLoading] = useState(true);

  const persistSession = useCallback((newToken, newUser, remember = true) => {
    localStorage.removeItem('nexuswms_token');
    localStorage.removeItem('nexuswms_user');
    sessionStorage.removeItem('nexuswms_token');
    sessionStorage.removeItem('nexuswms_user');

    const storage = remember ? localStorage : sessionStorage;
    storage.setItem('nexuswms_token', newToken);
    storage.setItem('nexuswms_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('nexuswms_token');
    localStorage.removeItem('nexuswms_user');
    sessionStorage.removeItem('nexuswms_token');
    sessionStorage.removeItem('nexuswms_user');
    setToken(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const currentToken = getStoredToken();
    if (!currentToken) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      const freshUser = res.data.data;
      setUser(freshUser);
      const storage = localStorage.getItem('nexuswms_token') ? localStorage : sessionStorage;
      storage.setItem('nexuswms_user', JSON.stringify(freshUser));
    } catch {
      logout();
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (email, password, remember = true) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: newToken, user: newUser } = res.data.data;
    persistSession(newToken, newUser, remember);
    return newUser;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    const { token: newToken, user: newUser } = res.data.data;
    persistSession(newToken, newUser, true);
    return newUser;
  };

  const hasRole = useCallback(
    (...roles) => {
      if (!user) return false;
      return roles.includes(user.role);
    },
    [user]
  );

  const canManage = hasRole('admin', 'warehouse_manager');
  const canOperateStock = hasRole('admin', 'warehouse_manager', 'staff');
  const isAdmin = hasRole('admin');

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        refreshProfile,
        setUser,
        hasRole,
        canManage,
        canOperateStock,
        isAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
