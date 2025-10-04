/**
 * RichTextDocumentEditor Storybook Stories
 * Examples demonstrating rich text editing features
 */

import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { RichTextDocumentEditor, RichTextSection } from './RichTextDocumentEditor';

const meta: Meta<typeof RichTextDocumentEditor> = {
  title: 'Components/RichTextDocumentEditor',
  component: RichTextDocumentEditor,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof RichTextDocumentEditor>;

// Sample sections demonstrating all formatting features
const sampleSections: RichTextSection[] = [
  {
    id: 'section-1',
    type: 'heading',
    level: 1,
    content: 'Meeting Document Generator - Requirements',
  },
  {
    id: 'section-2',
    type: 'heading',
    level: 2,
    content: 'Overview',
  },
  {
    id: 'section-3',
    type: 'paragraph',
    content: 'This document outlines the requirements for the Meeting Document Generator feature, which transforms meeting transcripts into professional business documents.',
  },
  {
    id: 'section-4',
    type: 'paragraph',
    calloutType: 'info',
    content: 'This feature supports multiple document types including BRD, PRD, PDD, SDD, and ADLC.',
    metadata: { isCallout: true },
  },
  {
    id: 'section-5',
    type: 'heading',
    level: 2,
    content: 'Key Features',
  },
  {
    id: 'section-6',
    type: 'list',
    items: [
      'Multi-format input processing (audio, text, documents)',
      'AI-powered requirement extraction',
      'Professional document templates',
      'Real-time collaboration',
      'Process flow visualization',
    ],
  },
  {
    id: 'section-7',
    type: 'heading',
    level: 3,
    content: 'Document Types',
  },
  {
    id: 'section-8',
    type: 'table',
    rows: [
      ['Document Type', 'Purpose', 'Target Audience'],
      ['BRD', 'Business Requirements', 'Stakeholders, Executives'],
      ['PRD', 'Product Requirements', 'Product Managers, Developers'],
      ['PDD', 'Process Design', 'Process Analysts, RPA Developers'],
      ['SDD', 'Solution Design', 'Architects, Engineers'],
    ],
  },
  {
    id: 'section-9',
    type: 'heading',
    level: 2,
    content: 'Technical Architecture',
  },
  {
    id: 'section-10',
    type: 'paragraph',
    metadata: { type: 'mermaid' },
    mermaidCode: `graph TD
    A[Upload Files] --> B[Process Content]
    B --> C[AI Analysis]
    C --> D[Generate Document]
    D --> E[Review & Edit]
    E --> F[Export]`,
  },
  {
    id: 'section-11',
    type: 'heading',
    level: 3,
    content: 'Code Example',
  },
  {
    id: 'section-12',
    type: 'code',
    content: `// Example: Document generation
const document = await generateDocument({
  type: 'BRD',
  sources: transcripts,
  template: customTemplate
});

// Export to multiple formats
await document.export('pdf');
await document.export('docx');`,
  },
  {
    id: 'section-13',
    type: 'paragraph',
    calloutType: 'warning',
    content: 'Ensure all transcripts are properly formatted before processing to achieve optimal results.',
    metadata: { isCallout: true },
  },
  {
    id: 'section-14',
    type: 'heading',
    level: 2,
    content: 'Success Criteria',
  },
  {
    id: 'section-15',
    type: 'list',
    items: [
      'Document generation completes in under 3 minutes',
      'AI extraction accuracy above 90%',
      'Support for 10+ concurrent users',
      'Professional formatting maintained across all exports',
    ],
    metadata: { ordered: true },
  },
  {
    id: 'section-16',
    type: 'paragraph',
    calloutType: 'success',
    content: 'All core features have been successfully implemented and tested.',
    metadata: { isCallout: true },
  },
];

export const Default: Story = {
  args: {
    documentId: 'doc-1',
    title: 'Meeting Document Generator Requirements',
    sections: sampleSections,
    showValidation: true,
    autoValidate: true,
  },
};

export const EmptyDocument: Story = {
  args: {
    documentId: 'doc-2',
    title: 'New Document',
    sections: [],
    showValidation: true,
    autoValidate: true,
  },
};

export const WithoutValidation: Story = {
  args: {
    documentId: 'doc-3',
    title: 'Document Without Validation',
    sections: sampleSections.slice(0, 5),
    showValidation: false,
    autoValidate: false,
  },
};

export const SimpleDocument: Story = {
  args: {
    documentId: 'doc-4',
    title: 'Simple Document',
    sections: [
      {
        id: 's1',
        type: 'heading',
        level: 1,
        content: 'Getting Started',
      },
      {
        id: 's2',
        type: 'paragraph',
        content: 'This is a simple document with basic formatting.',
      },
      {
        id: 's3',
        type: 'list',
        items: ['First item', 'Second item', 'Third item'],
      },
    ],
    showValidation: true,
  },
};

export const WithMermaidDiagrams: Story = {
  args: {
    documentId: 'doc-5',
    title: 'Process Flow Documentation',
    sections: [
      {
        id: 's1',
        type: 'heading',
        level: 1,
        content: 'System Architecture',
      },
      {
        id: 's2',
        type: 'paragraph',
        content: 'The following diagram shows the high-level system architecture:',
      },
      {
        id: 's3',
        type: 'paragraph',
        metadata: { type: 'mermaid' },
        mermaidCode: `sequenceDiagram
    participant User
    participant API
    participant AI
    participant Database
    
    User->>API: Upload transcript
    API->>AI: Process content
    AI->>AI: Extract requirements
    AI->>Database: Store results
    Database-->>API: Confirmation
    API-->>User: Document ready`,
      },
    ],
    showValidation: true,
  },
};

export const WithCallouts: Story = {
  args: {
    documentId: 'doc-6',
    title: 'Important Notices',
    sections: [
      {
        id: 's1',
        type: 'heading',
        level: 1,
        content: 'System Notifications',
      },
      {
        id: 's2',
        type: 'paragraph',
        calloutType: 'info',
        content: 'This is an informational message about the system.',
        metadata: { isCallout: true },
      },
      {
        id: 's3',
        type: 'paragraph',
        calloutType: 'success',
        content: 'Operation completed successfully!',
        metadata: { isCallout: true },
      },
      {
        id: 's4',
        type: 'paragraph',
        calloutType: 'warning',
        content: 'Please review these settings before proceeding.',
        metadata: { isCallout: true },
      },
      {
        id: 's5',
        type: 'paragraph',
        calloutType: 'error',
        content: 'An error occurred during processing. Please try again.',
        metadata: { isCallout: true },
      },
    ],
    showValidation: false,
  },
};

export const WithTables: Story = {
  args: {
    documentId: 'doc-7',
    title: 'Data Tables',
    sections: [
      {
        id: 's1',
        type: 'heading',
        level: 1,
        content: 'Feature Comparison',
      },
      {
        id: 's2',
        type: 'table',
        rows: [
          ['Feature', 'Basic', 'Pro', 'Enterprise'],
          ['Users', '5', '50', 'Unlimited'],
          ['Storage', '10 GB', '100 GB', '1 TB'],
          ['AI Processing', 'Limited', 'Standard', 'Advanced'],
          ['Support', 'Email', 'Priority', '24/7 Dedicated'],
        ],
      },
    ],
    showValidation: true,
  },
};

export const WithCodeBlocks: Story = {
  args: {
    documentId: 'doc-8',
    title: 'API Documentation',
    sections: [
      {
        id: 's1',
        type: 'heading',
        level: 1,
        content: 'API Reference',
      },
      {
        id: 's2',
        type: 'heading',
        level: 2,
        content: 'Authentication',
      },
      {
        id: 's3',
        type: 'paragraph',
        content: 'Use the following code to authenticate with the API:',
      },
      {
        id: 's4',
        type: 'code',
        content: `const response = await fetch('/api/auth/login', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    email: 'user@example.com',
    password: 'secure_password'
  })
});

const { token } = await response.json();`,
      },
    ],
    showValidation: true,
  },
};
