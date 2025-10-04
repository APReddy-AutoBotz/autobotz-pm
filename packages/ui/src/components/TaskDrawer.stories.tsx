import type { Meta, StoryObj } from '@storybook/react';
import { TaskDrawer } from './TaskDrawer';
import type { TaskData, User, CustomField } from './TaskDrawer';
import type { Comment } from './TaskComments';
import type { Attachment } from './TaskAttachments';
import type { ActivityItem } from './TaskActivity';

const meta: Meta<typeof TaskDrawer> = {
  title: 'Components/TaskDrawer',
  component: TaskDrawer,
  parameters: {
    layout: 'fullscreen',
  },
  argTypes: {
    isOpen: {
      control: 'boolean',
    },
    loading: {
      control: 'boolean',
    },
  },
};

export default meta;
type Story = StoryObj<typeof TaskDrawer>;

// Mock data
const mockUsers: User[] = [
  {
    id: '1',
    name: 'John Doe',
    email: 'john@example.com',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=32&h=32&fit=crop&crop=face'
  },
  {
    id: '2',
    name: 'Jane Smith',
    email: 'jane@example.com',
    avatar: 'https://images.unsplash.com/photo-1494790108755-2616b612b786?w=32&h=32&fit=crop&crop=face'
  },
  {
    id: '3',
    name: 'Bob Johnson',
    email: 'bob@example.com'
  }
];

const mockCustomFields: CustomField[] = [
  {
    id: '1',
    name: 'Story Points',
    type: 'NUMBER'
  },
  {
    id: '2',
    name: 'Epic',
    type: 'SELECT',
    options: ['User Management', 'Dashboard', 'Reports', 'Settings']
  },
  {
    id: '3',
    name: 'Review Date',
    type: 'DATE'
  },
  {
    id: '4',
    name: 'Tags',
    type: 'MULTI_SELECT',
    options: ['frontend', 'backend', 'database', 'api', 'ui/ux']
  }
];

const mockComments: Comment[] = [
  {
    id: '1',
    content: 'I think we should focus on the JWT implementation first. @jane what do you think?',
    authorId: '1',
    author: mockUsers[0]!,
    createdAt: new Date('2024-01-18T10:30:00'),
    updatedAt: new Date('2024-01-18T10:30:00'),
    mentions: ['jane']
  },
  {
    id: '2',
    content: 'Agreed! I can help with the password hashing part. Let me know when you\'re ready.',
    authorId: '2',
    author: mockUsers[1]!,
    createdAt: new Date('2024-01-18T14:15:00'),
    updatedAt: new Date('2024-01-18T14:15:00')
  },
  {
    id: '3',
    content: 'I\'ve started working on the database schema. Should be ready for review by tomorrow.',
    authorId: '1',
    author: mockUsers[0]!,
    createdAt: new Date('2024-01-19T09:00:00'),
    updatedAt: new Date('2024-01-19T09:05:00')
  }
];

const mockAttachments: Attachment[] = [
  {
    id: '1',
    filename: 'auth-flow-diagram.png',
    mimetype: 'image/png',
    size: 245760,
    uploadedBy: '1',
    uploadedByUser: mockUsers[0]!,
    createdAt: new Date('2024-01-17T16:20:00')
  },
  {
    id: '2',
    filename: 'api-specification.pdf',
    mimetype: 'application/pdf',
    size: 1048576,
    uploadedBy: '2',
    uploadedByUser: mockUsers[1]!,
    createdAt: new Date('2024-01-18T11:45:00')
  },
  {
    id: '3',
    filename: 'database-schema.sql',
    mimetype: 'text/sql',
    size: 8192,
    uploadedBy: '1',
    uploadedByUser: mockUsers[0]!,
    createdAt: new Date('2024-01-19T08:30:00')
  }
];

