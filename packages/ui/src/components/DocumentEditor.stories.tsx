/**
 * DocumentEditor Storybook Stories
 */

import type { Meta, StoryObj } from '@storybook/react';
import { DocumentEditor } from './DocumentEditor';
import { ThemeProvider } from '../theme';

const meta: Meta<typeof DocumentEditor> = {
  title: 'Components/DocumentEditor',
  component: DocumentEditor,
  decorators: [
    (Story) => (
      <ThemeProvider>
        <div className="h-screen">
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
type Story = StoryObj<typeof DocumentEditor>;

const sampleSections = [
  {
    id: 'section-1',
    type: 'heading' as const,
    title: 'Executive Summary',
    content: 'Project Overview',
    required: true,
    options: { level: 1 },
  },
  {
    id: 'section-2',
    type: 'paragraph' as const,
    title: 'Introduction',
    content: 'This document outlines the requirements for the new automation project...',
    required: true,
    placeholder: 'Enter introduction text...',
  },
  {
    id: 'section-3',
    type: 'list' as const,
    title: 'Key Objectives',
    content: '',
    required: false,
    items: [
      'Improve process efficiency by 30%',
      'Reduce manual errors',
      'Enhance user experience',
    ],
    options: { listType: 'bullet' },
  },
  {
    id: 'section-4',
    type: 'table' as const,
    title: 'Timeline',
    content: '',
    required: true,
    options: { columns: ['Phase', 'Duration', 'Deliverables'] },
    rows: [
      ['Phase 1', '2 weeks', 'Requirements gathering'],
      ['Phase 2', '4 weeks', 'Development'],
      ['Phase 3', '1 week', 'Testing and deployment'],
    ],
  },
];

const sampleTemplate = {
  id: 'template-pdd',
  name: 'Process Definition Document',
  type: 'PDD' as const,
  sections: sampleSections,
  styling: {
    primaryColor: '#FF8C42',
    secondaryColor: '#5D6D7E',
    accentColor: '#27AE60',
    fontFamily: 'Inter, sans-serif',
    headerStyle: 'modern',
  },
};

const collaborativeUsers = [
  {
    id: 'user-1',
    name: 'Alice Johnson',
    color: '#3B82F6',
    avatar: 'https://images.unsplash.com/photo-1494790108755-2616b612b786?w=32&h=32&fit=crop&crop=face',
  },
  {
    id: 'user-2',
    name: 'Bob Smith',
    color: '#10B981',
  },
  {
    id: 'user-3',
    name: 'Carol Davis',
    color: '#F59E0B',
  },
];

export const Default: Story = {
  args: {
    document: {
      id: 'doc-1',
      title: 'Sample Process Definition Document',
      type: 'PDD',
      sections: sampleSections,
    },
    showToolbar: true,
    showOutline: true,
    showComments: false,
    autoSave: true,
  },
};

export const WithTemplate: Story = {
  args: {
    template: sampleTemplate,
    showToolbar: true,
    showOutline: true,
    showComments: false,
  },
};

export const Collaborative: Story = {
  args: {
    document: {
      id: 'doc-1',
      title: 'Collaborative Document',
      type: 'BRD',
      sections: sampleSections,
    },
    collaborativeUsers,
    showToolbar: true,
    showOutline: true,
    showComments: true,
  },
};

export const ReadOnly: Story = {
  args: {
    document: {
      id: 'doc-1',
      title: 'Read-Only Document',
      type: 'PRD',
      sections: sampleSections,
    },
    isReadOnly: true,
    showToolbar: false,
    showOutline: true,
    showComments: false,
  },
};

export const Empty: Story = {
  args: {
    showToolbar: true,
    showOutline: false,
    showComments: false,
  },
};