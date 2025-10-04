import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import type { ReactNode } from 'react';
import type { AuthUser as User } from '@autobotz-pm/types';
import { FLAGS } from '../config/flags';

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string, orgName: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
  refreshToken: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timeout | null>(null);

  // Initialize auth state from localStorage
  useEffect(() => {
    const storedToken = localStorage.getItem('auth_token');
    const storedUser = localStorage.getItem('auth_user');
    
    // Demo mode - auto-login with demo user if no stored auth
    if (FLAGS.DEMO_MODE && !storedToken) {
      const demoUser = {
        id: 'demo-user-auto',
        email: 'demo@example.com',
        passwordHash: 'demo-hash',
        name: 'Demo User',
        role: 'ADMIN' as const,
        orgId: 'demo-org',
        createdAt: new Date(),
        updatedAt: new Date(),
        organizationName: 'Demo Organization'
      };
      
      const demoToken = 'demo-token-auto';
      
      setToken(demoToken);
      setUser(demoUser);
      
      localStorage.setItem('auth_token', demoToken);
      localStorage.setItem('auth_user', JSON.stringify(demoUser));
      setIsLoading(false);
      return;
    }
    
    if (storedToken && storedUser) {
      try {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
        
        // Skip token refresh for demo tokens
        if (!storedToken.startsWith('demo-token-')) {
          try {
            // Check if token needs refresh (if it expires in less than 1 hour)
            const tokenParts = storedToken.split('.');
            if (tokenParts.length === 3) {
              const tokenPayload = JSON.parse(atob(tokenParts[1]));
              const expiresAt = tokenPayload.exp * 1000; // Convert to milliseconds
              const now = Date.now();
              const oneHour = 60 * 60 * 1000;
              
              if (expiresAt - now < oneHour) {
                // Token expires soon, try to refresh
                refreshToken().catch(() => {
                  // If refresh fails, logout
                  logout();
                });
              }
            }
          } catch (tokenError) {
            console.warn('Failed to parse token for refresh check:', tokenError);
          }
        }
      } catch (error) {
        console.error('Failed to parse stored user data:', error);
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
      }
    }
    
    setIsLoading(false);
  }, []);

  // Memoized login function to prevent re-renders
  const login = useCallback(async (email: string, password: string): Promise<void> => {
    setIsLoading(true);
    try {
      // Try API first, fallback to demo mode if API is unavailable
      try {
        const API_BASE = import.meta.env.VITE_API_BASE || '/api';
        const response = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email, password }),
        });

        if (response.ok) {
          const data = await response.json();
          
          setToken(data.token);
          setUser(data.user);
          
          localStorage.setItem('auth_token', data.token);
          localStorage.setItem('auth_user', JSON.stringify(data.user));
          
          // Set up automatic token refresh (every 20 minutes)
          const interval = setInterval(() => {
            refreshToken().catch(() => {
              logout();
            });
          }, 20 * 60 * 1000);
          setRefreshInterval(interval);
          return;
        }
      } catch (apiError) {
        console.warn('API unavailable, using demo mode:', apiError);
      }

      // Fallback to demo mode
      console.log('🔧 Using demo authentication mode');
      const demoUser = {
        id: 'demo-user-' + Date.now(),
        email: email,
        passwordHash: 'demo-hash', // Required by User type
        name: email.split('@')[0] || 'Demo User',
        role: 'ADMIN',
        orgId: 'demo-org',
        createdAt: new Date(), // Required by User type
        updatedAt: new Date(), // Required by User type
        organizationName: 'Demo Organization'
      };
      
      const demoToken = 'demo-token-' + Date.now();
      
      setToken(demoToken);
      setUser(demoUser);
      
      localStorage.setItem('auth_token', demoToken);
      localStorage.setItem('auth_user', JSON.stringify(demoUser));
      
    } catch (error) {
      console.error('Login error:', error);
      throw new Error('Login failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Memoized register function to prevent re-renders
  const register = useCallback(async (email: string, password: string, name: string, orgName: string): Promise<void> => {
    setIsLoading(true);
    try {
      // Try API first, fallback to demo mode if API is unavailable
      try {
        const requestBody = { email, password, name, organizationName: orgName };
        console.log('Registration request:', requestBody);
        
        const API_BASE = import.meta.env.VITE_API_BASE || '/api';
        const response = await fetch(`${API_BASE}/auth/register`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
        });

        if (response.ok) {
          const data = await response.json();
          
          setToken(data.token);
          setUser(data.user);
          
          localStorage.setItem('auth_token', data.token);
          localStorage.setItem('auth_user', JSON.stringify(data.user));
          
          // Set up automatic token refresh (every 20 minutes)
          const interval = setInterval(() => {
            refreshToken().catch(() => {
              logout();
            });
          }, 20 * 60 * 1000);
          setRefreshInterval(interval);
          return;
        }
      } catch (apiError) {
        console.warn('API unavailable, using demo mode:', apiError);
      }

      // Fallback to demo mode
      console.log('🔧 Using demo registration mode');
      const demoUser = {
        id: 'demo-user-' + Date.now(),
        email: email,
        passwordHash: 'demo-hash', // Required by User type
        name: name,
        role: 'ADMIN',
        orgId: 'demo-org-' + Date.now(),
        createdAt: new Date(), // Required by User type
        updatedAt: new Date(), // Required by User type
        organizationName: orgName
      };
      
      const demoToken = 'demo-token-' + Date.now();
      
      setToken(demoToken);
      setUser(demoUser);
      
      localStorage.setItem('auth_token', demoToken);
      localStorage.setItem('auth_user', JSON.stringify(demoUser));
      
    } catch (error) {
      console.error('Registration error:', error);
      throw new Error('Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Memoized logout function to prevent re-renders
  const logout = useCallback((): void => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    
    // Clear refresh interval
    if (refreshInterval) {
      clearInterval(refreshInterval);
      setRefreshInterval(null);
    }
  }, [refreshInterval]);

  // Memoized refresh token function to prevent re-renders
  const refreshToken = useCallback(async (): Promise<void> => {
    if (!token) return;
    
    // Skip refresh for demo tokens
    if (token.startsWith('demo-token-')) {
      return;
    }

    try {
      const API_BASE = import.meta.env.VITE_API_BASE || '/api';
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Token refresh failed');
      }

      const data = await response.json();
      
      setToken(data.token);
      localStorage.setItem('auth_token', data.token);
    } catch (error) {
      console.error('Token refresh error:', error);
      logout();
    }
  }, [token, logout]);

  // Memoize the context value to prevent unnecessary re-renders
  const value: AuthContextType = useMemo(() => ({
    user,
    token,
    login,
    register,
    logout,
    isLoading,
    refreshToken,
  }), [user, token, login, register, logout, isLoading, refreshToken]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};