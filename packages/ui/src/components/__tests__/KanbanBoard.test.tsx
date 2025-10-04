/**
 * Tests for KanbanBoard Component
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { KanbanBoard } from '../KanbanBoard';
import { ThemeProvider } from '../../theme';

const renderWithTheme = (component: React.ReactElement) => {
  return render(
    <ThemeProvider>
      {component}
    </ThemeProvider>
  );
};

const sampleTasks = [
  {
    id: 'task-1',
    title: 'Test Task 1',
    description: 'Test description',
    priority: 'HIGH' as const,
    assignee: {
      id: 'user-1',
      name: 'Alice Johnson',
    },
    dueDate: new Date('2024-02-15'),
    tags: ['frontend', 'urgent'],
    estimatedHours: 8,
    actualHours: 6,
    subtasks: [
      { id: 'sub-1', title: 'Subtask 1', completed: true },
      { id: 'sub-2', title: 'Subtask 2', completed: false },
    ],
    attachments: 2,
    comments: 3,
  },
  {
    id: 'task-2',
    title: 'Blocked Task',
    priority: 'MEDIUM' as const,
    blockedReason: 'Waiting for approval',
  },
];

const sampleColumns = [
  {
    id: 'todo',
    title: 'To Do',
    type: 'todo' as const,
    tasks: [sampleTasks[0]],
    wipLimit: 3,
  },
  {
    id: 'in-progress',
    title: 'In Progress',
    type: 'inProgress' as const,
    tasks: [sampleTasks[1]],
    wipLimit: 2,
  },
  {
    id: 'done',
    title: 'Done',
    type: 'done' as const,
    tasks: [],
  },
];

const sampleMetrics = {
  cycleTime: 3.5,
  leadTime: 7.2,
  throughput: 12,
  wipCount: 4,
  bottlenecks: ['in-progress'],
  efficiency: 78.5,
};

describe('KanbanBoard', () => {
  it('renders without crashing', () => {
    renderWithTheme(<KanbanBoard columns={[]} />);
    expect(screen.getByText('Search tasks...')).toBeInTheDocument();
  });

  it('displays columns and tasks', () => {
    renderWithTheme(<KanbanBoard columns={sampleColumns} />);
    
    expect(screen.getByText('To Do')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('Done')).toBeInTheDocument();
    expect(screen.getByText('Test Task 1')).toBeInTheDocument();
    expect(screen.getByText('Blocked Task')).toBeInTheDocument();
  });

  it('shows metrics when enabled', () => {
    renderWithTheme(
      <KanbanBoard 
        columns={sampleColumns} 
        showMetrics={true}
        metrics={sampleMetrics}
      />
    );
    
    expect(screen.getByText('Process Metrics')).toBeInTheDocument();
    expect(screen.getByText('3.5')).toBeInTheDocument(); // Cycle time
    expect(screen.getByText('7.2')).toBeInTheDocument(); // Lead time
    expect(screen.getByText('78.5%')).toBeInTheDocument(); // Efficiency
  });

  it('hides metrics when disabled', () => {
    renderWithTheme(
      <KanbanBoard 
        columns={sampleColumns} 
        showMetrics={false}
      />
    );
    
    expect(screen.queryByText('Process Metrics')).not.toBeInTheDocument();
  });

  it('displays bottleneck warnings', () => {
    renderWithTheme(
      <KanbanBoard 
        columns={sampleColumns}
        showBottlenecks={true}
        metrics={sampleMetrics}
      />
    );
    
    expect(screen.getByText('Bottlenecks detected in 1 column')).toBeInTheDocument();
  });

  it('shows WIP limits when enabled', () => {
    renderWithTheme(
      <KanbanBoard 
        columns={sampleColumns}
        wipLimitsEnabled={true}
      />
    );
    
    expect(screen.getByText('1/3')).toBeInTheDocument(); // To Do column WIP
    expect(screen.getByText('1/2')).toBeInTheDocument(); // In Progress column WIP
  });

  it('displays task details correctly', () => {
    renderWithTheme(<KanbanBoard columns={sampleColumns} />);
    
    // Task 1 details
    expect(screen.getByText('Test Task 1')).toBeInTheDocument();
    expect(screen.getByText('HIGH')).toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument(); // Assignee initial
    expect(screen.getByText('frontend')).toBeInTheDocument();
    expect(screen.getByText('urgent')).toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument(); // Subtasks progress
    
    // Blocked task
    expect(screen.getByText('Blocked: Waiting for approval')).toBeInTheDocument();
  });

  it('calls onTaskClick when task is clicked', () => {
    const onTaskClick = vi.fn();
    renderWithTheme(
      <KanbanBoard 
        columns={sampleColumns}
        onTaskClick={onTaskClick}
      />
    );
    
    const taskCard = screen.getByText('Test Task 1').closest('div');
    fireEvent.click(taskCard!);
    
    expect(onTaskClick).toHaveBeenCalledWith(sampleTasks[0]);
  });

  it('calls onTaskCreate when add task button is clicked', () => {
    const onTaskCreate = vi.fn();
    renderWithTheme(
      <KanbanBoard 
        columns={sampleColumns}
        onTaskCreate={onTaskCreate}
      />
    );
    
    const addButtons = screen.getAllByText('+ Add Task');
    fireEvent.click(addButtons[0]);
    
    expect(onTaskCreate).toHaveBeenCalledWith('todo');
  });

  it('filters tasks by search query', () => {
    renderWithTheme(<KanbanBoard columns={sampleColumns} />);
    
    const searchInput = screen.getByPlaceholderText('Search tasks...');
    fireEvent.change(searchInput, { target: { value: 'Blocked' } });
    
    expect(screen.getByText('Blocked Task')).toBeInTheDocument();
    expect(screen.queryByText('Test Task 1')).not.toBeInTheDocument();
  });

  it('filters tasks by tags', () => {
    renderWithTheme(<KanbanBoard columns={sampleColumns} />);
    
    const frontendTag = screen.getByText('frontend');
    fireEvent.click(frontendTag);
    
    expect(screen.getByText('Test Task 1')).toBeInTheDocument();
    expect(screen.queryByText('Blocked Task')).not.toBeInTheDocument();
  });

  it('displays swimlanes view', () => {
    const swimlanes = [
      {
        id: 'frontend',
        title: 'Frontend Team',
        color: '#3B82F6',
        columns: sampleColumns,
      },
    ];

    renderWithTheme(
      <KanbanBoard 
        swimlanes={swimlanes}
        viewType="swimlanes"
      />
    );
    
    expect(screen.getByText('Frontend Team')).toBeInTheDocument();
  });

  it('shows priority indicators with correct styling', () => {
    renderWithTheme(<KanbanBoard columns={sampleColumns} />);
    
    const highPriorityBadge = screen.getByText('HIGH');
    expect(highPriorityBadge).toHaveClass('bg-orange-100', 'text-orange-700');
    
    const mediumPriorityBadge = screen.getByText('MEDIUM');
    expect(mediumPriorityBadge).toHaveClass('bg-blue-100', 'text-blue-700');
  });

  it('displays effort tracking information', () => {
    renderWithTheme(<KanbanBoard columns={sampleColumns} />);
    
    expect(screen.getByText('Est: 8h')).toBeInTheDocument();
    expect(screen.getByText('Actual: 6h')).toBeInTheDocument();
  });

  it('shows attachment and comment counts', () => {
    renderWithTheme(<KanbanBoard columns={sampleColumns} />);
    
    expect(screen.getByText('2')).toBeInTheDocument(); // Attachments
    expect(screen.getByText('3')).toBeInTheDocument(); // Comments
  });
});