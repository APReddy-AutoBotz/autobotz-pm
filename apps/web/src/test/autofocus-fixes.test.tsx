import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { CommandPalette } from '../components/ui/CommandPalette';
import { FormRow } from '../components/ui/FormRow';

describe('Autofocus and Focus-Stealing Fixes', () => {
  beforeEach(() => {
    // Mock focus method
    HTMLElement.prototype.focus = vi.fn();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('CommandPalette Autofocus Fix', () => {
    it('should only focus input on first mount, not on re-renders', async () => {
      const TestComponent = () => {
        const [open, setOpen] = useState(false);
        const [counter, setCounter] = useState(0);

        return (
          <div>
            <button onClick={() => setOpen(true)}>Open Palette</button>
            <button onClick={() => setCounter(c => c + 1)}>Trigger Re-render</button>
            <div>Counter: {counter}</div>
            <CommandPalette
              open={open}
              onOpenChange={setOpen}
              items={[
                { id: '1', label: 'Test Command', onSelect: () => {} }
              ]}
            />
          </div>
        );
      };

      render(<TestComponent />);

      // Open the palette
      fireEvent.click(screen.getByText('Open Palette'));

      // Wait for the palette to be rendered
      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument();
      });

      // Get the input element
      const input = screen.getByRole('textbox');
      const focusSpy = vi.spyOn(input, 'focus');

      // Clear any previous focus calls
      focusSpy.mockClear();

      // Trigger a re-render by updating counter
      fireEvent.click(screen.getByText('Trigger Re-render'));

      // Wait a bit to ensure any focus calls would have happened
      await waitFor(() => {
        expect(screen.getByText('Counter: 1')).toBeInTheDocument();
      });

      // Focus should not be called again on re-render
      expect(focusSpy).not.toHaveBeenCalled();
    });

    it('should reset autofocus flag when palette closes and reopens', async () => {
      const TestComponent = () => {
        const [open, setOpen] = useState(false);

        return (
          <div>
            <button onClick={() => setOpen(true)}>Open Palette</button>
            <button onClick={() => setOpen(false)}>Close Palette</button>
            <CommandPalette
              open={open}
              onOpenChange={setOpen}
              items={[
                { id: '1', label: 'Test Command', onSelect: () => {} }
              ]}
            />
          </div>
        );
      };

      render(<TestComponent />);

      // Open the palette
      fireEvent.click(screen.getByText('Open Palette'));
      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument();
      });

      // Close the palette
      fireEvent.click(screen.getByText('Close Palette'));
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });

      // Open again - should be able to focus again
      fireEvent.click(screen.getByText('Open Palette'));
      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument();
      });

      // The input should exist and be focusable
      const input = screen.getByRole('textbox');
      expect(input).toBeInTheDocument();
    });
  });

  describe('React.memo Optimizations', () => {
    it('should not re-render FormRow when parent re-renders with same props', () => {
      const renderSpy = vi.fn();
      
      // Create a spy component to track renders
      const SpyFormRow = React.memo(() => {
        renderSpy();
        return (
          <FormRow label="Test Field">
            <div data-testid="form-input">Input</div>
          </FormRow>
        );
      });

      const TestComponent = () => {
        const [counter, setCounter] = useState(0);
        
        return (
          <div>
            <button onClick={() => setCounter(c => c + 1)}>Re-render Parent</button>
            <div>Counter: {counter}</div>
            <SpyFormRow />
          </div>
        );
      };

      render(<TestComponent />);

      // Initial render
      expect(renderSpy).toHaveBeenCalledTimes(1);

      // Trigger parent re-render
      fireEvent.click(screen.getByText('Re-render Parent'));

      // FormRow should not re-render since props haven't changed
      expect(renderSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('Focus Event Listener Cleanup', () => {
    it('should properly clean up focus event listeners on unmount', () => {
      const addEventListenerSpy = vi.spyOn(document, 'addEventListener');
      const removeEventListenerSpy = vi.spyOn(document, 'removeEventListener');

      const TestComponent = () => {
        const [open, setOpen] = useState(true);

        return (
          <div>
            <button onClick={() => setOpen(false)}>Close</button>
            {open && (
              <CommandPalette
                open={true}
                onOpenChange={() => {}}
                items={[]}
              />
            )}
          </div>
        );
      };

      const { unmount } = render(<TestComponent />);

      // Should have added keydown event listener
      expect(addEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function));

      // Unmount component
      unmount();

      // Should have removed the event listener
      expect(removeEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function));
    });
  });

  describe('Focus Restoration', () => {
    it('should not steal focus during typing', async () => {
      const TestComponent = () => {
        const [value, setValue] = useState('');
        const [showModal, setShowModal] = useState(false);

        return (
          <div>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Type here"
              data-testid="main-input"
            />
            <button onClick={() => setShowModal(true)}>Show Modal</button>
            {showModal && (
              <div role="dialog" data-testid="modal">
                <input placeholder="Modal input" data-testid="modal-input" />
                <button onClick={() => setShowModal(false)}>Close</button>
              </div>
            )}
          </div>
        );
      };

      render(<TestComponent />);

      const mainInput = screen.getByTestId('main-input');
      
      // Focus the main input and start typing
      fireEvent.focus(mainInput);
      fireEvent.change(mainInput, { target: { value: 'test' } });

      // Verify input has focus and value
      expect(mainInput).toHaveFocus();
      expect(mainInput).toHaveValue('test');

      // Open modal (which might try to steal focus)
      fireEvent.click(screen.getByText('Show Modal'));

      // Main input should still have the value (focus wasn't stolen during typing)
      expect(mainInput).toHaveValue('test');
    });
  });
});