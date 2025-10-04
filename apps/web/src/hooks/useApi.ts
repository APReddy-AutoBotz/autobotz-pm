import { useAuth } from './useAuth';
import { API_BASE, DEMO_MODE, getDemo, apiGet, apiPost } from '../lib/http';

interface ApiOptions {
  method?: string;
  body?: any;
  headers?: Record<string, string>;
}

export const useApi = () => {
  const { token, logout } = useAuth();

  const apiCall = async (endpoint: string, options: ApiOptions = {}) => {
    const { method = 'GET', body, headers = {} } = options;

    const config: RequestInit = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      credentials: 'include',
    };

    // Add authorization header if token exists
    if (token) {
      config.headers = {
        ...config.headers,
        Authorization: `Bearer ${token}`,
      };
    }

    // Add body if provided
    if (body) {
      config.body = JSON.stringify(body);
    }

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, config);

      // Handle unauthorized responses
      if (response.status === 401) {
        if (DEMO_MODE) {
          console.warn('🔧 API 401 → demo mode for:', endpoint);
          return { data: getDemo(endpoint) };
        }
        logout();
        throw new Error('Session expired. Please log in again.');
      }

      if (!response.ok) {
        if (DEMO_MODE) {
          console.warn('🔧 API error → demo mode for:', endpoint);
          return { data: getDemo(endpoint) };
        }
        const error = await response.json().catch(() => ({ message: 'Request failed' }));
        throw new Error(error.message || `Request failed with status ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      if (DEMO_MODE) {
        console.warn('🔧 Network error → demo mode for:', endpoint);
        return { data: getDemo(endpoint) };
      }
      
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('Network error occurred');
    }
  };

  // Create axios-like interface for compatibility
  const api = {
    get: (endpoint: string) => apiCall(endpoint, { method: 'GET' }),
    post: (endpoint: string, data?: any) => apiCall(endpoint, { method: 'POST', body: data }),
    put: (endpoint: string, data?: any) => apiCall(endpoint, { method: 'PUT', body: data }),
    delete: (endpoint: string) => apiCall(endpoint, { method: 'DELETE' }),
    patch: (endpoint: string, data?: any) => apiCall(endpoint, { method: 'PATCH', body: data }),
  };

  return { apiCall, api };
};