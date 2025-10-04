/**
 * Empty State Wrapper for Demo Mode
 * Provides graceful empty states when no data is available
 */

import React from 'react';
import { useDemoMode } from './DemoModeProvider';

interface EmptyStateWrapperProps {
  children: React.ReactNode;
  data?: any[] | null;
  entityType: 'projects' | 'tasks' | 'documents' | 'boards' | 'templates' | 'flows';
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  showCreateButton?: boolean;
}

const EMPTY_STATE_CONFIG = {
  projects: {
    title: 'No projects yet',
    description: 'Create your first project to get started with organizing your work.',
    actionLabel: 'Create Project',
    icon: (
      <svg className="h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
    )
  },
  tasks: {
    title: 'No tasks yet',
    description: 'Add your first task to start tracking your work and progress.',
    actionLabel: 'Create Task',
    icon: (
      <svg className="h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    )
  },
  documents: {
    title: 'No documents yet',
    description: 'Generate your first document from meeting notes or create one manually.',
    actionLabel: 'Create Document',
    icon: (
      <svg className="h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    )
  },
  boards: {
    title: 'No boards yet',
    description: 'Create a Kanban board to visualize and manage your project workflow.',
    actionLabel: 'Create Board',
    icon: (
      <svg className="h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
      </svg>
    )
  },
  templates: {
    title: 'No templates yet',
    description: 'Create document templates to standardize your business requirements and processes.',
    actionLabel: 'Create Template',
    icon: (
      <svg className="h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
      </svg>
    )
  },
  flows: {
    title: 'No process flows yet',
    description: 'Generate As-Is and To-Be process flows to analyze and improve your workflows.',
    actionLabel: 'Create Flow',
    icon: (
      <svg className="h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    )
  }
};

export function EmptyStateWrapper({
  children,
  data,
  entityType,
  title,
  description,
  actionLabel,
  onAction,
  showCreateButton = true
}: EmptyStateWrapperProps) {
  const { isDemoMode } = useDemoMode();
  
  // Show children if data exists or is loading
  if (data && data.length > 0) {
    return <>{children}</>;
  }
  
  // Show empty state
  const config = EMPTY_STATE_CONFIG[entityType];
  const finalTitle = title || config.title;
  const finalDescription = description || config.description;
  const finalActionLabel = actionLabel || config.actionLabel;
  
  return (
    <div className="text-center py-12">
      <div className="flex justify-center mb-4">
        {config.icon}
      </div>
      
      <h3 className="text-lg font-medium text-gray-900 mb-2">
        {finalTitle}
      </h3>
      
      <p className="text-gray-500 mb-6 max-w-md mx-auto">
        {finalDescription}
        {isDemoMode && (
          <span className="block mt-2 text-sm text-blue-600">
            In demo mode, sample data will appear here once available.
          </span>
        )}
      </p>
      
      {showCreateButton && onAction && (
        <button
          onClick={onAction}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          {finalActionLabel}
        </button>
      )}
      
      {isDemoMode && (
        <div className="mt-6 p-4 bg-blue-50 rounded-lg max-w-md mx-auto">
          <p className="text-sm text-blue-800">
            <strong>Demo Mode:</strong> This is a demonstration environment. 
            Any actions you take will create temporary sample data.
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Hook to handle demo mode data loading
 */
export function useDemoData<T>(
  data: T[] | null | undefined,
  isLoading: boolean,
  error: Error | null
): {
  displayData: T[] | null;
  isDisplayLoading: boolean;
  displayError: Error | null;
} {
  const { isDemoMode } = useDemoMode();
  
  // In demo mode, treat 401 errors as empty data instead of errors
  if (isDemoMode && error && error.message.includes('401')) {
    return {
      displayData: [],
      isDisplayLoading: false,
      displayError: null
    };
  }
  
  return {
    displayData: data || null,
    isDisplayLoading: isLoading,
    displayError: error
  };
}