import { FLAGS } from '../config/flags';

export const API_BASE = import.meta.env.VITE_API_BASE || '/api';
export const DEMO_MODE = FLAGS.DEMO_MODE;

// Enhanced error types
export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
    timestamp: string;
    requestId: string;
    retryable?: boolean;
    retryAfter?: number;
    supportActions?: string[];
  };
}

export interface RetryConfig {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  backoffFactor: number;
  retryableStatuses: number[];
  retryableErrors: string[];
}

export interface RequestOptions extends RequestInit {
  timeout?: number;
  retries?: Partial<RetryConfig>;
  skipRetry?: boolean;
  preserveData?: boolean;
}

// Default retry configuration
const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelay: 1000, // 1 second
  maxDelay: 10000, // 10 seconds
  backoffFactor: 2,
  retryableStatuses: [408, 429, 500, 502, 503, 504],
  retryableErrors: ['NETWORK_ERROR', 'TIMEOUT', 'SERVICE_UNAVAILABLE']
};

// Network status tracking
let networkStatus: 'online' | 'offline' | 'degraded' = 'online';
let lastSuccessfulRequest = Date.now();

// Update network status based on request results
function updateNetworkStatus(success: boolean) {
  if (success) {
    networkStatus = 'online';
    lastSuccessfulRequest = Date.now();
  } else {
    const timeSinceSuccess = Date.now() - lastSuccessfulRequest;
    if (timeSinceSuccess > 30000) { // 30 seconds
      networkStatus = 'offline';
    } else if (timeSinceSuccess > 10000) { // 10 seconds
      networkStatus = 'degraded';
    }
  }
}

// Exponential backoff calculation
function calculateDelay(attempt: number, config: RetryConfig): number {
  const delay = config.baseDelay * Math.pow(config.backoffFactor, attempt - 1);
  const jitter = Math.random() * 0.1 * delay; // Add 10% jitter
  return Math.min(delay + jitter, config.maxDelay);
}

// Sleep utility for delays
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Check if error is retryable
function isRetryableError(error: any, config: RetryConfig): boolean {
  if (error.name === 'AbortError') return false;
  if (error.status && config.retryableStatuses.includes(error.status)) return true;
  if (error.code && config.retryableErrors.includes(error.code)) return true;
  if (error.message?.includes('fetch')) return true;
  if (error.message?.includes('timeout')) return true;
  return false;
}

