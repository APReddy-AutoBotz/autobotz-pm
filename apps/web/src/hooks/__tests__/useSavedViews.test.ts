import { renderHook, act } from '@testing-library/react';
import { useSavedViews } from '../useSavedViews';
import { useApi } from '../useApi';

import { vi } from 'vitest';

// Mock the useApi hook
vi.mock('../useApi');
const mockUseApi = useApi as any;

describe('useSavedViews', () => {
  const mockApiCall = vi.fn();

  const mockView = {
    id: '1',
    name: 'Test View',
    description: 'Test description',
    filters: { status: 'TODO' },
    isShared: false,
    createdBy: 'user1',
    createdAt: '2023-01-01T00:00:00Z',
    updatedAt: '2023-01-01T00:00:00Z'
  };

  beforeEach(() => {
    mockUseApi.mockReturnValue({
      apiCall: mockApiCall
    });
    mockApiCall.mockClear();
  });

  it('should initialize and load views', async () => {
    const mockResponse = { views: [mockView] };
    mockApiCall.mockResolvedValueOnce(mockResponse);

    const { result } = renderHook(() => useSavedViews());

    // Wait for initial load
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(mockApiCall).toHaveBeenCalledWith('/filters/views?includeShared=true');
    expect(result.current.views).toEqual([mockView]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe(null);
  });

  it('should create a new view', async () => {
    mockApiCall.mockResolvedValueOnce({ views: [] }); // Initial load
    mockApiCall.mockResolvedValueOnce(mockView); // Create response

    const { result } = renderHook(() => useSavedViews());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0)); // Wait for initial load
    });

    let createdView;
    await act(async () => {
      createdView = await result.current.createView({
        name: 'Test View',
        description: 'Test description',
        filters: { status: 'TODO' },
        isShared: false
      });
    });

    expect(mockApiCall).toHaveBeenCalledWith('/filters/views', {
      method: 'POST',
      body: {
        name: 'Test View',
        description: 'Test description',
        filters: { status: 'TODO' },
        isShared: false
      }
    });
    expect(createdView).toEqual(mockView);
    expect(result.current.views).toContain(mockView);
  });

  it('should update a view', async () => {
    const updatedView = { ...mockView, name: 'Updated View' };
    mockApiCall.mockResolvedValueOnce({ views: [mockView] }); // Initial load
    mockApiCall.mockResolvedValueOnce(updatedView); // Update response

    const { result } = renderHook(() => useSavedViews());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0)); // Wait for initial load
    });

    let updated;
    await act(async () => {
      updated = await result.current.updateView('1', {
        name: 'Updated View'
      });
    });

    expect(mockApiCall).toHaveBeenCalledWith('/filters/views/1', {
      method: 'PUT',
      body: {
        name: 'Updated View'
      }
    });
    expect(updated).toEqual(updatedView);
    expect(result.current.views[0].name).toBe('Updated View');
  });

  it('should delete a view', async () => {
    mockApiCall.mockResolvedValueOnce({ views: [mockView] }); // Initial load
    mockApiCall.mockResolvedValueOnce(undefined); // Delete response

    const { result } = renderHook(() => useSavedViews());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0)); // Wait for initial load
    });

    await act(async () => {
      await result.current.deleteView('1');
    });

    expect(mockApiCall).toHaveBeenCalledWith('/filters/views/1', {
      method: 'DELETE'
    });
    expect(result.current.views).toHaveLength(0);
  });

  it('should get a specific view', async () => {
    mockApiCall.mockResolvedValueOnce({ views: [] }); // Initial load
    mockApiCall.mockResolvedValueOnce(mockView); // Get response

    const { result } = renderHook(() => useSavedViews());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0)); // Wait for initial load
    });

    let view;
    await act(async () => {
      view = await result.current.getView('1');
    });

    expect(mockApiCall).toHaveBeenCalledWith('/filters/views/1');
    expect(view).toEqual(mockView);
  });

  it('should apply a view', async () => {
    const mockTasksResponse = {
      tasks: [{ id: '1', title: 'Task 1' }],
      total: 1,
      page: 1,
      totalPages: 1
    };

    mockApiCall.mockResolvedValueOnce({ views: [] }); // Initial load
    mockApiCall.mockResolvedValueOnce(mockTasksResponse); // Apply response

    const { result } = renderHook(() => useSavedViews());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0)); // Wait for initial load
    });

    let tasks;
    await act(async () => {
      tasks = await result.current.applyView('1', { priority: 'HIGH' });
    });

    expect(mockApiCall).toHaveBeenCalledWith('/filters/views/1/tasks?priority=HIGH');
    expect(tasks).toEqual(mockTasksResponse);
  });

  it('should handle errors', async () => {
    const errorMessage = 'Failed to load views';
    mockApiCall.mockRejectedValueOnce(new Error(errorMessage));

    const { result } = renderHook(() => useSavedViews());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(result.current.error).toBe(errorMessage);
    expect(result.current.views).toEqual([]);
  });

  it('should clear error', async () => {
    mockApiCall.mockResolvedValueOnce({ views: [] });

    const { result } = renderHook(() => useSavedViews());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBe(null);
  });
});