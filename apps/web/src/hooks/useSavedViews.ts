import { useState, useCallback, useEffect } from 'react';
import { useApi } from './useApi';
import type { TaskFilter } from '@autobotz-pm/types';

export interface SavedView {
  id: string;
  name: string;
  description?: string;
  filters: TaskFilter;
  isShared: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSavedViewData {
  name: string;
  description?: string;
  filters: TaskFilter;
  isShared?: boolean;
}

export interface UpdateSavedViewData {
  name?: string;
  description?: string;
  filters?: TaskFilter;
  isShared?: boolean;
}

export const useSavedViews = () => {
  const { apiCall } = useApi();
  const [views, setViews] = useState<SavedView[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadViews = useCallback(async (includeShared = true) => {
    try {
      setLoading(true);
      setError(null);
      
      const queryParams = new URLSearchParams();
      queryParams.append('includeShared', String(includeShared));
      
      const response = await apiCall(`/filters/views?${queryParams.toString()}`);
      setViews(response.views || []);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load saved views';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [apiCall]);

  const createView = useCallback(async (data: CreateSavedViewData): Promise<SavedView> => {
    try {
      setError(null);
      const response = await apiCall('/filters/views', {
        method: 'POST',
        body: data
      });
      
      // Add to local state
      setViews(prev => [...prev, response]);
      return response;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create saved view';
      setError(errorMessage);
      throw err;
    }
  }, [apiCall]);

  const updateView = useCallback(async (id: string, data: UpdateSavedViewData): Promise<SavedView> => {
    try {
      setError(null);
      const response = await apiCall(`/filters/views/${id}`, {
        method: 'PUT',
        body: data
      });
      
      // Update in local state
      setViews(prev => prev.map(view => view.id === id ? response : view));
      return response;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update saved view';
      setError(errorMessage);
      throw err;
    }
  }, [apiCall]);

  const deleteView = useCallback(async (id: string): Promise<void> => {
    try {
      setError(null);
      await apiCall(`/filters/views/${id}`, {
        method: 'DELETE'
      });
      
      // Remove from local state
      setViews(prev => prev.filter(view => view.id !== id));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to delete saved view';
      setError(errorMessage);
      throw err;
    }
  }, [apiCall]);

  const getView = useCallback(async (id: string): Promise<SavedView> => {
    try {
      setError(null);
      const response = await apiCall(`/filters/views/${id}`);
      return response;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to get saved view';
      setError(errorMessage);
      throw err;
    }
  }, [apiCall]);

  const applyView = useCallback(async (id: string, additionalFilters?: Partial<TaskFilter>) => {
    try {
      setError(null);
      
      const queryParams = new URLSearchParams();
      if (additionalFilters) {
        Object.entries(additionalFilters).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== '') {
            queryParams.append(key, String(value));
          }
        });
      }
      
      const url = `/filters/views/${id}/tasks${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
      const response = await apiCall(url);
      return response;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to apply saved view';
      setError(errorMessage);
      throw err;
    }
  }, [apiCall]);

  // Load views on mount
  useEffect(() => {
    loadViews();
  }, [loadViews]);

  return {
    views,
    loading,
    error,
    loadViews,
    createView,
    updateView,
    deleteView,
    getView,
    applyView,
    clearError: () => setError(null)
  };
};