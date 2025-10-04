import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useErrorRecovery, useAsyncWithRecovery, useFormWithRecovery } from '../useErrorRecovery';

// Mock sessionStorage
const mockSessionStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn()
};
Object.defineProperty(window, 'sessionStorage', {
  value: mockSessionStorage
});

// Mock enhanced-http
vi.mock('../../lib/enhanced-http', () => ({
  getPreservedRequestData: vi.fn(),
  clearPreservedRequestData: vi.fn()
}));

describe('useErrorRecovery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should initialize with default state', () => {
    const { result } = renderHook(() => useErrorRecovery());

    expect(result.current.error).toBeNull();
    expect(result.current.isRecovering).toBe(false);
    expect(result.current.recoveryAttempts).toBe(0);
    expect(result.current.canRecover).toBe(true);
    expect(result.current.preservedData).toBeNull();
    expect(result.current.lastErrorTime).toBeNull();
  });

  it('should handle error correctly', () => {
    const onError = vi.fn();
    const { result } = renderHook(() => useErrorRecovery({ onError }));
    const testError = new Error('Test error');

    act(() => {
      result.current.handleError(testError);
    });

    expect(result.current.error).toBe(testError);
    expect(result.current.lastErrorTime).toBeGreaterThan(0);
    expect(result.current.canRecover).toBe(true);
    expect(onError).toHaveBeenCalledWith(testError);
  });

  it('should auto-recover when enabled', () => {
    const onRecover = vi.fn();
    const { result } = renderHook(() => 
      useErrorRecovery({ autoRecover: true, retryDelay: 1000, onRecover })
    );
    const testError = new Error('Test error');

    act(() => {
      result.current.handleError(testError);
    });

    expect(result.current.isRecovering).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(result.current.isRecovering).toBe(false);
    expect(result.current.recoveryAttempts).toBe(1);
    expect(result.current.error).toBeNull();
    expect(onRecover).toHaveBeenCalled();
  });

  it('should use exponential backoff for retries', () => {
    const { result } = renderHook(() => 
      useErrorRecovery({ autoRecover: true, retryDelay: 1000 })
    );
    const testError = new Error('Test error');

    // First error
    act(() => {
      result.current.handleError(testError);
    });

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(result.current.recoveryAttempts).toBe(1);

    // Second error (should have longer delay)
    act(() => {
      result.current.handleError(testError);
    });

    // First delay (1000ms) shouldn't be enough
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.isRecovering).toBe(true);

    // Second delay (2000ms) should complete recovery
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current.isRecovering).toBe(false);
    expect(result.current.recoveryAttempts).toBe(2);
  });

  it('should stop recovery when max retries reached', () => {
    const { result } = renderHook(() => 
      useErrorRecovery({ maxRetries: 2 })
    );
    const testError = new Error('Test error');

    // Exceed max retries
    act(() => {
      result.current.handleError(testError);
    });
    act(() => {
      result.current.handleError(testError);
    });
    act(() => {
      result.current.handleError(testError);
    });

    expect(result.current.canRecover).toBe(false);
    expect(result.current.recoveryAttempts).toBe(3);
  });

  it('should manually recover', () => {
    const onRecover = vi.fn();
    const { result } = renderHook(() => useErrorRecovery({ onRecover }));
    const testError = new Error('Test error');

    act(() => {
      result.current.handleError(testError);
    });

    expect(result.current.error).toBe(testError);

    act(() => {
      result.current.recover();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.lastErrorTime).toBeNull();
    expect(onRecover).toHaveBeenCalled();
  });

  it('should reset state completely', () => {
    const { result } = renderHook(() => useErrorRecovery());
    const testError = new Error('Test error');

    act(() => {
      result.current.handleError(testError);
    });

    act(() => {
      result.current.reset();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.isRecovering).toBe(false);
    expect(result.current.recoveryAttempts).toBe(0);
    expect(result.current.canRecover).toBe(true);
    expect(result.current.preservedData).toBeNull();
    expect(result.current.lastErrorTime).toBeNull();
  });

  it('should handle component unmount gracefully', () => {
    const { result, unmount } = renderHook(() => 
      useErrorRecovery({ autoRecover: true, retryDelay: 1000 })
    );
    const testError = new Error('Test error');

    act(() => {
      result.current.handleError(testError);
    });

    expect(result.current.isRecovering).toBe(true);

    // Unmount component
    unmount();

    // Timer should not cause state updates after unmount
    act(() => {
      vi.advanceTimersByTime(2000);
    });

    // No errors should be thrown
  });
});