const mockActivities: ActivityItem[] = [
  {
    id: '1',
    action: 'created',
    entityType: 'task',
    entityId: '1',
    userId: '1',
    user: mockUsers[0]!,
    createdAt: new Date('2024-01-15T09:00:00')
  },
  {
    id: '2',
    action: 'updated',
    entityType: 'task',
    entityId: '1',
    changes: {
      priority: { from: 'MEDIUM', to: 'HIGH' },
      assigneeId: { from: null, to: '1' }
    },
    userId: '2',
    user: mockUsers[1]!,
    createdAt: new Date('2024-01-16T14:30:00')
  },
  {
    id: '3',
    action: 'commented',
    entityType: 'comment',
    entityId: '1',
    changes: {
      content: 'I think we should focus on the JWT implementation first. @jane what do you think?'
    },
    userId: '1',
    user: mockUsers[0]!,
    createdAt: new Date('2024-01-18T10:30:00')
  },
  {
    id: '4',
    action: 'attached',
    entityType: 'attachment',
    entityId: '1',
    userId: '1',
    user: mockUsers[0]!,
    createdAt: new Date('2024-01-17T16:20:00')
  },
  {
    id: '5',
    action: 'status_changed',
    entityType: 'task',
    entityId: '1',
    changes: {
      status: { from: 'TODO', to: 'IN_PROGRESS' }
    },
    userId: '1',
    user: mockUsers[0]!,
    createdAt: new Date('2024-01-19T09:15:00')
  }
];

const mockTask: TaskData = {
  id: '1',
  title: 'Implement user authentication system',
  description: 'Create a comprehensive authentication system with login, registration, password reset, and JWT token management. This should include proper validation, error handling, and security measures.',
  status: 'IN_PROGRESS',
  priority: 'HIGH',
  dueDate: new Date('2024-02-15'),
  assigneeId: '1',
  assignee: mockUsers[0]!,
  subtasks: [
    {
      id: 'sub1',
      title: 'Set up JWT token generation',
      completed: true,
      position: 0
    },
    {
      id: 'sub2',
      title: 'Create login API endpoint',
      completed: true,
      position: 1
    },
    {
      id: 'sub3',
      title: 'Implement password hashing',
      completed: false,
      position: 2
    },
    {
      id: 'sub4',
      title: 'Add password reset functionality',
      completed: false,
      position: 3
    }
  ],
  customValues: [
    {
      id: 'cv1',
      fieldId: '1',
      value: '8',
      field: mockCustomFields[0]!
    },
    {
      id: 'cv2',
      fieldId: '2',
      value: 'User Management',
      field: mockCustomFields[1]!
    }
  ],
  createdAt: new Date('2024-01-15'),
  updatedAt: new Date('2024-01-20')
};

// Default story - closed drawer
export const Default: Story = {
  args: {
    isOpen: false,
    onClose: () => console.log('Close drawer'),
    onSave: async (data) => {
      console.log('Save task:', data);
      await new Promise(resolve => setTimeout(resolve, 1000));
    },
    users: mockUsers,
    customFields: mockCustomFields,
  },
};

// Open drawer with existing task
export const ExistingTask: Story = {
  args: {
    isOpen: true,
    task: mockTask,
    onClose: () => console.log('Close drawer'),
    onSave: async (data) => {
      console.log('Save task:', data);
      await new Promise(resolve => setTimeout(resolve, 1000));
    },
    onDelete: async (taskId) => {
      console.log('Delete task:', taskId);
      await new Promise(resolve => setTimeout(resolve, 500));
    },
    users: mockUsers,
    customFields: mockCustomFields,
    comments: mockComments,
    attachments: mockAttachments,
    activities: mockActivities,
    currentUserId: '1',
    onAddComment: async (content) => {
      console.log('Add comment:', content);
      await new Promise(resolve => setTimeout(resolve, 500));
    },
    onEditComment: async (commentId, content) => {
      console.log('Edit comment:', commentId, content);
      await new Promise(resolve => setTimeout(resolve, 500));
    },
    onDeleteComment: async (commentId) => {
      console.log('Delete comment:', commentId);
      await new Promise(resolve => setTimeout(resolve, 500));
    },
    onUploadAttachment: async (files) => {
      console.log('Upload files:', files);
      await new Promise(resolve => setTimeout(resolve, 2000));
    },
    onDownloadAttachment: async (attachmentId) => {
      console.log('Download attachment:', attachmentId);
      await new Promise(resolve => setTimeout(resolve, 500));
    },
    onDeleteAttachment: async (attachmentId) => {
      console.log('Delete attachment:', attachmentId);
      await new Promise(resolve => setTimeout(resolve, 500));
    },
  },
};

