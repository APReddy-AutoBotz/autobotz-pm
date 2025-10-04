import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { TaskFilter } from '@autobotz-pm/types';

export const useUrlFilters = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState<TaskFilter>({});

  // Parse filters from URL on mount and when URL changes
  useEffect(() => {
    const urlFilters: TaskFilter = {};
    
    // Basic filters
    const search = searchParams.get('search');
    if (search) urlFilters.search = search;
    
    const status = searchParams.get('status');
    if (status && ['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED'].includes(status)) {
      urlFilters.status = status as any;
    }
    
    const priority = searchParams.get('priority');
    if (priority && ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(priority)) {
      urlFilters.priority = priority as any;
    }
    
    const assigneeId = searchParams.get('assigneeId');
    if (assigneeId) urlFilters.assigneeId = assigneeId;
    
    // Date filters
    const dueDateFrom = searchParams.get('dueDateFrom');
    if (dueDateFrom) urlFilters.dueDateFrom = dueDateFrom;
    
    const dueDateTo = searchParams.get('dueDateTo');
    if (dueDateTo) urlFilters.dueDateTo = dueDateTo;
    
    // Location filters
    const projectId = searchParams.get('projectId');
    if (projectId) urlFilters.projectId = projectId;
    
    const boardId = searchParams.get('boardId');
    if (boardId) urlFilters.boardId = boardId;
    
    const listId = searchParams.get('listId');
    if (listId) urlFilters.listId = listId;
    
    // Boolean filters
    const hasSubtasks = searchParams.get('hasSubtasks');
    if (hasSubtasks === 'true') urlFilters.hasSubtasks = true;
    
    const isSubtask = searchParams.get('isSubtask');
    if (isSubtask === 'true') urlFilters.isSubtask = true;
    
    // Custom fields
    const customFields: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      if (key.startsWith('customField_')) {
        const fieldId = key.replace('customField_', '');
        customFields[fieldId] = value;
      }
    });
    if (Object.keys(customFields).length > 0) {
      urlFilters.customFields = customFields;
    }
    
    setFilters(urlFilters);
  }, [searchParams]);

  // Update URL when filters change
  const updateFilters = useCallback((newFilters: TaskFilter) => {
    const newSearchParams = new URLSearchParams();
    
    // Add non-empty filter values to URL
    Object.entries(newFilters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        if (key === 'customFields' && typeof value === 'object') {
          // Handle custom fields
          Object.entries(value).forEach(([fieldId, fieldValue]) => {
            if (fieldValue) {
              newSearchParams.set(`customField_${fieldId}`, fieldValue as string);
            }
          });
        } else {
          newSearchParams.set(key, String(value));
        }
      }
    });
    
    setSearchParams(newSearchParams, { replace: true });
    setFilters(newFilters);
  }, [setSearchParams]);

  // Clear all filters
  const clearFilters = useCallback(() => {
    setSearchParams({}, { replace: true });
    setFilters({});
  }, [setSearchParams]);

  // Apply saved view filters
  const applyViewFilters = useCallback((viewFilters: TaskFilter) => {
    updateFilters(viewFilters);
  }, [updateFilters]);

  return {
    filters,
    updateFilters,
    clearFilters,
    applyViewFilters
  };
};