describe('useAsyncWithRecovery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should execute async function successfully', async () => {
    const asyncFn = vi.fn().mockResolvedValue({ data: 'success' });
    const onSuccess = vi.fn();
    
    const { result } = renderHook(() => 
      useAsyncWithRecovery(asyncFn, { onSuccess })
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.result).toBeNull();

    await act(async () => {
      await result.current.execute();
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.result).toEqual({ data: 'success' });
    expect(onSuccess).toHaveBeenCalledWith({ data: 'success' });
    expect(asyncFn).toHaveBeenCalledTimes(1);
  });

  it('should handle async function failure', async () => {
    const asyncFn = vi.fn().mockRejectedValue(new Error('Async error'));
    const onError = vi.fn();
    
    const { result } = renderHook(() => 
      useAsyncWithRecovery(asyncFn, { onError })
    );

    await act(async () => {
      await result.current.execute();
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.error?.message).toBe('Async error');
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
  });

  it('should retry failed async function', async () => {
    const asyncFn = vi.fn()
      .mockRejectedValueOnce(new Error('First failure'))
      .mockResolvedValueOnce({ data: 'success' });
    
    const { result } = renderHook(() => useAsyncWithRecovery(asyncFn));

    // First execution fails
    await act(async () => {
      await result.current.execute();
    });

    expect(result.current.error?.message).toBe('First failure');

    // Retry succeeds
    await act(async () => {
      await result.current.retry();
    });

    expect(result.current.result).toEqual({ data: 'success' });
    expect(result.current.error).toBeNull();
    expect(asyncFn).toHaveBeenCalledTimes(2);
  });

  it('should prevent concurrent executions', async () => {
    const asyncFn = vi.fn().mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve({ data: 'success' }), 100))
    );
    
    const { result } = renderHook(() => useAsyncWithRecovery(asyncFn));

    // Start first execution
    const promise1 = act(async () => {
      await result.current.execute();
    });

    expect(result.current.loading).toBe(true);

    // Try to start second execution while first is running
    const promise2 = act(async () => {
      await result.current.execute();
    });

    await Promise.all([promise1, promise2]);

    // Should only be called once
    expect(asyncFn).toHaveBeenCalledTimes(1);
  });
});

describe('useFormWithRecovery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSessionStorage.getItem.mockClear();
    mockSessionStorage.setItem.mockClear();
    mockSessionStorage.removeItem.mockClear();
  });

  it('should submit form successfully', async () => {
    const submitFn = vi.fn().mockResolvedValue({ success: true });
    const formData = { name: 'Test', email: 'test@example.com' };
    
    const { result } = renderHook(() => useFormWithRecovery(submitFn));

    expect(result.current.submitting).toBe(false);
    expect(result.current.submitted).toBe(false);

    await act(async () => {
      await result.current.submit(formData);
    });

    expect(result.current.submitting).toBe(false);
    expect(result.current.submitted).toBe(true);
    expect(submitFn).toHaveBeenCalledWith(formData);
    expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('preserved_form_data');
  });

  it('should preserve form data on failure', async () => {
    const submitFn = vi.fn().mockRejectedValue(new Error('Submit failed'));
    const formData = { name: 'Test', email: 'test@example.com' };
    
    const { result } = renderHook(() => useFormWithRecovery(submitFn));

    try {
      await act(async () => {
        await result.current.submit(formData);
      });
    } catch (error) {
      // Expected to throw
    }

    expect(result.current.submitting).toBe(false);
    expect(result.current.submitted).toBe(false);
    expect(result.current.error?.message).toBe('Submit failed');
    expect(mockSessionStorage.setItem).toHaveBeenCalledWith(
      'preserved_form_data',
      JSON.stringify({
        data: formData,
        timestamp: expect.any(Number)
      })
    );
  });

  it('should retrieve preserved form data', () => {
    const preservedData = {
      data: { name: 'Test', email: 'test@example.com' },
      timestamp: Date.now() - 1000 // 1 second ago
    };
    
    mockSessionStorage.getItem.mockReturnValueOnce(JSON.stringify(preservedData));
    
    const { result } = renderHook(() => useFormWithRecovery(vi.fn()));
    
    const retrieved = result.current.getPreservedFormData();
    expect(retrieved).toEqual(preservedData.data);
  });

  it('should not return expired preserved form data', () => {
    const expiredData = {
      data: { name: 'Test', email: 'test@example.com' },
      timestamp: Date.now() - 2000000 // Over 30 minutes ago
    };
    
    mockSessionStorage.getItem.mockReturnValueOnce(JSON.stringify(expiredData));
    
    const { result } = renderHook(() => useFormWithRecovery(vi.fn()));
    
    const retrieved = result.current.getPreservedFormData();
    expect(retrieved).toBeNull();
    expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('preserved_form_data');
  });

  it('should clear preserved form data', () => {
    const { result } = renderHook(() => useFormWithRecovery(vi.fn()));
    
    result.current.clearPreservedFormData();
    expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('preserved_form_data');
  });

  it('should retry form submission', async () => {
    const submitFn = vi.fn()
      .mockRejectedValueOnce(new Error('First failure'))
      .mockResolvedValueOnce({ success: true });
    const formData = { name: 'Test' };
    
    const { result } = renderHook(() => useFormWithRecovery(submitFn));

    // First submission fails
    try {
      await act(async () => {
        await result.current.submit(formData);
      });
    } catch (error) {
      // Expected to throw
    }

    expect(result.current.error?.message).toBe('First failure');

    // Retry succeeds
    await act(async () => {
      await result.current.retry(formData);
    });

    expect(result.current.submitted).toBe(true);
    expect(result.current.error).toBeNull();
    expect(submitFn).toHaveBeenCalledTimes(2);
  });

  it('should prevent concurrent submissions', async () => {
    const submitFn = vi.fn().mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve({ success: true }), 100))
    );
    const formData = { name: 'Test' };
    
    const { result } = renderHook(() => useFormWithRecovery(submitFn));

    // Start first submission
    const promise1 = act(async () => {
      await result.current.submit(formData);
    });

    expect(result.current.submitting).toBe(true);

    // Try to start second submission while first is running
    const promise2 = act(async () => {
      await result.current.submit(formData);
    });

    await Promise.all([promise1, promise2]);

    // Should only be called once
    expect(submitFn).toHaveBeenCalledTimes(1);
  });

  it('should handle storage errors gracefully', () => {
    mockSessionStorage.getItem.mockImplementationOnce(() => {
      throw new Error('Storage error');
    });
    
    const { result } = renderHook(() => useFormWithRecovery(vi.fn()));
    
    const retrieved = result.current.getPreservedFormData();
    expect(retrieved).toBeNull();
  });
});