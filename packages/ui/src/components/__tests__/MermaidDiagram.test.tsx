/**
 * MermaidDiagram Component Tests
 * Tests for Mermaid diagram rendering and editing
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MermaidDiagram, MermaidTemplates } from '../MermaidDiagram';

describe('MermaidDiagram', () => {
  const mockMermaidCode = `graph TD
    A[Start] --> B[End]`;

  beforeEach(() => {
    // Mock mermaid library
    (window as any).mermaid = {
      initialize: vi.fn(),
      render: vi.fn().mockResolvedValue({ svg: '<svg>Mock Diagram</svg>' }),
    };
  });

  it('renders diagram preview', async () => {
    render(<MermaidDiagram code={mockMermaidCode} />);

    await waitFor(() => {
      expect((window as any).mermaid.render).toHaveBeenCalled();
    });
  });

  it('shows edit button when editable', () => {
    render(<MermaidDiagram code={mockMermaidCode} editable={true} />);

    expect(screen.getByText('Edit')).toBeInTheDocument();
    expect(screen.getByText('Copy')).toBeInTheDocument();
  });

  it('switches to edit mode when edit button clicked', () => {
    render(<MermaidDiagram code={mockMermaidCode} editable={true} />);

    fireEvent.click(screen.getByText('Edit'));

    expect(screen.getByPlaceholderText('Enter Mermaid diagram code...')).toBeInTheDocument();
    expect(screen.getByText('Save')).toBeInTheDocument();
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('updates code in edit mode', () => {
    render(<MermaidDiagram code={mockMermaidCode} editable={true} />);

    fireEvent.click(screen.getByText('Edit'));

    const textarea = screen.getByPlaceholderText('Enter Mermaid diagram code...') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: 'graph TD\n  X --> Y' } });

    expect(textarea.value).toBe('graph TD\n  X --> Y');
  });

  it('calls onCodeChange when saving edits', () => {
    const onCodeChange = vi.fn();
    render(<MermaidDiagram code={mockMermaidCode} onCodeChange={onCodeChange} editable={true} />);

    fireEvent.click(screen.getByText('Edit'));

    const textarea = screen.getByPlaceholderText('Enter Mermaid diagram code...');
    fireEvent.change(textarea, { target: { value: 'new code' } });
    fireEvent.click(screen.getByText('Save'));

    expect(onCodeChange).toHaveBeenCalledWith('new code');
  });

  it('cancels edit without saving', () => {
    const onCodeChange = vi.fn();
    render(<MermaidDiagram code={mockMermaidCode} onCodeChange={onCodeChange} editable={true} />);

    fireEvent.click(screen.getByText('Edit'));

    const textarea = screen.getByPlaceholderText('Enter Mermaid diagram code...');
    fireEvent.change(textarea, { target: { value: 'new code' } });
    fireEvent.click(screen.getByText('Cancel'));

    expect(onCodeChange).not.toHaveBeenCalled();
    expect(screen.queryByPlaceholderText('Enter Mermaid diagram code...')).not.toBeInTheDocument();
  });

  it('copies code to clipboard', async () => {
    const mockClipboard = {
      writeText: vi.fn().mockResolvedValue(undefined),
    };
    Object.assign(navigator, { clipboard: mockClipboard });

    render(<MermaidDiagram code={mockMermaidCode} editable={true} />);

    fireEvent.click(screen.getByText('Copy'));

    await waitFor(() => {
      expect(mockClipboard.writeText).toHaveBeenCalledWith(mockMermaidCode);
    });
  });

  it('shows loading state while rendering', () => {
    (window as any).mermaid.render = vi.fn().mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve({ svg: '<svg></svg>' }), 100))
    );

    render(<MermaidDiagram code={mockMermaidCode} />);

    expect(screen.getByText('Rendering diagram...')).toBeInTheDocument();
  });

  it('handles rendering errors gracefully', async () => {
    (window as any).mermaid.render = vi.fn().mockRejectedValue(new Error('Syntax error'));

    render(<MermaidDiagram code="invalid code" />);

    await waitFor(() => {
      expect(screen.getByText(/Error:/)).toBeInTheDocument();
    });
  });

  it('provides link to documentation', () => {
    render(<MermaidDiagram code={mockMermaidCode} editable={true} />);

    fireEvent.click(screen.getByText('Edit'));

    const link = screen.getByText('Mermaid documentation');
    expect(link).toHaveAttribute('href', 'https://mermaid.js.org/intro/');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('applies theme configuration', async () => {
    render(<MermaidDiagram code={mockMermaidCode} theme="dark" />);

    await waitFor(() => {
      expect((window as any).mermaid.initialize).toHaveBeenCalledWith(
        expect.objectContaining({ theme: 'dark' })
      );
    });
  });
});

describe('MermaidTemplates', () => {
  it('provides flowchart template', () => {
    expect(MermaidTemplates.flowchart).toContain('graph TD');
    expect(MermaidTemplates.flowchart).toContain('Start');
  });

  it('provides sequence diagram template', () => {
    expect(MermaidTemplates.sequence).toContain('sequenceDiagram');
    expect(MermaidTemplates.sequence).toContain('participant');
  });

  it('provides gantt chart template', () => {
    expect(MermaidTemplates.gantt).toContain('gantt');
    expect(MermaidTemplates.gantt).toContain('title');
  });

  it('provides class diagram template', () => {
    expect(MermaidTemplates.class).toContain('classDiagram');
    expect(MermaidTemplates.class).toContain('class');
  });
});
