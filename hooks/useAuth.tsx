/**
 * CarbonQuest Authentication Hook & Context
 * Milestone 6 - Role-Based Access Control State Management
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthUserDto, loginApi, registerApi, RegisterPayload } from '@/services/api';

const AUTH_TOKEN_KEY = '@carbonquest_auth_token_v1';
const AUTH_USER_KEY = '@carbonquest_auth_user_v1';

export interface AuthContextType {
  user: AuthUserDto | null;
  token: string | null;
  isVerifier: boolean;
  isAdmin: boolean;
  isLoadingAuth: boolean;
  login: (email: string, password: string) => Promise<AuthUserDto>;
  register: (payload: RegisterPayload) => Promise<AuthUserDto>;
  loginAsDemoUser: () => Promise<AuthUserDto>;
  loginAsDemoVerifier: () => Promise<AuthUserDto>;
  loginAsVerifier: (verifierNumber: 1 | 2 | 3) => Promise<AuthUserDto>;
  loginAsDemoAdmin: () => Promise<AuthUserDto>;
  logout: () => Promise<void>;
  updateUserWallet: (walletAddress: string | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUserDto | null>({
    id: 'user-demo-1',
    name: 'Alex Rivers',
    email: 'alex.rivers@carbonquest.eco',
    role: 'USER',
    walletAddress: '0x71C5698b259E1882d921B7208E776F6b37775949',
  });
  const [token, setToken] = useState<string | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState<boolean>(true);

  // Load persisted session on startup
  useEffect(() => {
    async function loadSession() {
      try {
        const [savedToken, savedUserRaw] = await Promise.all([
          AsyncStorage.getItem(AUTH_TOKEN_KEY),
          AsyncStorage.getItem(AUTH_USER_KEY),
        ]);

        if (savedToken && savedUserRaw) {
          const parsedUser = JSON.parse(savedUserRaw);
          setToken(savedToken);
          setUser(parsedUser);
        } else {
          // Initialize active session with default demo user
          try {
            const loginRes = await loginApi('alex.rivers@carbonquest.eco', 'user123');
            setToken(loginRes.token);
            setUser(loginRes.user);
            await Promise.all([
              AsyncStorage.setItem(AUTH_TOKEN_KEY, loginRes.token),
              AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(loginRes.user)),
            ]);
          } catch (autoLoginErr) {
            console.warn('[AuthProvider] Failed to auto-login demo user on startup:', autoLoginErr);
          }
        }
      } catch (err) {
        console.warn('[AuthProvider] Failed to load auth session:', err);
      } finally {
        setIsLoadingAuth(false);
      }
    }

    loadSession();
  }, []);

  const login = async (email: string, password: string): Promise<AuthUserDto> => {
    const res = await loginApi(email, password);
    setToken(res.token);
    setUser(res.user);

    await Promise.all([
      AsyncStorage.setItem(AUTH_TOKEN_KEY, res.token),
      AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(res.user)),
    ]);

    return res.user;
  };

  const register = async (payload: RegisterPayload): Promise<AuthUserDto> => {
    const res = await registerApi(payload);
    setToken(res.token);
    setUser(res.user);

    await Promise.all([
      AsyncStorage.setItem(AUTH_TOKEN_KEY, res.token),
      AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(res.user)),
    ]);

    return res.user;
  };

  const loginAsDemoUser = async (): Promise<AuthUserDto> => {
    return await login('alex.rivers@carbonquest.eco', 'user123');
  };

  const loginAsDemoVerifier = async (): Promise<AuthUserDto> => {
    return await login('verifier1@carbonquest.eco', 'verifier123');
  };

  const loginAsVerifier = async (verifierNumber: 1 | 2 | 3): Promise<AuthUserDto> => {
    const emails: Record<number, string> = {
      1: 'verifier1@carbonquest.eco',
      2: 'verifier2@carbonquest.eco',
      3: 'verifier3@carbonquest.eco',
    };
    return await login(emails[verifierNumber] || 'verifier1@carbonquest.eco', 'verifier123');
  };

  const loginAsDemoAdmin = async (): Promise<AuthUserDto> => {
    return await login('admin@carbonquest.eco', 'admin123');
  };

  const logout = async () => {
    setToken(null);
    setUser(null);
    await Promise.all([
      AsyncStorage.removeItem(AUTH_TOKEN_KEY),
      AsyncStorage.removeItem(AUTH_USER_KEY),
    ]);
  };

  const updateUserWallet = (walletAddress: string | null) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, walletAddress };
      AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(updated)).catch((err) =>
        console.warn('[AuthProvider] Failed to persist updated user wallet:', err)
      );
      return updated;
    });
  };

  const isVerifier = user?.role === 'VERIFIER';
  const isAdmin = user?.role === 'ADMIN';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isVerifier,
        isAdmin,
        isLoadingAuth,
        login,
        register,
        loginAsDemoUser,
        loginAsDemoVerifier,
        loginAsVerifier,
        loginAsDemoAdmin,
        logout,
        updateUserWallet,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default useAuth;
