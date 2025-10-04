/**
 * KanbanBoard Mobile Tests
 * Tests for mobile-responsive functionality and touch interactions
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { KanbanBoard, type KanbanColumn, type KanbanTask } from '../KanbanBoard';

// Mock theme provider
vi.mock('../theme', () => ({
  useTheme: () => ({
    config: {
      colors: {
        primary: '#1B365D',
        secondary: '#FF8C42',
      },
    },
  }),
  useThemeStyles: () => ({
    getDocumentStyles: () => ({
      primary: '#1B365D',
      secondary: '#FF8C42',
    }),
  }),
  kanbanColors: {
    backlog: { background: '#f3f4f6' },
    todo: { background: '#fbbf24' },
    inProgress: { background: '#3b82f6' },
    review: { background: '#8b5cf6' },
    testing: { background: '#f59e0b' },
    done: { background: '#10b981' },
    blocked: { background: '#ef4444' },
  },
}));

// Mock window.innerWidth for mobile detection
const mockInnerWidth = (width: number) => {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
  window.dispatchEvent(new Event('resize'));
};

const mockTasks: KanbanTask[] = [
  {
    id: 'task-1',
    title: 'Mobile Task 1',
    description: 'This is a test task for mobile',
    priority: 'HIGH',
    assignee: {
      id: 'user-1',
      name: 'John Doe',
    },
    tags: ['mobile', 'testing', 'ui'],
    dueDate: new Date('2024-12-31'),
    subtasks: [
      { id: 'sub-1', title: 'Subtask 1', completed: true },
      { id: 'sub-2', title: 'Subtask 2', completed: false },
    ],
    attachments: 2,
    comments: 3,
  },
  {
    id: 'task-2',
    title: 'Mobile Task 2',
    priority: 'MEDIUM',
    blockedReason: 'Waiting for API',
  },
];

const mockColumns: KanbanColumn[] = [
  {
    id: 'col-1',
    title: 'To Do',
    type: 'todo',
    tasks: [mockTasks[0]],
  },
  {
    id: 'col-2',
    title: 'In Progress',
    type: 'inProgress',
    tasks: [mockTasks[1]],
  },
  {
    id: 'col-3',
    title: 'Done',
    type: 'done',
    tasks: [],
  },
];

describe('KanbanBoard Mobile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Mobile Detection', () => {
    it('should detect mobile view when screen width is less than 768px', async () => {
      mockInnerWidth(600);
      
      render(<KanbanBoard columns={mockColumns} />);
      
      await waitFor(() => {
        // Mobile navigation should be visible
        expect(screen.getByRole('button', { name: /previous column/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /next column/i })).toBeInTheDocument();
      });
    });

    it('should show desktop view when screen width is 768px or more', async () => {
      mockInnerWidth(1024);
      
      render(<KanbanBoard columns={mockColumns} />);
      
      await waitFor(() => {
        // All columns should be visible in desktop view
        expect(screen.getByText('To Do')).toBeInTheDocument();
        expect(screen.getByText('In Progress')).toBeInTheDocument();
        expect(screen.getByText('Done')).toBeInTheDocument();
      });
    });
  });

  describe('Mobile Navigation', () => {
    beforeEach(() => {
      mockInnerWidth(600);
    });

    it('should show single column in mobile view', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      await waitFor(() => {
        // Should show first column by default
        expect(screen.getByText('To Do')).toBeInTheDocument();
        expect(screen.getByText('Mobile Task 1')).toBeInTheDocument();
        
        // Other columns should not be visible
        expect(screen.queryByText('In Progress')).not.toBeInTheDocument();
        expect(screen.queryByText('Done')).not.toBeInTheDocument();
      });
    });

    it('should navigate to next column when next button is clicked', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      await waitFor(() => {
        expect(screen.getByText('To Do')).toBeInTheDocument();
      });

      const nextButton = screen.getByRole('button', { name: /next column/i });
      fireEvent.click(nextButton);

      await waitFor(() => {
        expect(screen.getByText('In Progress')).toBeInTheDocument();
        expect(screen.getByText('Mobile Task 2')).toBeInTheDocument();
        expect(screen.queryByText('To Do')).not.toBeInTheDocument();
      });
    });

    it('should navigate to previous column when previous button is clicked', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      // Navigate to second column first
      const nextButton = screen.getByRole('button', { name: /next column/i });
      fireEvent.click(nextButton);

      await waitFor(() => {
        expect(screen.getByText('In Progress')).toBeInTheDocument();
      });

      // Navigate back to first column
      const prevButton = screen.getByRole('button', { name: /previous column/i });
      fireEvent.click(prevButton);

      await waitFor(() => {
        expect(screen.getByText('To Do')).toBeInTheDocument();
        expect(screen.queryByText('In Progress')).not.toBeInTheDocument();
      });
    });

    it('should disable previous button on first column', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      await waitFor(() => {
        const prevButton = screen.getByRole('button', { name: /previous column/i });
        expect(prevButton).toBeDisabled();
      });
    });

    it('should disable next button on last column', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      // Navigate to last column
      const nextButton = screen.getByRole('button', { name: /next column/i });
      fireEvent.click(nextButton); // Go to column 2
      fireEvent.click(nextButton); // Go to column 3 (last)

      await waitFor(() => {
        expect(nextButton).toBeDisabled();
      });
    });
  });

  describe('Touch Interactions', () => {
    beforeEach(() => {
      mockInnerWidth(600);
    });

    it('should handle swipe left to go to next column', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      await waitFor(() => {
        expect(screen.getByText('To Do')).toBeInTheDocument();
      });

      const boardContainer = screen.getByText('To Do').closest('[data-testid="kanban-board"]') || document.body;

      // Simulate swipe left (touchstart -> touchmove -> touchend)
      fireEvent.touchStart(boardContainer, {
        touches: [{ clientX: 200 }],
      });

      fireEvent.touchMove(boardContainer, {
        touches: [{ clientX: 100 }],
      });

      fireEvent.touchEnd(boardContainer);

      await waitFor(() => {
        expect(screen.getByText('In Progress')).toBeInTheDocument();
        expect(screen.queryByText('To Do')).not.toBeInTheDocument();
      });
    });

    it('should handle swipe right to go to previous column', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      // Navigate to second column first
      const nextButton = screen.getByRole('button', { name: /next column/i });
      fireEvent.click(nextButton);

      await waitFor(() => {
        expect(screen.getByText('In Progress')).toBeInTheDocument();
      });

      const boardContainer = screen.getByText('In Progress').closest('[data-testid="kanban-board"]') || document.body;

      // Simulate swipe right (touchstart -> touchmove -> touchend)
      fireEvent.touchStart(boardContainer, {
        touches: [{ clientX: 100 }],
      });

      fireEvent.touchMove(boardContainer, {
        touches: [{ clientX: 200 }],
      });

      fireEvent.touchEnd(boardContainer);

      await waitFor(() => {
        expect(screen.getByText('To Do')).toBeInTheDocument();
        expect(screen.queryByText('In Progress')).not.toBeInTheDocument();
      });
    });

    it('should not navigate on small swipe gestures', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      await waitFor(() => {
        expect(screen.getByText('To Do')).toBeInTheDocument();
      });

      const boardContainer = screen.getByText('To Do').closest('[data-testid="kanban-board"]') || document.body;

      // Simulate small swipe (less than threshold)
      fireEvent.touchStart(boardContainer, {
        touches: [{ clientX: 200 }],
      });

      fireEvent.touchMove(boardContainer, {
        touches: [{ clientX: 180 }], // Only 20px difference
      });

      fireEvent.touchEnd(boardContainer);

      await waitFor(() => {
        // Should still be on first column
        expect(screen.getByText('To Do')).toBeInTheDocument();
        expect(screen.queryByText('In Progress')).not.toBeInTheDocument();
      });
    });
  });

  describe('Mobile Task Cards', () => {
    beforeEach(() => {
      mockInnerWidth(600);
    });

    it('should show mobile-optimized task cards', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      await waitFor(() => {
        const taskCard = screen.getByText('Mobile Task 1').closest('[data-testid="task-card"]');
        expect(taskCard).toBeInTheDocument();
        
        // Priority should show as emoji on mobile
        expect(screen.getByText('🔴')).toBeInTheDocument(); // HIGH priority emoji
      });
    });

    it('should hide task description on mobile to save space', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      await waitFor(() => {
        // Description should be hidden on mobile
        expect(screen.queryByText('This is a test task for mobile')).not.toBeInTheDocument();
      });
    });

    it('should show fewer tags on mobile', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      await waitFor(() => {
        // Should show only first 2 tags on mobile
        expect(screen.getByText('mobile')).toBeInTheDocument();
        expect(screen.getByText('testing')).toBeInTheDocument();
        expect(screen.getByText('+1')).toBeInTheDocument(); // +1 for remaining tag
      });
    });

    it('should show compact blocked indicator on mobile', async () => {
      const nextButton = screen.getByRole('button', { name: /next column/i });
      fireEvent.click(nextButton);

      await waitFor(() => {
        // Should show compact "Blocked" text instead of full reason
        expect(screen.getByText('Blocked')).toBeInTheDocument();
        expect(screen.queryByText('Waiting for API')).not.toBeInTheDocument();
      });
    });

    it('should disable drag and drop on mobile', async () => {
      render(<KanbanBoard columns={mockColumns} enableDragDrop={true} />);
      
      await waitFor(() => {
        const taskCard = screen.getByText('Mobile Task 1').closest('[data-testid="task-card"]');
        expect(taskCard).toHaveAttribute('draggable', 'false');
      });
    });

    it('should show active scale animation on touch', async () => {
      render(<KanbanBoard columns={mockColumns} onTaskClick={vi.fn()} />);
      
      await waitFor(() => {
        const taskCard = screen.getByText('Mobile Task 1').closest('[data-testid="task-card"]');
        expect(taskCard).toHaveClass('active:scale-95');
      });
    });
  });

  describe('Mobile Metrics', () => {
    beforeEach(() => {
      mockInnerWidth(600);
    });

    const mockMetrics = {
      cycleTime: 3.5,
      leadTime: 7.2,
      throughput: 15,
      wipCount: 8,
      bottlenecks: ['col-2'],
      efficiency: 85.5,
    };

    it('should show compact metrics on mobile', async () => {
      render(<KanbanBoard columns={mockColumns} metrics={mockMetrics} showMetrics={true} />);
      
      await waitFor(() => {
        // Should show only first 3 metrics on mobile
        expect(screen.getByText('3.5')).toBeInTheDocument(); // Cycle Time
        expect(screen.getByText('7.2')).toBeInTheDocument(); // Lead Time
        expect(screen.getByText('15')).toBeInTheDocument(); // Throughput
        
        // WIP Count and Efficiency should be hidden on mobile
        expect(screen.queryByText('8')).not.toBeInTheDocument();
        expect(screen.queryByText('85.5%')).not.toBeInTheDocument();
      });
    });

    it('should show compact bottleneck indicator on mobile', async () => {
      render(<KanbanBoard columns={mockColumns} metrics={mockMetrics} showMetrics={true} />);
      
      await waitFor(() => {
        expect(screen.getByText('Bottlenecks detected')).toBeInTheDocument();
      });
    });
  });

  describe('Mobile Search', () => {
    beforeEach(() => {
      mockInnerWidth(600);
    });

    it('should show mobile-optimized search input', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      await waitFor(() => {
        const searchInput = screen.getByPlaceholderText('Search tasks...');
        expect(searchInput).toBeInTheDocument();
        expect(searchInput).toHaveClass('w-full'); // Full width on mobile
      });
    });

    it('should filter tasks on mobile', async () => {
      render(<KanbanBoard columns={mockColumns} />);
      
      const searchInput = screen.getByPlaceholderText('Search tasks...');
      fireEvent.change(searchInput, { target: { value: 'Mobile Task 1' } });

      await waitFor(() => {
        expect(screen.getByText('Mobile Task 1')).toBeInTheDocument();
      });

      // Navigate to second column - should not show filtered out task
      const nextButton = screen.getByRole('button', { name: /next column/i });
      fireEvent.click(nextButton);

      await waitFor(() => {
        expect(screen.queryByText('Mobile Task 2')).not.toBeInTheDocument();
      });
    });
  });

  describe('Mobile Add Task', () => {
    beforeEach(() => {
      mockInnerWidth(600);
    });

    it('should show compact add task button on mobile', async () => {
      const onTaskCreate = vi.fn();
      render(<KanbanBoard columns={mockColumns} onTaskCreate={onTaskCreate} />);
      
      await waitFor(() => {
        const addButton = screen.getByText('+ Task');
        expect(addButton).toBeInTheDocument();
        
        fireEvent.click(addButton);
        expect(onTaskCreate).toHaveBeenCalledWith('col-1', undefined);
      });
    });
  });

  describe('Responsive Breakpoints', () => {
    it('should switch to desktop view at 768px', async () => {
      // Start in mobile
      mockInnerWidth(600);
      const { rerender } = render(<KanbanBoard columns={mockColumns} />);
      
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /next column/i })).toBeInTheDocument();
      });

      // Switch to desktop
      mockInnerWidth(768);
      rerender(<KanbanBoard columns={mockColumns} />);

      await waitFor(() => {
        // Mobile navigation should be hidden
        expect(screen.queryByRole('button', { name: /next column/i })).not.toBeInTheDocument();
        
        // All columns should be visible
        expect(screen.getByText('To Do')).toBeInTheDocument();
        expect(screen.getByText('In Progress')).toBeInTheDocument();
        expect(screen.getByText('Done')).toBeInTheDocument();
      });
    });
  });
});