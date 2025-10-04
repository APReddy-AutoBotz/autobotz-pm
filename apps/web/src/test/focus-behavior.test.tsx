/**
 * Comprehensive Focus Behavior Tests
 * 
 * Tests for continuous typing without focus loss, keyboard navigation,
 * and mobile touch input behavior across forms.
 */

import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../contexts/AuthContext';
import { LoginPage } from '../pages/LoginPage';
import { StableFocusInput } from '@autobotz-pm/ui';
import { focusRestorationManager } from '../utils/focusRestoration';

// Mock the auth hook
vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    login: vi.fn().mockResolvedValue({}),
    user: null,
    isLoading: false,
    logout: vi.fn()
  })
}));


vi.mock('../hooks/useFocusDebugger', () => ({
  useFocusDebugger: vi.fn(),
  useInputFocusTracking: vi.fn()
}));


vi.mock('../components/FocusDebugPanel', () => ({
  default: () => null
}));

// Test wrapper component
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BrowserRouter>
    <AuthProvider>
      {children}
    </AuthProvider>
  </BrowserRouter>
);

describe('Focus Behavior Tests', () => {
  let user: ReturnType<typeof userEvent.setup>;

  beforeEach(() => {
    user = userEvent.setup();
    // Reset focus restoration manager
    focusRestorationManager.stop();
    focusRestorationManager.configure({
      enabled: true,
      debugMode: true,
      restoreDelay: 10,
      maxRestoreAttempts: 3
    });
  });

  afterEach(() => {
    focusRestorationManager.stop();
    vi.clearAllMocks();
  });

  describe('Continuous Typing Tests', () => {
    it('should maintain focus during continuous typing in StableFocusInput', async () => {
      const onChange = vi.fn();
      const TestComponent = () => (
        <StableFocusInput
          value=""
          onChange={onChange}
          data-testid="test-input"
          preventFocusLoss={true}
          debugMode={true}
        />
      );

      render(<TestComponent />);
      const input = screen.getByTestId('test-input') as HTMLInputElement;

      // Focus the input
      await user.click(input);
      expect(input).toHaveFocus();

      // Type continuously without pausing
      const testText = 'Hello World Test';
      for (const char of testText) {
        await user.type(input, char, { delay: 10 });
        
        // Verify focus is maintained after each keystroke
        expect(input).toHaveFocus();
        
        // Verify the character was added
        await waitFor(() => {
          expect(onChange).toHaveBeenCalledWith(expect.stringContaining(char));
        });
      }

      // Final verification
      expect(input).toHaveFocus();
      expect(onChange).toHaveBeenCalledTimes(testText.length);
    });

    it('should maintain focus during rapid typing', async () => {
      const onChange = vi.fn();
      const TestComponent = () => (
        <StableFocusInput
          value=""
          onChange={onChange}
          data-testid="rapid-input"
          preventFocusLoss={true}
        />
      );

      render(<TestComponent />);
      const input = screen.getByTestId('rapid-input') as HTMLInputElement;

      await user.click(input);
      expect(input).toHaveFocus();

      // Rapid typing with minimal delay
      const rapidText = 'RapidTypingTest123';
      await user.type(input, rapidText, { delay: 1 });

      expect(input).toHaveFocus();
      expect(onChange).toHaveBeenCalledTimes(rapidText.length);
    });

    it('should preserve cursor position during typing', async () => {
      const onChange = vi.fn();
      let currentValue = '';
      
      const TestComponent = () => (
        <StableFocusInput
          value={currentValue}
          onChange={(value) => {
            currentValue = value;
            onChange(value);
          }}
          data-testid="cursor-input"
          preventFocusLoss={true}
        />
      );

      const { rerender } = render(<TestComponent />);
      const input = screen.getByTestId('cursor-input') as HTMLInputElement;

      await user.click(input);
      
      // Type some text
      await user.type(input, 'Hello');
      rerender(<TestComponent />);
      
      // Move cursor to middle
      input.setSelectionRange(2, 2);
      
      // Type more text at cursor position
      await user.type(input, 'XX');
      
      expect(input).toHaveFocus();
      // Cursor position should be maintained during typing
      expect(input.selectionStart).toBeGreaterThan(0);
    });

    it('should handle backspace and delete operations', async () => {
      const onChange = vi.fn();
      let currentValue = 'Hello World';
      
      const TestComponent = () => (
        <StableFocusInput
          value={currentValue}
          onChange={(value) => {
            currentValue = value;
            onChange(value);
          }}
          data-testid="delete-input"
          preventFocusLoss={true}
        />
      );

      const { rerender } = render(<TestComponent />);
      const input = screen.getByTestId('delete-input') as HTMLInputElement;

      await user.click(input);
      rerender(<TestComponent />);
      
      // Move cursor to end
      input.setSelectionRange(currentValue.length, currentValue.length);
      
      // Test backspace
      await user.keyboard('{Backspace}');
      expect(input).toHaveFocus();
      
      // Test delete (move cursor to beginning first)
      input.setSelectionRange(0, 0);
      await user.keyboard('{Delete}');
      expect(input).toHaveFocus();
    });
  });

  describe('Keyboard Navigation Tests', () => {
    it('should handle Tab navigation correctly', async () => {
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>
      );

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      // Start with email input
      await user.click(emailInput);
      expect(emailInput).toHaveFocus();

      // Tab to password input
      await user.keyboard('{Tab}');
      expect(passwordInput).toHaveFocus();

      // Tab to submit button
      await user.keyboard('{Tab}');
      await user.keyboard('{Tab}'); // Skip password toggle button
      expect(submitButton).toHaveFocus();
    });

    it('should handle Shift+Tab (reverse navigation)', async () => {
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>
      );

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);

      // Start with password input
      await user.click(passwordInput);
      expect(passwordInput).toHaveFocus();

      // Shift+Tab back to email input
      await user.keyboard('{Shift>}{Tab}{/Shift}');
      expect(emailInput).toHaveFocus();
    });

    it('should handle Enter key in form fields', async () => {
      const onSubmit = vi.fn((e) => e.preventDefault());
      
      const TestForm = () => (
        <form onSubmit={onSubmit}>
          <StableFocusInput
            value=""
            onChange={() => {}}
            data-testid="enter-input"
            preventFocusLoss={true}
          />
          <button type="submit">Submit</button>
        </form>
      );

      render(<TestForm />);
      const input = screen.getByTestId('enter-input');

      await user.click(input);
      await user.type(input, 'test');
      
      // Press Enter - should trigger form submission
      await user.keyboard('{Enter}');
      
      expect(onSubmit).toHaveBeenCalled();
    });

    it('should handle Escape key to blur input', async () => {
      const TestComponent = () => (
        <StableFocusInput
          value=""
          onChange={() => {}}
          data-testid="escape-input"
          preventFocusLoss={true}
        />
      );

      render(<TestComponent />);
      const input = screen.getByTestId('escape-input');

      await user.click(input);
      expect(input).toHaveFocus();

      // Press Escape - should blur the input
      await user.keyboard('{Escape}');
      expect(input).not.toHaveFocus();
    });

    it('should maintain focus during arrow key navigation within text', async () => {
      const TestComponent = () => (
        <StableFocusInput
          value="Hello World"
          onChange={() => {}}
          data-testid="arrow-input"
          preventFocusLoss={true}
        />
      );

      render(<TestComponent />);
      const input = screen.getByTestId('arrow-input') as HTMLInputElement;

      await user.click(input);
      expect(input).toHaveFocus();

      // Test arrow key navigation
      await user.keyboard('{ArrowLeft}');
      expect(input).toHaveFocus();
      
      await user.keyboard('{ArrowRight}');
      expect(input).toHaveFocus();
      
      await user.keyboard('{Home}');
      expect(input).toHaveFocus();
      
      await user.keyboard('{End}');
      expect(input).toHaveFocus();
    });
  });

  describe('Mobile Touch Input Tests', () => {
    beforeEach(() => {
      // Mock touch events
      Object.defineProperty(window, 'ontouchstart', {
        value: {},
        writable: true
      });
    });

    it('should handle touch focus events', async () => {
      const TestComponent = () => (
        <StableFocusInput
          value=""
          onChange={() => {}}
          data-testid="touch-input"
          preventFocusLoss={true}
        />
      );

      render(<TestComponent />);
      const input = screen.getByTestId('touch-input');

      // Simulate touch start
      fireEvent.touchStart(input);
      fireEvent.focus(input);
      
      expect(input).toHaveFocus();
    });

    it('should maintain focus during virtual keyboard interactions', async () => {
      const onChange = vi.fn();
      const TestComponent = () => (
        <StableFocusInput
          value=""
          onChange={onChange}
          data-testid="virtual-keyboard-input"
          preventFocusLoss={true}
        />
      );

      render(<TestComponent />);
      const input = screen.getByTestId('virtual-keyboard-input');

      // Simulate mobile focus
      fireEvent.touchStart(input);
      fireEvent.focus(input);
      
      // Simulate virtual keyboard input
      fireEvent.input(input, { target: { value: 'Mobile typing' } });
      
      expect(input).toHaveFocus();
      expect(onChange).toHaveBeenCalled();
    });

    it('should handle orientation changes without losing focus', async () => {
      const TestComponent = () => (
        <StableFocusInput
          value="test"
          onChange={() => {}}
          data-testid="orientation-input"
          preventFocusLoss={true}
        />
      );

      render(<TestComponent />);
      const input = screen.getByTestId('orientation-input');

      await user.click(input);
      expect(input).toHaveFocus();

      // Simulate orientation change
      fireEvent(window, new Event('orientationchange'));
      
      // Wait for any async focus restoration
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
    });

    it('should handle viewport changes on mobile', async () => {
      const TestComponent = () => (
        <StableFocusInput
          value=""
          onChange={() => {}}
          data-testid="viewport-input"
          preventFocusLoss={true}
        />
      );

      render(<TestComponent />);
      const input = screen.getByTestId('viewport-input');

      await user.click(input);
      expect(input).toHaveFocus();

      // Simulate viewport resize (common when virtual keyboard appears)
      fireEvent(window, new Event('resize'));
      
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
    });
  });

  describe('Form Integration Tests', () => {
    it('should maintain focus across form validation', async () => {
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>
      );

      const emailInput = screen.getByLabelText(/email address/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      // Focus email input and enter invalid email
      await user.click(emailInput);
      await user.type(emailInput, 'invalid-email');
      
      expect(emailInput).toHaveFocus();

      // Try to submit form (should trigger validation)
      await user.click(submitButton);
      
      // Email input should still be focusable after validation
      await user.click(emailInput);
      expect(emailInput).toHaveFocus();
    });

    it('should handle dynamic form changes', async () => {
      const TestForm = () => {
        const [showExtra, setShowExtra] = React.useState(false);
        
        return (
          <div>
            <StableFocusInput
              value=""
              onChange={() => {}}
              data-testid="main-input"
              preventFocusLoss={true}
            />
            <button onClick={() => setShowExtra(!showExtra)}>
              Toggle Extra Field
            </button>
            {showExtra && (
              <StableFocusInput
                value=""
                onChange={() => {}}
                data-testid="extra-input"
                preventFocusLoss={true}
              />
            )}
          </div>
        );
      };

      render(<TestForm />);
      const mainInput = screen.getByTestId('main-input');
      const toggleButton = screen.getByText('Toggle Extra Field');

      // Focus main input
      await user.click(mainInput);
      expect(mainInput).toHaveFocus();

      // Add extra field (DOM change)
      await user.click(toggleButton);
      
      // Main input should still have focus
      expect(mainInput).toHaveFocus();

      // Extra field should be focusable
      const extraInput = screen.getByTestId('extra-input');
      await user.click(extraInput);
      expect(extraInput).toHaveFocus();
    });

    it('should handle multiple forms on the same page', async () => {
      const TestMultipleForms = () => (
        <div>
          <form data-testid="form1">
            <StableFocusInput
              value=""
              onChange={() => {}}
              data-testid="form1-input"
              preventFocusLoss={true}
            />
          </form>
          <form data-testid="form2">
            <StableFocusInput
              value=""
              onChange={() => {}}
              data-testid="form2-input"
              preventFocusLoss={true}
            />
          </form>
        </div>
      );

      render(<TestMultipleForms />);
      const form1Input = screen.getByTestId('form1-input');
      const form2Input = screen.getByTestId('form2-input');

      // Focus first form input
      await user.click(form1Input);
      expect(form1Input).toHaveFocus();

      // Switch to second form input
      await user.click(form2Input);
      expect(form2Input).toHaveFocus();
      expect(form1Input).not.toHaveFocus();

      // Both should maintain focus when typing
      await user.type(form2Input, 'test');
      expect(form2Input).toHaveFocus();
    });
  });

  describe('Focus Restoration Tests', () => {
    it('should restore focus after unexpected loss', async () => {
      focusRestorationManager.start();
      
      const TestComponent = () => (
        <StableFocusInput
          value=""
          onChange={() => {}}
          data-testid="restore-input"
          preventFocusLoss={true}
        />
      );

      render(<TestComponent />);
      const input = screen.getByTestId('restore-input');

      await user.click(input);
      expect(input).toHaveFocus();

      // Simulate unexpected focus loss
      act(() => {
        input.blur();
        // Simulate the focus being lost to body (unexpected)
        document.body.focus();
      });

      // Focus should be restored automatically
      await waitFor(() => {
        expect(input).toHaveFocus();
      }, { timeout: 100 });
    });

    it('should not restore focus for intentional navigation', async () => {
      focusRestorationManager.start();
      
      const TestComponent = () => (
        <div>
          <StableFocusInput
            value=""
            onChange={() => {}}
            data-testid="input1"
            preventFocusLoss={true}
          />
          <button data-testid="button1">Next</button>
        </div>
      );

      render(<TestComponent />);
      const input = screen.getByTestId('input1');
      const button = screen.getByTestId('button1');

      await user.click(input);
      expect(input).toHaveFocus();

      // Intentional navigation to button
      await user.click(button);
      expect(button).toHaveFocus();
      expect(input).not.toHaveFocus();

      // Focus should not be restored back to input
      await waitFor(() => {
        expect(button).toHaveFocus();
      }, { timeout: 100 });
    });
  });

  describe('Performance Tests', () => {
    it('should not cause excessive re-renders during typing', async () => {
      let renderCount = 0;
      const TestComponent = () => {
        renderCount++;
        return (
          <StableFocusInput
            value=""
            onChange={() => {}}
            data-testid="performance-input"
            preventFocusLoss={true}
          />
        );
      };

      render(<TestComponent />);
      const input = screen.getByTestId('performance-input');
      
      const initialRenderCount = renderCount;
      
      await user.click(input);
      await user.type(input, 'Hello World');

      // Should not cause excessive re-renders
      expect(renderCount - initialRenderCount).toBeLessThan(5);
    });

    it('should handle rapid focus changes efficiently', async () => {
      const TestComponent = () => (
        <div>
          {Array.from({ length: 5 }, (_, i) => (
            <StableFocusInput
              key={i}
              value=""
              onChange={() => {}}
              data-testid={`rapid-input-${i}`}
              preventFocusLoss={true}
            />
          ))}
        </div>
      );

      render(<TestComponent />);
      
      const startTime = performance.now();
      
      // Rapidly switch focus between inputs
      for (let i = 0; i < 5; i++) {
        const input = screen.getByTestId(`rapid-input-${i}`);
        await user.click(input);
        expect(input).toHaveFocus();
      }
      
      const endTime = performance.now();
      
      // Should complete rapidly (less than 1 second)
      expect(endTime - startTime).toBeLessThan(1000);
    });
  });
});