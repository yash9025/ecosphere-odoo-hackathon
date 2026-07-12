import { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import api, { setupAxiosInterceptors } from '../lib/axios';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  departmentId?: string | null;
  xp?: number;
  points?: number;
}

interface AuthContextType {
  user: User | null;
  accessToken: string | null;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
  isLoading: boolean;
  DEV_setRole?: (role: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = () => {
    setUser(null);
    setAccessToken(null);
    api.post('/auth/logout').catch(() => {});
  };

  useEffect(() => {
    setupAxiosInterceptors(setAccessToken, logout);
    
    const initAuth = async () => {
      try {
        const res = await api.post('/auth/refresh');
        const token = res.data.data.accessToken;
        setAccessToken(token);
        
        // Set auth header immediately so next request works
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;

        // Decode JWT to get userId, then fetch real profile
        const payload = JSON.parse(atob(token.split('.')[1]));

        // Try to get real user info from the users list
        try {
          const usersRes = await api.get('/users');
          const me = usersRes.data.data?.find((u: User) => u.id === payload.userId);
          if (me) {
            setUser(me);
          } else {
            setUser({ id: payload.userId, name: payload.name || 'User', email: payload.email || '', role: payload.role, departmentId: payload.departmentId });
          }
        } catch {
          setUser({ id: payload.userId, name: payload.name || 'User', email: payload.email || '', role: payload.role, departmentId: payload.departmentId });
        }
      } catch (error) {
        // Unauthenticated, perfectly fine on initial load
      } finally {
        setIsLoading(false);
      }
    };
    initAuth();
  }, []);

  useEffect(() => {
    if (accessToken) {
      api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
    } else {
      delete api.defaults.headers.common['Authorization'];
    }
  }, [accessToken]);

  const setAuth = (newUser: User, token: string) => {
    setUser(newUser);
    setAccessToken(token);
  };

  const DEV_setRole = (newRole: string) => {
    if (user) {
      setUser({ ...user, role: newRole });
    }
  };

  return (
    <AuthContext.Provider value={{ user, accessToken, setAuth, logout, isLoading, DEV_setRole }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