// Enhanced fetch with retry logic and exponential backoff
async function enhancedFetch(
  url: string, 
  options: RequestOptions = {}
): Promise<Response> {
  const {
    timeout = 10000,
    retries = {},
    skipRetry = false,
    preserveData = false,
    ...fetchOptions
  } = options;

  const retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retries };
  let lastError: any;

  // Create abort controller for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  // Preserve data in session storage if requested
  if (preserveData && fetchOptions.body) {
    try {
      sessionStorage.setItem('preserved_request_data', JSON.stringify({
        url,
        body: fetchOptions.body,
        timestamp: Date.now()
      }));
    } catch (e) {
      console.warn('Failed to preserve request data:', e);
    }
  }

  for (let attempt = 1; attempt <= (skipRetry ? 1 : retryConfig.maxRetries + 1); attempt++) {
    try {
      const response = await fetch(url, {
        ...fetchOptions,
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      updateNetworkStatus(true);

      // Clear preserved data on success
      if (preserveData) {
        try {
          sessionStorage.removeItem('preserved_request_data');
        } catch (e) {
          // Ignore storage errors
        }
      }

      return response;
    } catch (error: any) {
      clearTimeout(timeoutId);
      lastError = error;

      // Don't retry on abort or if retries are disabled
      if (error.name === 'AbortError' || skipRetry) {
        updateNetworkStatus(false);
        throw error;
      }

      // Check if we should retry
      if (attempt <= retryConfig.maxRetries && isRetryableError(error, retryConfig)) {
        const delay = calculateDelay(attempt, retryConfig);
        console.warn(`Request failed (attempt ${attempt}/${retryConfig.maxRetries + 1}), retrying in ${delay}ms:`, error.message);
        
        updateNetworkStatus(false);
        await sleep(delay);
        
        // Create new abort controller for next attempt
        const newController = new AbortController();
        const newTimeoutId = setTimeout(() => newController.abort(), timeout);
        fetchOptions.signal = newController.signal;
        
        continue;
      }

      // All retries exhausted
      updateNetworkStatus(false);
      throw error;
    }
  }

  throw lastError;
}

// Demo data fallback (same as original)
export function getDemo<T>(path: string): T {
  // Projects
  if (path.startsWith('/projects')) {
    if (path.includes('/boards')) {
      return {
        data: [
          {
            id: 'demo-board-1',
            name: 'Development Board',
            type: 'KANBAN',
            projectId: 'demo-project-1',
            columns: [
              { id: 'col-1', name: 'To Do', order: 0 },
              { id: 'col-2', name: 'In Progress', order: 1 },
              { id: 'col-3', name: 'Review', order: 2 },
              { id: 'col-4', name: 'Done', order: 3 }
            ],
            createdAt: new Date('2024-01-15').toISOString()
          }
        ],
        total: 1
      } as unknown as T;
    }
    
    return {
      data: [
        {
          id: 'demo-project-1',
          name: 'Demo Project Alpha',
          description: 'A sample project to demonstrate the platform capabilities',
          status: 'active',
          organizationId: 'demo-org',
          ownerId: 'demo-user-1',
          createdAt: new Date('2024-01-15').toISOString(),
          updatedAt: new Date('2024-01-20').toISOString()
        }
      ],
      total: 1
    } as unknown as T;
  }
  
  // Default empty response
  return {
    data: [],
    total: 0
  } as unknown as T;
}

// Enhanced API GET with comprehensive error handling
export async function apiGet<T>(
  path: string, 
  options: RequestOptions = {}
): Promise<T> {
  try {
    const response = await enhancedFetch(`${API_BASE}${path}`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'Accept': 'application/json',
        ...options.headers
      },
      ...options
    });
    
    // Handle demo mode fallback
    if (response.status === 401 && DEMO_MODE) {
      console.warn('🔧 API 401 → demo mode for', path);
      return getDemo<T>(path);
    }
    
    if (!response.ok) {
      if (DEMO_MODE && (response.status >= 500 || networkStatus === 'offline')) {
        console.warn('🔧 API error → demo mode for', path);
        return getDemo<T>(path);
      }
      
      // Parse error response
      let errorData: ApiErrorResponse;
      try {
        errorData = await response.json();
      } catch {
        errorData = {
          error: {
            code: 'UNKNOWN_ERROR',
            message: `${response.status} ${response.statusText}`,
            timestamp: new Date().toISOString(),
            requestId: 'unknown'
          }
        };
      }
      
      // Create enhanced error with additional context
      const error = new Error(errorData.error.message) as any;
      error.status = response.status;
      error.code = errorData.error.code;
      error.details = errorData.error.details;
      error.retryable = errorData.error.retryable;
      error.retryAfter = errorData.error.retryAfter;
      error.supportActions = errorData.error.supportActions;
      error.requestId = errorData.error.requestId;
      
      throw error;
    }
    
    return response.json() as Promise<T>;
  } catch (error: any) {
    // Fallback to demo mode on network errors
    if (DEMO_MODE && (error.name === 'TypeError' || error.message?.includes('fetch'))) {
      console.warn('🔧 Network error → demo mode for', path);
      return getDemo<T>(path);
    }
    
    // Enhance error with additional context
    if (error.name === 'AbortError') {
      error.message = `Request timeout for ${path}. The server may be slow or unavailable.`;
      error.code = 'TIMEOUT';
      error.retryable = true;
      error.supportActions = ['Try again', 'Check your internet connection', 'Contact support if this persists'];
    } else if (error.message?.includes('fetch')) {
      error.message = `Network error for ${path}. Check if the API server is running.`;
      error.code = 'NETWORK_ERROR';
      error.retryable = true;
      error.supportActions = ['Check your internet connection', 'Try again in a moment', 'Contact support if this persists'];
    }
    
    throw error;
  }
}

