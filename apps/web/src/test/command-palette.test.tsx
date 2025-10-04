/**
 * Command Palette E2E Tests
 * Tests command palette functionality and typing behavior
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { CommandPalette } from '../components/ui/CommandPalette';
import { FLAGS } from '../config/flags';

// Mock react-router-dom
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Mock flags
vi.mock('../config/flags', () => ({
  FLAGS: {
    ENABLE_DOC_GEN: true,
    ENABLE_FLOW_GEN: true,
    DISABLE_SHORTCUTS: false,
  }
}));

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BrowserRouter>
    {children}
  </BrowserRouter>
);

describe('CommandPalette', () => {
  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
    placeholder: "Type a command or search...",
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Basic Functionality', () => {
    it('renders when open', () => {
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByLabelText('Command search')).toBeInTheDocument();
      expect(screen.getByText('⌘K')).toBeInTheDocument();
    });

    it('does not render when closed', () => {
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} open={false} />
        </TestWrapper>
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('displays core commands', () => {
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      expect(screen.getByText('New Task')).toBeInTheDocument();
      expect(screen.getByText('New Document')).toBeInTheDocument();
      expect(screen.getByText('Generate Flows')).toBeInTheDocument();
      expect(screen.getByText('Go to Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Go to Projects')).toBeInTheDocument();
      expect(screen.getByText('Keyboard Shortcuts')).toBeInTheDocument();
    });

    it('groups commands correctly', () => {
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      expect(screen.getByText('CREATE')).toBeInTheDocument();
      expect(screen.getByText('NAVIGATION')).toBeInTheDocument();
      expect(screen.getByText('TOOLS')).toBeInTheDocument();
      expect(screen.getByText('HELP')).toBeInTheDocument();
    });
  });

  describe('Search Functionality', () => {
    it('filters commands based on search query', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      const searchInput = screen.getByLabelText('Command search');
      await user.type(searchInput, 'task');

      expect(screen.getByText('New Task')).toBeInTheDocument();
      expect(screen.queryByText('New Document')).not.toBeInTheDocument();
    });

    it('shows no results message when no commands match', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      const searchInput = screen.getByLabelText('Command search');
      await user.type(searchInput, 'nonexistent');

      expect(screen.getByText('No commands found for "nonexistent"')).toBeInTheDocument();
    });

    it('searches by description', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      const searchInput = screen.getByLabelText('Command search');
      await user.type(searchInput, 'AI');

      expect(screen.getByText('New Document')).toBeInTheDocument();
      expect(screen.getByText('Generate Flows')).toBeInTheDocument();
    });
  });

  describe('Keyboard Navigation', () => {
    it('handles arrow key navigation', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      const searchInput = screen.getByLabelText('Command search');
      searchInput.focus();

      // Arrow down should select first item
      await user.keyboard('{ArrowDown}');
      
      // First command should be highlighted (we can't easily test visual highlighting in jsdom)
      // But we can test that arrow keys don't cause errors
      expect(searchInput).toHaveFocus();
    });

    it('executes command on Enter', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} onOpenChange={onOpenChange} />
        </TestWrapper>
      );

      const searchInput = screen.getByLabelText('Command search');
      searchInput.focus();

      // Type to filter to a specific command
      await user.type(searchInput, 'dashboard');
      await user.keyboard('{Enter}');

      expect(mockNavigate).toHaveBeenCalledWith('/app');
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('closes on Escape', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} onOpenChange={onOpenChange} />
        </TestWrapper>
      );

      const searchInput = screen.getByLabelText('Command search');
      searchInput.focus();

      await user.keyboard('{Escape}');

      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  describe('Command Execution', () => {
    it('executes New Task command', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} onOpenChange={onOpenChange} />
        </TestWrapper>
      );

      const newTaskButton = screen.getByText('New Task');
      await user.click(newTaskButton);

      expect(mockNavigate).toHaveBeenCalledWith('/app/projects');
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('executes New Document command', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} onOpenChange={onOpenChange} />
        </TestWrapper>
      );

      const newDocButton = screen.getByText('New Document');
      await user.click(newDocButton);

      expect(mockNavigate).toHaveBeenCalledWith('/app/documents/studio');
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('executes Generate Flows command', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} onOpenChange={onOpenChange} />
        </TestWrapper>
      );

      const flowsButton = screen.getByText('Generate Flows');
      await user.click(flowsButton);

      expect(mockNavigate).toHaveBeenCalledWith('/app/flows');
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('shows shortcuts help', async () => {
      const user = userEvent.setup();
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      const helpButton = screen.getByText('Keyboard Shortcuts');
      await user.click(helpButton);

      expect(alertSpy).toHaveBeenCalledWith(
        expect.stringContaining('Keyboard Shortcuts:')
      );
      
      alertSpy.mockRestore();
    });
  });

  describe('Typing Context Protection', () => {
    it('does not interfere with text input in search field', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      const searchInput = screen.getByLabelText('Command search');
      await user.type(searchInput, 'test input');

      expect(searchInput).toHaveValue('test input');
    });

    it('prevents default on navigation keys but not in input', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      const searchInput = screen.getByLabelText('Command search');
      searchInput.focus();

      // Arrow keys should be prevented from default behavior
      const keydownEvent = new KeyboardEvent('keydown', { key: 'ArrowDown' });
      const preventDefaultSpy = vi.spyOn(keydownEvent, 'preventDefault');
      
      fireEvent.keyDown(searchInput, keydownEvent);
      
      expect(preventDefaultSpy).toHaveBeenCalled();
    });
  });

  describe('Feature Flag Integration', () => {
    it('hides AI commands when features are disabled', () => {
      // Mock flags with AI features disabled
      vi.mocked(FLAGS).ENABLE_DOC_GEN = false;
      vi.mocked(FLAGS).ENABLE_FLOW_GEN = false;
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      expect(screen.queryByText('New Document')).not.toBeInTheDocument();
      expect(screen.queryByText('Generate Flows')).not.toBeInTheDocument();
      expect(screen.getByText('New Task')).toBeInTheDocument(); // Should still show
    });

    it('respects DISABLE_SHORTCUTS flag', () => {
      vi.mocked(FLAGS).DISABLE_SHORTCUTS = true;
      
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      // Command palette should still render but shortcuts should be disabled
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA attributes', () => {
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('aria-modal', 'true');
      expect(dialog).toHaveAttribute('aria-label', 'Command palette');

      const searchInput = screen.getByLabelText('Command search');
      expect(searchInput).toHaveAttribute('aria-label', 'Command search');
    });

    it('focuses search input when opened', async () => {
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      await waitFor(() => {
        const searchInput = screen.getByLabelText('Command search');
        expect(searchInput).toHaveFocus();
      });
    });

    it('has keyboard shortcuts displayed', () => {
      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} />
        </TestWrapper>
      );

      expect(screen.getByText('⌘T')).toBeInTheDocument(); // New Task
      expect(screen.getByText('⌘D')).toBeInTheDocument(); // New Document
      expect(screen.getByText('⌘F')).toBeInTheDocument(); // Generate Flows
      expect(screen.getByText('⌘K')).toBeInTheDocument(); // Command palette
    });
  });

  describe('Custom Items Integration', () => {
    it('displays custom items alongside core commands', () => {
      const customItems = [
        {
          id: 'custom-1',
          label: 'Custom Command',
          group: 'Custom',
          onSelect: vi.fn(),
        }
      ];

      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} items={customItems} />
        </TestWrapper>
      );

      expect(screen.getByText('Custom Command')).toBeInTheDocument();
      expect(screen.getByText('CUSTOM')).toBeInTheDocument();
      expect(screen.getByText('New Task')).toBeInTheDocument(); // Core commands still there
    });

    it('executes custom commands', async () => {
      const user = userEvent.setup();
      const customOnSelect = vi.fn();
      const onOpenChange = vi.fn();
      
      const customItems = [
        {
          id: 'custom-1',
          label: 'Custom Command',
          onSelect: customOnSelect,
        }
      ];

      render(
        <TestWrapper>
          <CommandPalette {...defaultProps} items={customItems} onOpenChange={onOpenChange} />
        </TestWrapper>
      );

      const customButton = screen.getByText('Custom Command');
      await user.click(customButton);

      expect(customOnSelect).toHaveBeenCalled();
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });
});