/**
 * KanbanBoard Storybook Stories
 */

import type { Meta, StoryObj } from '@storybook/react';
import { KanbanBoard } from './KanbanBoard';
import { ThemeProvider } from '../theme';

const meta: Meta<typeof KanbanBoard> = {
  title: 'Components/KanbanBoard',
  component: KanbanBoard,
  decorators: [
    (Story) => (
      <ThemeProvider>
        <div className="h-screen p-4">
          <Story />
        </div>
      </ThemeProvider>
    ),
  ],
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof KanbanBoard>;

const sampleTasks = [
  {
    id: 'task-1',
    title: 'Design user interface mockups',
    description: 'Create wireframes and high-fidelity mockups for the new dashboard',
    assignee: {
      id: 'user-1',
      name: 'Alice Johnson',
      avatar: 'https://images.unsplash.com/photo-1494790108755-2616b612b786?w=32&h=32&fit=crop&crop=face',
    },
    priority: 'HIGH' as const,
    dueDate: new Date('2024-02-15'),
    tags: ['design', 'ui/ux'],
    estimatedHours: 8,
    actualHours: 6,
    subtasks: [
      { id: 'sub-1', title: 'Create wireframes', completed: true },
      { id: 'sub-2', title: 'Design mockups', completed: false },
    ],
    attachments: 3,
    comments: 2,
  },
  {
    id: 'task-2',
    title: 'Implement authentication system',
    description: 'Set up JWT-based authentication with role management',
    assignee: {
      id: 'user-2',
      name: 'Bob Smith',
    },
    priority: 'URGENT' as const,
    dueDate: new Date('2024-02-10'),
    tags: ['backend', 'security'],
    estimatedHours: 12,
    blockedReason: 'Waiting for security review',
    attachments: 1,
    comments: 5,
  },
  {
    id: 'task-3',
    title: 'Write API documentation',
    description: 'Document all REST endpoints with examples',
    assignee: {
      id: 'user-3',
      name: 'Carol Davis',
    },
    priority: 'MEDIUM' as const,
    tags: ['documentation'],
    estimatedHours: 4,
    actualHours: 4,
    comments: 1,
  },
  {
    id: 'task-4',
    title: 'Set up CI/CD pipeline',
    description: 'Configure automated testing and deployment',
    priority: 'LOW' as const,
    tags: ['devops', 'automation'],
    estimatedHours: 6,
  },
];

const sampleColumns = [
  {
    id: 'backlog',
    title: 'Backlog',
    type: 'backlog' as const,
    tasks: [sampleTasks[3]],
  },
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
    id: 'review',
    title: 'Review',
    type: 'review' as const,
    tasks: [],
    wipLimit: 2,
  },
  {
    id: 'done',
    title: 'Done',
    type: 'done' as const,
    tasks: [sampleTasks[2]],
  },
];

const sampleSwimlanes = [
  {
    id: 'frontend',
    title: 'Frontend Team',
    color: '#3B82F6',
    columns: [
      { ...sampleColumns[0], tasks: [sampleTasks[0]] },
      { ...sampleColumns[1], tasks: [] },
      { ...sampleColumns[2], tasks: [] },
      { ...sampleColumns[3], tasks: [] },
      { ...sampleColumns[4], tasks: [] },
    ],
  },
  {
    id: 'backend',
    title: 'Backend Team',
    color: '#10B981',
    columns: [
      { ...sampleColumns[0], tasks: [sampleTasks[3]] },
      { ...sampleColumns[1], tasks: [] },
      { ...sampleColumns[2], tasks: [sampleTasks[1]] },
      { ...sampleColumns[3], tasks: [] },
      { ...sampleColumns[4], tasks: [sampleTasks[2]] },
    ],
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

export const Default: Story = {
  args: {
    columns: sampleColumns,
    viewType: 'kanban',
    showMetrics: true,
    showBottlenecks: true,
    enableDragDrop: true,
    wipLimitsEnabled: true,
    metrics: sampleMetrics,
  },
};

export const Swimlanes: Story = {
  args: {
    swimlanes: sampleSwimlanes,
    viewType: 'swimlanes',
    showMetrics: true,
    showBottlenecks: true,
    enableDragDrop: true,
    wipLimitsEnabled: true,
    metrics: sampleMetrics,
  },
};

export const WithBottlenecks: Story = {
  args: {
    columns: sampleColumns,
    viewType: 'kanban',
    showMetrics: true,
    showBottlenecks: true,
    enableDragDrop: true,
    wipLimitsEnabled: true,
    metrics: {
      ...sampleMetrics,
      bottlenecks: ['in-progress', 'review'],
    },
  },
};

export const ReadOnly: Story = {
  args: {
    columns: sampleColumns,
    viewType: 'kanban',
    showMetrics: false,
    showBottlenecks: false,
    enableDragDrop: false,
    wipLimitsEnabled: false,
  },
};

export const Empty: Story = {
  args: {
    columns: [
      { id: 'todo', title: 'To Do', type: 'todo', tasks: [] },
      { id: 'in-progress', title: 'In Progress', type: 'inProgress', tasks: [] },
      { id: 'done', title: 'Done', type: 'done', tasks: [] },
    ],
    viewType: 'kanban',
    showMetrics: false,
    enableDragDrop: true,
  },
};