// Enhanced API POST with file upload failure recovery
export async function apiPost<T>(
  path: string, 
  data?: any, 
  options: RequestOptions = {}
): Promise<T> {
  const isFileUpload = data instanceof FormData;
  
  try {
    const response = await enhancedFetch(`${API_BASE}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: isFileUpload ? undefined : {
        'Content-Type': 'application/json',
        ...options.headers
      },
      body: isFileUpload ? data : (data ? JSON.stringify(data) : undefined),
      timeout: isFileUpload ? 60000 : 15000, // Longer timeout for file uploads
      preserveData: !isFileUpload, // Don't preserve file data
      ...options
    });
    
    // Handle demo mode fallback
    if (response.status === 401 && DEMO_MODE) {
      console.warn('🔧 API 401 → demo mode for POST', path);
      return { success: true, id: `demo-${Date.now()}` } as unknown as T;
    }
    
    if (!response.ok) {
      if (DEMO_MODE && (response.status >= 500 || networkStatus === 'offline')) {
        console.warn('🔧 API error → demo mode for POST', path);
        return { success: true, id: `demo-${Date.now()}` } as unknown as T;
      }
      
      // Parse error response
      let errorData: ApiErrorResponse;
      try {
        errorData = await response.json();
      } catch {
        errorData = {
          error: {
            code: 'UNKNOWN_ERROR',
            message: `${response.status} ${response.statusText}`,
            timestamp: new Date().toISOString(),
            requestId: 'unknown'
          }
        };
      }
      
      // Create enhanced error with file upload context
      const error = new Error(errorData.error.message) as any;
      error.status = response.status;
      error.code = errorData.error.code;
      error.details = errorData.error.details;
      error.retryable = errorData.error.retryable;
      error.retryAfter = errorData.error.retryAfter;
      error.supportActions = errorData.error.supportActions;
      error.requestId = errorData.error.requestId;
      error.isFileUpload = isFileUpload;
      
      // For file uploads, preserve file information
      if (isFileUpload && data instanceof FormData) {
        const files = data.getAll('file') as File[];
        error.fileInfo = files.map(file => ({
          name: file.name,
          size: file.size,
          type: file.type
        }));
      }
      
      throw error;
    }
    
    return response.json() as Promise<T>;
  } catch (error: any) {
    // Fallback to demo mode on network errors
    if (DEMO_MODE && (error.name === 'TypeError' || error.message?.includes('fetch'))) {
      console.warn('🔧 Network error → demo mode for POST', path);
      return { success: true, id: `demo-${Date.now()}` } as unknown as T;
    }
    
    // Enhance error with additional context
    if (error.name === 'AbortError') {
      error.message = `Request timeout for POST ${path}. ${isFileUpload ? 'File upload' : 'Request'} may be too large or server is slow.`;
      error.code = 'TIMEOUT';
      error.retryable = !isFileUpload; // Don't auto-retry file uploads
      error.supportActions = isFileUpload 
        ? ['Try uploading a smaller file', 'Check your internet connection', 'Contact support if this persists']
        : ['Try again', 'Check your internet connection', 'Contact support if this persists'];
    } else if (error.message?.includes('fetch')) {
      error.message = `Network error for POST ${path}. Check if the API server is running.`;
      error.code = 'NETWORK_ERROR';
      error.retryable = !isFileUpload;
      error.supportActions = ['Check your internet connection', 'Try again in a moment', 'Contact support if this persists'];
    }
    
    error.isFileUpload = isFileUpload;
    throw error;
  }
}

// Enhanced API PUT
export async function apiPut<T>(
  path: string, 
  data?: any, 
  options: RequestOptions = {}
): Promise<T> {
  try {
    const response = await enhancedFetch(`${API_BASE}${path}`, {
      method: 'PUT',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      body: data ? JSON.stringify(data) : undefined,
      preserveData: true,
      ...options
    });
    
    if (response.status === 401 && DEMO_MODE) {
      console.warn('🔧 API 401 → demo mode for PUT', path);
      return { success: true } as unknown as T;
    }
    
    if (!response.ok) {
      if (DEMO_MODE && (response.status >= 500 || networkStatus === 'offline')) {
        console.warn('🔧 API error → demo mode for PUT', path);
        return { success: true } as unknown as T;
      }
      
      const errorData: ApiErrorResponse = await response.json();
      const error = new Error(errorData.error.message) as any;
      error.status = response.status;
      error.code = errorData.error.code;
      error.details = errorData.error.details;
      error.retryable = errorData.error.retryable;
      error.supportActions = errorData.error.supportActions;
      
      throw error;
    }
    
    return response.json() as Promise<T>;
  } catch (error: any) {
    if (DEMO_MODE && (error.name === 'TypeError' || error.message?.includes('fetch'))) {
      console.warn('🔧 Network error → demo mode for PUT', path);
      return { success: true } as unknown as T;
    }
    
    throw error;
  }
}

// Enhanced API DELETE
export async function apiDelete<T>(
  path: string, 
  options: RequestOptions = {}
): Promise<T> {
  try {
    const response = await enhancedFetch(`${API_BASE}${path}`, {
      method: 'DELETE',
      credentials: 'include',
      ...options
    });
    
    if (response.status === 401 && DEMO_MODE) {
      console.warn('🔧 API 401 → demo mode for DELETE', path);
      return { success: true } as unknown as T;
    }
    
    if (!response.ok) {
      if (DEMO_MODE && (response.status >= 500 || networkStatus === 'offline')) {
        console.warn('🔧 API error → demo mode for DELETE', path);
        return { success: true } as unknown as T;
      }
      
      const errorData: ApiErrorResponse = await response.json();
      const error = new Error(errorData.error.message) as any;
      error.status = response.status;
      error.code = errorData.error.code;
      error.details = errorData.error.details;
      error.retryable = errorData.error.retryable;
      error.supportActions = errorData.error.supportActions;
      
      throw error;
    }
    
    return response.json() as Promise<T>;
  } catch (error: any) {
    if (DEMO_MODE && (error.name === 'TypeError' || error.message?.includes('fetch'))) {
      console.warn('🔧 Network error → demo mode for DELETE', path);
      return { success: true } as unknown as T;
    }
    
    throw error;
  }
}

// Utility functions
export function getNetworkStatus(): 'online' | 'offline' | 'degraded' {
  return networkStatus;
}

export function getPreservedRequestData(): any {
  try {
    const preserved = sessionStorage.getItem('preserved_request_data');
    if (preserved) {
      const data = JSON.parse(preserved);
      // Only return data that's less than 5 minutes old
      if (Date.now() - data.timestamp < 300000) {
        return data;
      }
      sessionStorage.removeItem('preserved_request_data');
    }
  } catch (e) {
    // Ignore storage errors
  }
  return null;
}

export function clearPreservedRequestData(): void {
  try {
    sessionStorage.removeItem('preserved_request_data');
  } catch (e) {
    // Ignore storage errors
  }
}