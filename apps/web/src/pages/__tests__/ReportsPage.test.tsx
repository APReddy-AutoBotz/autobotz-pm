import React from 'react';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { ReportsPage } from '../ReportsPage';

// Mock the hooks
vi.mock('../../hooks/useApi', () => ({
  useApi: () => ({
    apiCall: vi.fn().mockResolvedValue({ 
      data: {
        totalTasks: 100,
        overdueTasks: 5,
        completedTasks: 80,
        blockedTasks: 3,
        thisWeekTasks: 15,
        tasksByStatus: { TODO: 10, IN_PROGRESS: 10, DONE: 80 },
        tasksByPriority: { LOW: 20, MEDIUM: 50, HIGH: 25, URGENT: 5 },
        tasksByProject: { 'Project A': 60, 'Project B': 40 },
        completionRate: 80.0,
        averageCompletionTime: 3.5
      }
    }),
  }),
}));

// Mock the UI components
vi.mock('@autobotz-pm/ui', () => ({
  DataTable: ({ emptyMessage }: any) => <div>{emptyMessage}</div>,
  Button: ({ children, onClick }: any) => <button onClick={onClick}>{children}</button>,
  Modal: ({ children, isOpen }: any) => isOpen ? <div>{children}</div> : null,
  Form: ({ children, onSubmit }: any) => <form onSubmit={onSubmit}>{children}</form>,
  FormField: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormSelect: ({ children, value, onChange }: any) => (
    <select value={value} onChange={onChange}>{children}</select>
  ),
}));

describe('ReportsPage', () => {
  it('renders reports page with summary by default', async () => {
    render(<ReportsPage />);
    
    expect(screen.getByText('Reports')).toBeInTheDocument();
    expect(screen.getByText('Track project progress and team performance with detailed reports and analytics.')).toBeInTheDocument();
    
    // Check navigation tabs
    expect(screen.getByText('Summary')).toBeInTheDocument();
    expect(screen.getByText('Overdue Tasks')).toBeInTheDocument();
    expect(screen.getByText('Weekly Report')).toBeInTheDocument();
    expect(screen.getByText('Blocked Tasks')).toBeInTheDocument();
  });

  it('shows summary statistics', async () => {
    render(<ReportsPage />);
    
    // Wait for data to load and check for stat cards
    await screen.findByText('Total Tasks');
    expect(screen.getByText('Overdue Tasks')).toBeInTheDocument();
    expect(screen.getByText('Completed Tasks')).toBeInTheDocument();
    expect(screen.getByText('Blocked Tasks')).toBeInTheDocument();
  });
});