import { useState, useCallback } from 'react';
import { useApi } from './useApi';
import type { TaskFilter, TaskFilterQuery } from '@autobotz-pm/types';

export interface FilteredTasksResult {
  tasks: any[];
  total: number;
  page: number;
  totalPages: number;
}

export const useFilters = () => {
  const { apiCall } = useApi();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filterTasks = useCallback(async (filters: TaskFilterQuery): Promise<FilteredTasksResult> => {
    try {
      setLoading(true);
      setError(null);
      
      // Convert filters to query parameters
      const queryParams = new URLSearchParams();
      
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          if (key === 'customFields' && typeof value === 'object') {
            // Handle custom fields object
            Object.entries(value).forEach(([fieldId, fieldValue]) => {
              if (fieldValue) {
                queryParams.append(`customFields[${fieldId}]`, fieldValue as string);
              }
            });
          } else {
            queryParams.append(key, String(value));
          }
        }
      });

      const response = await apiCall(`/filters/tasks?${queryParams.toString()}`);
      return response;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to filter tasks';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [apiCall]);

  return {
    filterTasks,
    loading,
    error,
    clearError: () => setError(null)
  };
};