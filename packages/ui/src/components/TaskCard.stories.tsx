import type { Meta, StoryObj } from '@storybook/react';
import { TaskCard } from './TaskCard';

const meta: Meta<typeof TaskCard> = {
  title: 'Components/TaskCard',
  component: TaskCard,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

const sampleTask = {
  id: '1',
  title: 'Implement user authentication',
  description: 'Add JWT-based authentication with login and registration forms',
  status: 'IN_PROGRESS',
  priority: 'HIGH' as const,
  dueDate: '2024-01-15',
  assignee: {
    id: '1',
    name: 'John Doe',
  },
  attachmentCount: 2,
  commentCount: 5,
  subtaskCount: 3,
  completedSubtasks: 1,
  tags: ['frontend', 'auth', 'security'],
};

export const Default: Story = {
  args: {
    task: sampleTask,
  },
};

export const HighPriority: Story = {
  args: {
    task: {
      ...sampleTask,
      priority: 'URGENT',
      title: 'Critical bug fix needed',
    },
  },
};

export const Overdue: Story = {
  args: {
    task: {
      ...sampleTask,
      dueDate: '2023-12-01',
      title: 'Overdue task',
    },
  },
};

export const Unassigned: Story = {
  args: {
    task: {
      ...sampleTask,
      assignee: null,
      title: 'Unassigned task',
    },
  },
};

export const WithManyTags: Story = {
  args: {
    task: {
      ...sampleTask,
      tags: ['frontend', 'backend', 'database', 'api', 'testing', 'deployment'],
      title: 'Task with many tags',
    },
  },
};

export const Minimal: Story = {
  args: {
    task: {
      id: '2',
      title: 'Simple task',
      status: 'TODO',
      priority: 'LOW',
    },
  },
};