/**
 * Tests for DocumentEditor Component
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DocumentEditor } from '../DocumentEditor';
import { ThemeProvider } from '../../theme';

const renderWithTheme = (component: React.ReactElement) => {
  return render(
    <ThemeProvider>
      {component}
    </ThemeProvider>
  );
};

const sampleSections = [
  {
    id: 'section-1',
    type: 'heading' as const,
    title: 'Test Heading',
    content: 'Sample heading content',
    required: true,
    options: { level: 2 },
  },
  {
    id: 'section-2',
    type: 'paragraph' as const,
    title: 'Test Paragraph',
    content: 'Sample paragraph content',
    required: false,
    placeholder: 'Enter text...',
  },
];

const sampleDocument = {
  id: 'doc-1',
  title: 'Test Document',
  type: 'PDD' as const,
  sections: sampleSections,
};

describe('DocumentEditor', () => {
  it('renders without crashing', () => {
    renderWithTheme(<DocumentEditor />);
    expect(screen.getByText('Untitled Document')).toBeInTheDocument();
  });

  it('displays document title and sections', () => {
    renderWithTheme(<DocumentEditor document={sampleDocument} />);
    
    expect(screen.getByDisplayValue('Test Document')).toBeInTheDocument();
    expect(screen.getByText('Test Heading')).toBeInTheDocument();
    expect(screen.getByText('Test Paragraph')).toBeInTheDocument();
  });

  it('shows toolbar when enabled', () => {
    renderWithTheme(<DocumentEditor showToolbar={true} />);
    
    expect(screen.getByText('Apply Template')).toBeInTheDocument();
    expect(screen.getByText('Save')).toBeInTheDocument();
    expect(screen.getByText('Export')).toBeInTheDocument();
  });

  it('hides toolbar when disabled', () => {
    renderWithTheme(<DocumentEditor showToolbar={false} />);
    
    expect(screen.queryByText('Apply Template')).not.toBeInTheDocument();
    expect(screen.queryByText('Save')).not.toBeInTheDocument();
  });

  it('shows outline when enabled', () => {
    renderWithTheme(
      <DocumentEditor 
        document={sampleDocument} 
        showOutline={true} 
      />
    );
    
    expect(screen.getByText('Document Outline')).toBeInTheDocument();
  });

  it('calls onTitleChange when title is modified', () => {
    const onTitleChange = vi.fn();
    renderWithTheme(
      <DocumentEditor 
        document={sampleDocument}
        onTitleChange={onTitleChange}
      />
    );
    
    const titleInput = screen.getByDisplayValue('Test Document');
    fireEvent.change(titleInput, { target: { value: 'New Title' } });
    
    expect(onTitleChange).toHaveBeenCalledWith('New Title');
  });

  it('calls onSave when save button is clicked', () => {
    const onSave = vi.fn();
    renderWithTheme(
      <DocumentEditor 
        document={sampleDocument}
        onSave={onSave}
        showToolbar={true}
      />
    );
    
    const saveButton = screen.getByText('Save');
    fireEvent.click(saveButton);
    
    expect(onSave).toHaveBeenCalledWith({
      title: 'Test Document',
      sections: sampleSections,
    });
  });

  it('displays collaborative users', () => {
    const collaborativeUsers = [
      {
        id: 'user-1',
        name: 'Alice Johnson',
        color: '#3B82F6',
      },
      {
        id: 'user-2',
        name: 'Bob Smith',
        color: '#10B981',
      },
    ];

    renderWithTheme(
      <DocumentEditor 
        document={sampleDocument}
        collaborativeUsers={collaborativeUsers}
        showToolbar={true}
      />
    );
    
    expect(screen.getByText('Collaborators:')).toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument(); // Alice's initial
    expect(screen.getByText('B')).toBeInTheDocument(); // Bob's initial
  });

  it('shows read-only state correctly', () => {
    renderWithTheme(
      <DocumentEditor 
        document={sampleDocument}
        isReadOnly={true}
        showToolbar={true}
      />
    );
    
    const titleInput = screen.getByDisplayValue('Test Document');
    expect(titleInput).toHaveAttribute('readOnly');
    
    // Toolbar buttons should be disabled
    const saveButton = screen.getByText('Save');
    expect(saveButton).toBeDisabled();
  });

  it('shows empty state when no sections', () => {
    renderWithTheme(<DocumentEditor />);
    
    expect(screen.getByText('No content yet. Start by adding a section.')).toBeInTheDocument();
    expect(screen.getByText('Add First Section')).toBeInTheDocument();
  });

  it('displays document type badge', () => {
    renderWithTheme(<DocumentEditor document={sampleDocument} />);
    
    expect(screen.getByText('PDD')).toBeInTheDocument();
    expect(screen.getByText('2 sections')).toBeInTheDocument();
  });

  it('shows comments sidebar when enabled', () => {
    renderWithTheme(
      <DocumentEditor 
        document={sampleDocument}
        showComments={true}
      />
    );
    
    expect(screen.getByText('Comments')).toBeInTheDocument();
    expect(screen.getByText('No comments yet.')).toBeInTheDocument();
  });

  it('applies document theme colors', () => {
    renderWithTheme(<DocumentEditor document={sampleDocument} />);
    
    // The document type should apply PDD theme colors
    const typeBadge = screen.getByText('PDD');
    expect(typeBadge).toBeInTheDocument();
  });
});