// New task creation
export const NewTask: Story = {
  args: {
    isOpen: true,
    task: null,
    onClose: () => console.log('Close drawer'),
    onSave: async (data) => {
      console.log('Create task:', data);
      await new Promise(resolve => setTimeout(resolve, 1000));
    },
    users: mockUsers,
    customFields: mockCustomFields,
  },
};

// Loading state
export const Loading: Story = {
  args: {
    isOpen: true,
    task: mockTask,
    loading: true,
    onClose: () => console.log('Close drawer'),
    onSave: async (data) => {
      console.log('Save task:', data);
    },
    users: mockUsers,
    customFields: mockCustomFields,
  },
};

// Minimal task (no optional fields)
export const MinimalTask: Story = {
  args: {
    isOpen: true,
    task: {
      id: '2',
      title: 'Simple task',
      status: 'TODO',
      priority: 'MEDIUM',
      createdAt: new Date(),
      updatedAt: new Date()
    },
    onClose: () => console.log('Close drawer'),
    onSave: async (data) => {
      console.log('Save task:', data);
      await new Promise(resolve => setTimeout(resolve, 1000));
    },
    users: mockUsers,
    customFields: [],
  },
};

// Task with many subtasks
export const TaskWithManySubtasks: Story = {
  args: {
    isOpen: true,
    task: {
      ...mockTask,
      subtasks: [
        { id: 'sub1', title: 'Research authentication libraries', completed: true, position: 0 },
        { id: 'sub2', title: 'Set up database schema', completed: true, position: 1 },
        { id: 'sub3', title: 'Create user model', completed: true, position: 2 },
        { id: 'sub4', title: 'Implement registration endpoint', completed: false, position: 3 },
        { id: 'sub5', title: 'Add email verification', completed: false, position: 4 },
        { id: 'sub6', title: 'Create login endpoint', completed: false, position: 5 },
        { id: 'sub7', title: 'Implement JWT middleware', completed: false, position: 6 },
        { id: 'sub8', title: 'Add password reset flow', completed: false, position: 7 },
        { id: 'sub9', title: 'Write unit tests', completed: false, position: 8 },
        { id: 'sub10', title: 'Update documentation', completed: false, position: 9 }
      ]
    },
    onClose: () => console.log('Close drawer'),
    onSave: async (data) => {
      console.log('Save task:', data);
      await new Promise(resolve => setTimeout(resolve, 1000));
    },
    users: mockUsers,
    customFields: mockCustomFields,
  },
};

// Urgent priority task
export const UrgentTask: Story = {
  args: {
    isOpen: true,
    task: {
      ...mockTask,
      title: 'Critical security vulnerability fix',
      priority: 'URGENT',
      status: 'BLOCKED',
      dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000), // Due tomorrow
    },
    onClose: () => console.log('Close drawer'),
    onSave: async (data) => {
      console.log('Save task:', data);
      await new Promise(resolve => setTimeout(resolve, 1000));
    },
    onDelete: async (taskId) => {
      console.log('Delete task:', taskId);
      await new Promise(resolve => setTimeout(resolve, 500));
    },
    users: mockUsers,
    customFields: mockCustomFields,
  },
};

// No users available
export const NoUsers: Story = {
  args: {
    isOpen: true,
    task: mockTask,
    onClose: () => console.log('Close drawer'),
    onSave: async (data) => {
      console.log('Save task:', data);
      await new Promise(resolve => setTimeout(resolve, 1000));
    },
    users: [],
    customFields: mockCustomFields,
  },
};