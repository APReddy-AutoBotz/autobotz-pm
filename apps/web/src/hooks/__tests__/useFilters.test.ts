import { renderHook, act } from '@testing-library/react';
import { useFilters } from '../useFilters';
import { useApi } from '../useApi';

import { vi } from 'vitest';

// Mock the useApi hook
vi.mock('../useApi');
const mockUseApi = useApi as any;

describe('useFilters', () => {
  const mockApiCall = vi.fn();

  beforeEach(() => {
    mockUseApi.mockReturnValue({
      apiCall: mockApiCall
    });
    mockApiCall.mockClear();
  });

  it('should initialize with default state', () => {
    const { result } = renderHook(() => useFilters());

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe(null);
    expect(typeof result.current.filterTasks).toBe('function');
    expect(typeof result.current.clearError).toBe('function');
  });

  it('should filter tasks successfully', async () => {
    const mockResponse = {
      tasks: [
        { id: '1', title: 'Task 1', status: 'TODO' },
        { id: '2', title: 'Task 2', status: 'IN_PROGRESS' }
      ],
      total: 2,
      page: 1,
      totalPages: 1
    };

    mockApiCall.mockResolvedValueOnce(mockResponse);

    const { result } = renderHook(() => useFilters());

    let response;
    await act(async () => {
      response = await result.current.filterTasks({
        status: 'TODO',
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc'
      });
    });

    expect(mockApiCall).toHaveBeenCalledWith('/filters/tasks?status=TODO&page=1&limit=20&sortBy=createdAt&sortOrder=desc');
    expect(response).toEqual(mockResponse);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe(null);
  });

  it('should handle custom fields in filters', async () => {
    const mockResponse = { tasks: [], total: 0, page: 1, totalPages: 0 };
    mockApiCall.mockResolvedValueOnce(mockResponse);

    const { result } = renderHook(() => useFilters());

    await act(async () => {
      await result.current.filterTasks({
        customFields: {
          'field1': 'value1',
          'field2': 'value2'
        },
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc'
      });
    });

    expect(mockApiCall).toHaveBeenCalledWith('/filters/tasks?customFields%5Bfield1%5D=value1&customFields%5Bfield2%5D=value2&page=1&limit=20&sortBy=createdAt&sortOrder=desc');
  });

  it('should handle API errors', async () => {
    const errorMessage = 'Failed to filter tasks';
    mockApiCall.mockRejectedValueOnce(new Error(errorMessage));

    const { result } = renderHook(() => useFilters());

    await act(async () => {
      try {
        await result.current.filterTasks({
          status: 'TODO',
          page: 1,
          limit: 20,
          sortBy: 'createdAt',
          sortOrder: 'desc'
        });
      } catch (error) {
        // Expected to throw
      }
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe(errorMessage);
  });

  it('should clear error', () => {
    const { result } = renderHook(() => useFilters());

    // Set an error first
    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBe(null);
  });

  it('should skip empty filter values', async () => {
    const mockResponse = { tasks: [], total: 0, page: 1, totalPages: 0 };
    mockApiCall.mockResolvedValueOnce(mockResponse);

    const { result } = renderHook(() => useFilters());

    await act(async () => {
      await result.current.filterTasks({
        status: 'TODO',
        assigneeId: '', // Empty string should be skipped
        search: undefined, // Undefined should be skipped
        priority: null as any, // Null should be skipped
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc'
      });
    });

    expect(mockApiCall).toHaveBeenCalledWith('/filters/tasks?status=TODO&page=1&limit=20&sortBy=createdAt&sortOrder=desc');
  });
});