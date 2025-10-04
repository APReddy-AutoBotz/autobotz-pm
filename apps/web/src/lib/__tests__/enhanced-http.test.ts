import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { 
  apiGet, 
  apiPost, 
  apiPut, 
  apiDelete,
  getNetworkStatus,
  getPreservedRequestData,
  clearPreservedRequestData
} from '../enhanced-http';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock sessionStorage
const mockSessionStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn()
};
Object.defineProperty(window, 'sessionStorage', {
  value: mockSessionStorage
});

// Mock environment
vi.mock('../config/flags', () => ({
  FLAGS: {
    DEMO_MODE: false
  }
}));

describe('Enhanced HTTP Client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockClear();
    mockSessionStorage.getItem.mockClear();
    mockSessionStorage.setItem.mockClear();
    mockSessionStorage.removeItem.mockClear();
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  describe('apiGet', () => {
    it('should make successful GET request', async () => {
      const mockResponse = { data: [{ id: 1, name: 'Test' }] };
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse)
      });

      const result = await apiGet('/test');

      expect(mockFetch).toHaveBeenCalledWith('/api/test', {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Accept': 'application/json'
        },
        signal: expect.any(AbortSignal)
      });
      expect(result).toEqual(mockResponse);
    });

    it('should retry on network failure', async () => {
      const networkError = new Error('Network error');
      networkError.name = 'TypeError';
      
      mockFetch
        .mockRejectedValueOnce(networkError)
        .mockRejectedValueOnce(networkError)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ success: true })
        });

      const result = await apiGet('/test');

      expect(mockFetch).toHaveBeenCalledTimes(3);
      expect(result).toEqual({ success: true });
    });

    it('should handle timeout with retry', async () => {
      const timeoutError = new Error('Request timeout');
      timeoutError.name = 'AbortError';
      
      mockFetch
        .mockRejectedValueOnce(timeoutError)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ success: true })
        });

      const result = await apiGet('/test', { timeout: 5000 });

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(result).toEqual({ success: true });
    });

    it('should handle API error response', async () => {
      const errorResponse = {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input',
          details: { field: 'name' },
          timestamp: '2024-01-01T00:00:00Z',
          requestId: 'req-123',
          retryable: true,
          supportActions: ['Check input', 'Try again']
        }
      };

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(errorResponse)
      });

      try {
        await apiGet('/test');
        expect.fail('Should have thrown an error');
      } catch (error: any) {
        expect(error.message).toBe('Invalid input');
        expect(error.status).toBe(400);
        expect(error.code).toBe('VALIDATION_ERROR');
        expect(error.retryable).toBe(true);
        expect(error.supportActions).toEqual(['Check input', 'Try again']);
      }
    });

    it('should skip retry when skipRetry is true', async () => {
      const networkError = new Error('Network error');
      mockFetch.mockRejectedValueOnce(networkError);

      try {
        await apiGet('/test', { skipRetry: true });
        expect.fail('Should have thrown an error');
      } catch (error) {
        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(error).toBe(networkError);
      }
    });

    it('should respect custom retry configuration', async () => {
      const networkError = new Error('Network error');
      mockFetch
        .mockRejectedValueOnce(networkError)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ success: true })
        });

      const result = await apiGet('/test', {
        retries: {
          maxRetries: 1,
          baseDelay: 100
        }
      });

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(result).toEqual({ success: true });
    });
  });

  describe('apiPost', () => {
    it('should make successful POST request', async () => {
      const requestData = { name: 'Test', value: 123 };
      const responseData = { id: 1, ...requestData };
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(responseData)
      });

      const result = await apiPost('/test', requestData);

      expect(mockFetch).toHaveBeenCalledWith('/api/test', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestData),
        timeout: 15000,
        preserveData: true,
        signal: expect.any(AbortSignal)
      });
      expect(result).toEqual(responseData);
    });

    it('should handle FormData uploads', async () => {
      const formData = new FormData();
      formData.append('file', new Blob(['test'], { type: 'text/plain' }), 'test.txt');
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true, fileId: 'file-123' })
      });

      const result = await apiPost('/upload', formData);

      expect(mockFetch).toHaveBeenCalledWith('/api/upload', {
        method: 'POST',
        credentials: 'include',
        headers: undefined, // No Content-Type for FormData
        body: formData,
        timeout: 60000, // Longer timeout for file uploads
        preserveData: false, // Don't preserve file data
        signal: expect.any(AbortSignal)
      });
      expect(result).toEqual({ success: true, fileId: 'file-123' });
    });

    it('should preserve request data on failure', async () => {
      const requestData = { name: 'Test', value: 123 };
      const networkError = new Error('Network error');
      
      mockFetch.mockRejectedValueOnce(networkError);

      try {
        await apiPost('/test', requestData, { preserveData: true });
        expect.fail('Should have thrown an error');
      } catch (error) {
        expect(mockSessionStorage.setItem).toHaveBeenCalledWith(
          'preserved_request_data',
          JSON.stringify({
            url: '/api/test',
            body: JSON.stringify(requestData),
            timestamp: expect.any(Number)
          })
        );
      }
    });

    it('should clear preserved data on success', async () => {
      const requestData = { name: 'Test' };
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true })
      });

      await apiPost('/test', requestData, { preserveData: true });

      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('preserved_request_data');
    });
  });

  describe('apiPut', () => {
    it('should make successful PUT request', async () => {
      const requestData = { id: 1, name: 'Updated' };
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true })
      });

      const result = await apiPut('/test/1', requestData);

      expect(mockFetch).toHaveBeenCalledWith('/api/test/1', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestData),
        preserveData: true,
        signal: expect.any(AbortSignal)
      });
      expect(result).toEqual({ success: true });
    });
  });

  describe('apiDelete', () => {
    it('should make successful DELETE request', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true })
      });

      const result = await apiDelete('/test/1');

      expect(mockFetch).toHaveBeenCalledWith('/api/test/1', {
        method: 'DELETE',
        credentials: 'include',
        signal: expect.any(AbortSignal)
      });
      expect(result).toEqual({ success: true });
    });
  });

  describe('Network Status Tracking', () => {
    it('should track network status', async () => {
      // Initially should be online
      expect(getNetworkStatus()).toBe('online');

      // Simulate network failure
      mockFetch.mockRejectedValueOnce(new Error('Network error'));
      
      try {
        await apiGet('/test', { skipRetry: true });
      } catch (error) {
        // Network status should be updated
        expect(getNetworkStatus()).toBe('degraded');
      }
    });
  });

  describe('Data Preservation', () => {
    it('should preserve and retrieve request data', () => {
      const preservedData = {
        url: '/api/test',
        body: '{"name":"test"}',
        timestamp: Date.now() - 1000 // 1 second ago
      };

      mockSessionStorage.getItem.mockReturnValueOnce(JSON.stringify(preservedData));

      const result = getPreservedRequestData();
      expect(result).toEqual(preservedData);
    });

    it('should not return expired preserved data', () => {
      const expiredData = {
        url: '/api/test',
        body: '{"name":"test"}',
        timestamp: Date.now() - 400000 // 6+ minutes ago
      };

      mockSessionStorage.getItem.mockReturnValueOnce(JSON.stringify(expiredData));

      const result = getPreservedRequestData();
      expect(result).toBeNull();
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('preserved_request_data');
    });

    it('should clear preserved data', () => {
      clearPreservedRequestData();
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('preserved_request_data');
    });

    it('should handle storage errors gracefully', () => {
      mockSessionStorage.getItem.mockImplementationOnce(() => {
        throw new Error('Storage error');
      });

      const result = getPreservedRequestData();
      expect(result).toBeNull();
    });
  });

  describe('Demo Mode Fallback', () => {
    beforeEach(() => {
      vi.doMock('../config/flags', () => ({
        FLAGS: {
          DEMO_MODE: true
        }
      }));
    });

    it('should return demo data on 401 in demo mode', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        statusText: 'Unauthorized'
      });

      const result = await apiGet('/projects');
      
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('total');
    });

    it('should return demo data on network error in demo mode', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const result = await apiGet('/projects');
      
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('total');
    });
  });

  describe('Error Enhancement', () => {
    it('should enhance timeout errors', async () => {
      const timeoutError = new Error('Request timeout');
      timeoutError.name = 'AbortError';
      
      mockFetch.mockRejectedValueOnce(timeoutError);

      try {
        await apiGet('/test', { skipRetry: true });
        expect.fail('Should have thrown an error');
      } catch (error: any) {
        expect(error.message).toContain('Request timeout for /test');
        expect(error.code).toBe('TIMEOUT');
        expect(error.retryable).toBe(true);
        expect(error.supportActions).toContain('Try again');
      }
    });

    it('should enhance network errors', async () => {
      const networkError = new Error('Failed to fetch');
      
      mockFetch.mockRejectedValueOnce(networkError);

      try {
        await apiGet('/test', { skipRetry: true });
        expect.fail('Should have thrown an error');
      } catch (error: any) {
        expect(error.message).toContain('Network error for /test');
        expect(error.code).toBe('NETWORK_ERROR');
        expect(error.retryable).toBe(true);
        expect(error.supportActions).toContain('Check your internet connection');
      }
    });
  });
});