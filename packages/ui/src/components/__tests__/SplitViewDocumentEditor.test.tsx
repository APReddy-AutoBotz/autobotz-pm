/**
 * Tests for SplitViewDocumentEditor Component
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SplitViewDocumentEditor, SplitViewSection } from '../SplitViewDocumentEditor';

describe('SplitViewDocumentEditor', () => {
  const mockAIDraft: SplitViewSection[] = [
    {
      id: 'section-1',
      type: 'heading',
      content: 'Introduction',
      level: 1,
      order: 0,
    },
    {
      id: 'section-2',
      type: 'paragraph',
      content: 'This is the AI generated introduction paragraph.',
      order: 1,
    },
  ];

  const mockEditableDocument: SplitViewSection[] = [
    {
      id: 'section-1',
      type: 'heading',
      content: 'Introduction (Edited)',
      level: 1,
      order: 0,
    },
  ];

  const defaultProps = {
    documentId: 'doc-123',
    title: 'Test Document',
    aiDraft: mockAIDraft,
    editableDocument: mockEditableDocument,
  };

  it('renders split-view layout with AI draft and editable panels', () => {
    render(<SplitViewDocumentEditor {...defaultProps} />);
    
    expect(screen.getByText('AI Generated Draft')).toBeInTheDocument();
    expect(screen.getByText('Editable Document')).toBeInTheDocument();
    expect(screen.getByText('Navigation')).toBeInTheDocument();
  });

  it('displays AI draft sections as read-only', () => {
    render(<SplitViewDocumentEditor {...defaultProps} />);
    
    expect(screen.getByText('Introduction')).toBeInTheDocument();
    expect(screen.getByText('This is the AI generated introduction paragraph.')).toBeInTheDocument();
    expect(screen.getByText('Read-only')).toBeInTheDocument();
  });

  it('displays editable document sections', () => {
    render(<SplitViewDocumentEditor {...defaultProps} />);
    
    expect(screen.getByText('Introduction (Edited)')).toBeInTheDocument();
  });

  it('allows title editing in editable panel', () => {
    const onTitleChange = vi.fn();
    render(<SplitViewDocumentEditor {...defaultProps} onTitleChange={onTitleChange} />);
    
    const titleInput = screen.getByDisplayValue('Test Document');
    fireEvent.change(titleInput, { target: { value: 'Updated Title' } });
    
    expect(onTitleChange).toHaveBeenCalledWith('Updated Title');
  });

  it('syncs section from AI draft to editable document', () => {
    const onDocumentChange = vi.fn();
    const onSectionSync = vi.fn();
    
    render(
      <SplitViewDocumentEditor
        {...defaultProps}
        onDocumentChange={onDocumentChange}
        onSectionSync={onSectionSync}
      />
    );
    
    const syncButtons = screen.getAllByText('Sync to Editor');
    fireEvent.click(syncButtons[0]);
    
    expect(onSectionSync).toHaveBeenCalledWith('section-1');
    expect(onDocumentChange).toHaveBeenCalled();
  });

  it('highlights active section when clicked', () => {
    render(<SplitViewDocumentEditor {...defaultProps} />);
    
    const aiSection = screen.getByText('Introduction').closest('div');
    fireEvent.click(aiSection!);
    
    expect(aiSection).toHaveClass('border-blue-400');
  });

  it('displays section navigation sidebar', () => {
    render(<SplitViewDocumentEditor {...defaultProps} />);
    
    expect(screen.getByText('Navigation')).toBeInTheDocument();
    
    // Check section counts
    expect(screen.getByText('AI Sections:')).toBeInTheDocument();
    expect(screen.getByText('Editable Sections:')).toBeInTheDocument();
  });

  it('toggles synchronized scrolling', () => {
    render(<SplitViewDocumentEditor {...defaultProps} />);
    
    const syncButton = screen.getByText('Sync: ON');
    expect(syncButton).toHaveClass('bg-green-600');
    
    fireEvent.click(syncButton);
    
    expect(screen.getByText('Sync: OFF')).toBeInTheDocument();
  });

  it('supports drag and drop for section reordering', () => {
    const onSectionReorder = vi.fn();
    const multiSectionDoc: SplitViewSection[] = [
      { id: 'section-1', type: 'heading', content: 'First', level: 1, order: 0 },
      { id: 'section-2', type: 'heading', content: 'Second', level: 1, order: 1 },
    ];
    
    render(
      <SplitViewDocumentEditor
        {...defaultProps}
        editableDocument={multiSectionDoc}
        onSectionReorder={onSectionReorder}
      />
    );
    
    const firstSection = screen.getByText('First').closest('div')!;
    const secondSection = screen.getByText('Second').closest('div')!;
    
    fireEvent.dragStart(firstSection);
    fireEvent.dragOver(secondSection);
    fireEvent.dragEnd(firstSection);
    
    expect(onSectionReorder).toHaveBeenCalled();
  });

  it('renders different section types correctly', () => {
    const sectionsWithTypes: SplitViewSection[] = [
      { id: 's1', type: 'heading', content: 'Heading', level: 2, order: 0 },
      { id: 's2', type: 'paragraph', content: 'Paragraph', order: 1 },
      { id: 's3', type: 'list', content: '', items: ['Item 1', 'Item 2'], order: 2 },
      { id: 's4', type: 'code', content: 'console.log("test")', order: 3 },
    ];
    
    render(
      <SplitViewDocumentEditor
        {...defaultProps}
        aiDraft={sectionsWithTypes}
        editableDocument={[]}
      />
    );
    
    expect(screen.getByText('Heading')).toBeInTheDocument();
    expect(screen.getByText('Paragraph')).toBeInTheDocument();
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByText('console.log("test")')).toBeInTheDocument();
  });

  it('shows empty state when no editable content', () => {
    render(
      <SplitViewDocumentEditor
        {...defaultProps}
        editableDocument={[]}
      />
    );
    
    expect(screen.getByText(/No content yet/)).toBeInTheDocument();
    expect(screen.getByText(/Sync sections from the AI draft/)).toBeInTheDocument();
  });

  it('navigates to section when clicked in sidebar', () => {
    render(<SplitViewDocumentEditor {...defaultProps} />);
    
    const navButton = screen.getByRole('button', { name: /Introduction/ });
    fireEvent.click(navButton);
    
    expect(navButton).toHaveClass('bg-blue-100');
  });

  it('handles section content editing', () => {
    const onDocumentChange = vi.fn();
    
    render(
      <SplitViewDocumentEditor
        {...defaultProps}
        onDocumentChange={onDocumentChange}
      />
    );
    
    const editableHeading = screen.getByText('Introduction (Edited)');
    
    // Simulate content edit
    fireEvent.blur(editableHeading, {
      currentTarget: { textContent: 'New Heading' },
    });
    
    expect(onDocumentChange).toHaveBeenCalled();
  });

  it('displays section type indicators in navigation', () => {
    render(<SplitViewDocumentEditor {...defaultProps} />);
    
    expect(screen.getByText('H1')).toBeInTheDocument();
  });

  it('shows section counts in navigation footer', () => {
    render(<SplitViewDocumentEditor {...defaultProps} />);
    
    const aiCount = screen.getByText('2'); // 2 AI sections
    const editableCount = screen.getByText('1'); // 1 editable section
    
    expect(aiCount).toBeInTheDocument();
    expect(editableCount).toBeInTheDocument();
  });
});
