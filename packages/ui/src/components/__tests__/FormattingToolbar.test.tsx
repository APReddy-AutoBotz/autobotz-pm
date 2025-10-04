/**
 * FormattingToolbar Component Tests
 * Tests for rich text formatting toolbar functionality
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { FormattingToolbar, FormattingAction } from '../FormattingToolbar';

describe('FormattingToolbar', () => {
  it('renders all formatting buttons', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} />);

    // Check for main buttons
    expect(screen.getByTitle('Headings')).toBeInTheDocument();
    expect(screen.getByTitle('Bold (Ctrl+B)')).toBeInTheDocument();
    expect(screen.getByTitle('Italic (Ctrl+I)')).toBeInTheDocument();
    expect(screen.getByTitle('Bullet List')).toBeInTheDocument();
    expect(screen.getByTitle('Numbered List')).toBeInTheDocument();
    expect(screen.getByTitle('Insert Table')).toBeInTheDocument();
    expect(screen.getByTitle('Insert Callout')).toBeInTheDocument();
    expect(screen.getByTitle('Code Block')).toBeInTheDocument();
    expect(screen.getByTitle('Insert Mermaid Diagram')).toBeInTheDocument();
  });

  it('calls onFormat when heading is selected', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} />);

    // Click heading button
    fireEvent.click(screen.getByTitle('Headings'));

    // Select H1
    fireEvent.click(screen.getByText('Heading 1'));

    expect(onFormat).toHaveBeenCalledWith('heading1', undefined);
  });

  it('calls onFormat for text formatting', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} />);

    fireEvent.click(screen.getByTitle('Bold (Ctrl+B)'));
    expect(onFormat).toHaveBeenCalledWith('bold', undefined);

    fireEvent.click(screen.getByTitle('Italic (Ctrl+I)'));
    expect(onFormat).toHaveBeenCalledWith('italic', undefined);
  });

  it('calls onFormat for list types', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} />);

    fireEvent.click(screen.getByTitle('Bullet List'));
    expect(onFormat).toHaveBeenCalledWith('bulletList', undefined);

    fireEvent.click(screen.getByTitle('Numbered List'));
    expect(onFormat).toHaveBeenCalledWith('numberedList', undefined);
  });

  it('shows table size options', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} />);

    fireEvent.click(screen.getByTitle('Insert Table'));

    expect(screen.getByText('2×2 Table')).toBeInTheDocument();
    expect(screen.getByText('3×3 Table')).toBeInTheDocument();
    expect(screen.getByText('4×4 Table')).toBeInTheDocument();
  });

  it('calls onFormat with table dimensions', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} />);

    fireEvent.click(screen.getByTitle('Insert Table'));
    fireEvent.click(screen.getByText('3×3 Table'));

    expect(onFormat).toHaveBeenCalledWith('table', { rows: 3, cols: 3 });
  });

  it('shows callout type options', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} />);

    fireEvent.click(screen.getByTitle('Insert Callout'));

    expect(screen.getByText('Info')).toBeInTheDocument();
    expect(screen.getByText('Success')).toBeInTheDocument();
    expect(screen.getByText('Warning')).toBeInTheDocument();
    expect(screen.getByText('Error')).toBeInTheDocument();
  });

  it('calls onFormat with callout type', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} />);

    fireEvent.click(screen.getByTitle('Insert Callout'));
    fireEvent.click(screen.getByText('Warning'));

    expect(onFormat).toHaveBeenCalledWith('callout', { type: 'warning' });
  });

  it('shows Mermaid diagram type options', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} />);

    fireEvent.click(screen.getByTitle('Insert Mermaid Diagram'));

    expect(screen.getByText('Flowchart')).toBeInTheDocument();
    expect(screen.getByText('Sequence Diagram')).toBeInTheDocument();
    expect(screen.getByText('Gantt Chart')).toBeInTheDocument();
    expect(screen.getByText('Class Diagram')).toBeInTheDocument();
  });

  it('calls onFormat with diagram type', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} />);

    fireEvent.click(screen.getByTitle('Insert Mermaid Diagram'));
    fireEvent.click(screen.getByText('Sequence Diagram'));

    expect(onFormat).toHaveBeenCalledWith('mermaidDiagram', { type: 'sequence' });
  });

  it('disables all buttons when disabled prop is true', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} disabled={true} />);

    const buttons = screen.getAllByRole('button');
    buttons.forEach(button => {
      expect(button).toBeDisabled();
    });
  });

  it('highlights active formats', () => {
    const onFormat = vi.fn();
    const activeFormats = new Set<FormattingAction>(['bold', 'italic']);
    
    render(<FormattingToolbar onFormat={onFormat} activeFormats={activeFormats} />);

    const boldButton = screen.getByTitle('Bold (Ctrl+B)');
    const italicButton = screen.getByTitle('Italic (Ctrl+I)');

    expect(boldButton).toHaveClass('bg-blue-100');
    expect(italicButton).toHaveClass('bg-blue-100');
  });

  it('renders in compact mode', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} compact={true} />);

    // Compact mode should not show text formatting buttons
    expect(screen.queryByTitle('Bold (Ctrl+B)')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Italic (Ctrl+I)')).not.toBeInTheDocument();

    // But should still show main formatting options
    expect(screen.getByTitle('Headings')).toBeInTheDocument();
    expect(screen.getByTitle('Bullet List')).toBeInTheDocument();
  });

  it('closes menus after selection', () => {
    const onFormat = vi.fn();
    render(<FormattingToolbar onFormat={onFormat} />);

    // Open heading menu
    fireEvent.click(screen.getByTitle('Headings'));
    expect(screen.getByText('Heading 1')).toBeInTheDocument();

    // Select an option
    fireEvent.click(screen.getByText('Heading 1'));

    // Menu should close
    expect(screen.queryByText('Heading 1')).not.toBeInTheDocument();
  });
});
