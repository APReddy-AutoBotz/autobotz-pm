/**
 * Keyboard Navigation Tests
 * 
 * Comprehensive tests for keyboard navigation (Tab, Shift+Tab) across forms
 * and focus management during keyboard interactions.
 */

import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../contexts/AuthContext';
import { LoginPage } from '../pages/LoginPage';
import { StableFocusInput, StableFocusTextarea } from '@autobotz-pm/ui';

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

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BrowserRouter>
    <AuthProvider>
      {children}
    </AuthProvider>
  </BrowserRouter>
);

describe('Keyboard Navigation Tests', () => {
  let user: ReturnType<typeof userEvent.setup>;

  beforeEach(() => {
    user = userEvent.setup();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Tab Navigation', () => {
    it('should navigate forward through form elements with Tab', async () => {
      const TestForm = () => (
        <form>
          <StableFocusInput
            value=""
            onChange={() => {}}
            data-testid="input1"
            preventFocusLoss={true}
          />
          <StableFocusInput
            value=""
            onChange={() => {}}
            data-testid="input2"
            preventFocusLoss={true}
          />
          <StableFocusTextarea
            value=""
            onChange={() => {}}
            data-testid="textarea1"
            preventFocusLoss={true}
          />
          <button data-testid="button1" type="button">Button</button>
          <button data-testid="submit" type="submit">Submit</button>
        </form>
      );

      render(<TestForm />);
      
      const input1 = screen.getByTestId('input1');
      const input2 = screen.getByTestId('input2');
      const textarea1 = screen.getByTestId('textarea1');
      const button1 = screen.getByTestId('button1');
      const submit = screen.getByTestId('submit');

      // Start with first input
      await user.click(input1);
      expect(input1).toHaveFocus();

      // Tab to second input
      await user.keyboard('{Tab}');
      expect(input2).toHaveFocus();

      // Tab to textarea
      await user.keyboard('{Tab}');
      expect(textarea1).toHaveFocus();

      // Tab to first button
      await user.keyboard('{Tab}');
      expect(button1).toHaveFocus();

      // Tab to submit button
      await user.keyboard('{Tab}');
      expect(submit).toHaveFocus();
    });

    it('should navigate backward through form elements with Shift+Tab', async () => {
      const TestForm = () => (
        <form>
          <StableFocusInput
            value=""
            onChange={() => {}}
            data-testid="input1"
            preventFocusLoss={true}
          />
          <StableFocusInput
            value=""
            onChange={() => {}}
            data-testid="input2"
            preventFocusLoss={true}
          />
          <button data-testid="button1" type="button">Button</button>
        </form>
      );

      render(<TestForm />);
      
      const input1 = screen.getByTestId('input1');
      const input2 = screen.getByTestId('input2');
      const button1 = screen.getByTestId('button1');

      // Start with button
      await user.click(button1);
      expect(button1).toHaveFocus();

      // Shift+Tab to second input
      await user.keyboard('{Shift>}{Tab}{/Shift}');
      expect(input2).toHaveFocus();

      // Shift+Tab to first input
      await user.keyboard('{Shift>}{Tab}{/Shift}');
      expect(input1).toHaveFocus();
    });

    it('should handle Tab navigation in complex forms', async () => {
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>
      );

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const forgotPasswordLink = screen.getByText(/forgot your password/i);
      const signInButton = screen.getByRole('button', { name: /sign in/i });

      // Start with email
      await user.click(emailInput);
      expect(emailInput).toHaveFocus();

      // Tab through the form
      await user.keyboard('{Tab}');
      expect(passwordInput).toHaveFocus();

      // Continue tabbing through interactive elements
      await user.keyboard('{Tab}');
      // Should skip to next focusable element (password toggle button)
      
      await user.keyboard('{Tab}');
      expect(forgotPasswordLink).toHaveFocus();

      await user.keyboard('{Tab}');
      expect(signInButton).toHaveFocus();
    });

    it('should maintain focus order with disabled elements', async () => {
      const TestForm = () => (
        <form>
          <StableFocusInput
            value=""
            onChange={() => {}}
            data-testid="input1"
            preventFocusLoss={true}
          />
          <StableFocusInput
            value=""
            onChange={() => {}}
            data-testid="input2"
            disabled
            preventFocusLoss={true}
          />
          <StableFocusInput
            value=""
            onChange={() => {}}
            data-testid="input3"
            preventFocusLoss={true}
          />
        </form>
      );

      render(<TestForm />);
      
      const input1 = screen.getByTestId('input1');
      const input3 = screen.getByTestId('input3');

      await user.click(input1);
      expect(input1).toHaveFocus();

      // Tab should skip disabled input2 and go to input3
      await user.keyboard('{Tab}');
      expect(input3).toHaveFocus();
    });
  });

  describe('Enter Key Handling', () => {
    it('should submit form when Enter is pressed in input field', async () => {
      const onSubmit = vi.fn((e) => e.preventDefault());
      
      const TestForm = () => (
        <form onSubmit={onSubmit}>
          <StableFocusInput
            value=""
            onChange={() => {}}
            data-testid="submit-input"
            preventFocusLoss={true}
          />
          <button type="submit">Submit</button>
        </form>
      );

      render(<TestForm />);
      const input = screen.getByTestId('submit-input');

      await user.click(input);
      await user.type(input, 'test');
      await user.keyboard('{Enter}');

      expect(onSubmit).toHaveBeenCalled();
    });

    it('should handle Enter in textarea without submitting form', async () => {
      const onSubmit = vi.fn((e) => e.preventDefault());
      const onChange = vi.fn();
      
      const TestForm = () => (
        <form onSubmit={onSubmit}>
          <StableFocusTextarea
            value=""
            onChange={onChange}
            data-testid="textarea-enter"
            preventFocusLoss={true}
          />
          <button type="submit">Submit</button>
        </form>
      );

      render(<TestForm />);
      const textarea = screen.getByTestId('textarea-enter');

      await user.click(textarea);
      await user.type(textarea, 'Line 1');
      await user.keyboard('{Enter}');
      await user.type(textarea, 'Line 2');

      // Form should not be submitted
      expect(onSubmit).not.toHaveBeenCalled();
      
      // Textarea should contain newline
      expect(onChange).toHaveBeenCalledWith(expect.stringContaining('\n'));
    });

    it('should handle Ctrl+Enter for form submission in textarea', async () => {
      const onSubmit = vi.fn((e) => e.preventDefault());
      
      const TestForm = () => (
        <form onSubmit={onSubmit}>
          <StableFocusTextarea
            value=""
            onChange={() => {}}
            data-testid="ctrl-enter-textarea"
            preventFocusLoss={true}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.ctrlKey) {
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button type="submit">Submit</button>
        </form>
      );

      render(<TestForm />);
      const textarea = screen.getByTestId('ctrl-enter-textarea');

      await user.click(textarea);
      await user.type(textarea, 'test');
      await user.keyboard('{Control>}{Enter}{/Control}');

      expect(onSubmit).toHaveBeenCalled();
    });
  });

  describe('Escape Key Handling', () => {
    it('should blur input when Escape is pressed', async () => {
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

      await user.keyboard('{Escape}');
      expect(input).not.toHaveFocus();
    });

    it('should blur textarea when Escape is pressed', async () => {
      const TestComponent = () => (
        <StableFocusTextarea
          value=""
          onChange={() => {}}
          data-testid="escape-textarea"
          preventFocusLoss={true}
        />
      );

      render(<TestComponent />);
      const textarea = screen.getByTestId('escape-textarea');

      await user.click(textarea);
      expect(textarea).toHaveFocus();

      await user.keyboard('{Escape}');
      expect(textarea).not.toHaveFocus();
    });

    it('should handle Escape in modal-like scenarios', async () => {
      const onClose = vi.fn();
      
      const TestModal = () => (
        <div role="dialog" onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onClose();
          }
        }}>
          <StableFocusInput
            value=""
            onChange={() => {}}
            data-testid="modal-input"
            preventFocusLoss={true}
          />
          <button onClick={onClose}>Close</button>
        </div>
      );

      render(<TestModal />);
      const input = screen.getByTestId('modal-input');

      await user.click(input);
      expect(input).toHaveFocus();

      await user.keyboard('{Escape}');
      
      // Input should be blurred and modal close should be triggered
      expect(input).not.toHaveFocus();
      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('Arrow Key Navigation', () => {
    it('should handle arrow keys within input text', async () => {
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

      // Move cursor with arrow keys
      await user.keyboard('{ArrowLeft}');
      expect(input).toHaveFocus();
      expect(input.selectionStart).toBeLessThan(input.value.length);

      await user.keyboard('{ArrowRight}');
      expect(input).toHaveFocus();

      await user.keyboard('{Home}');
      expect(input).toHaveFocus();
      expect(input.selectionStart).toBe(0);

      await user.keyboard('{End}');
      expect(input).toHaveFocus();
      expect(input.selectionStart).toBe(input.value.length);
    });

    it('should handle arrow keys in textarea', async () => {
      const TestComponent = () => (
        <StableFocusTextarea
          value="Line 1\nLine 2\nLine 3"
          onChange={() => {}}
          data-testid="arrow-textarea"
          preventFocusLoss={true}
        />
      );

      render(<TestComponent />);
      const textarea = screen.getByTestId('arrow-textarea') as HTMLTextAreaElement;

      await user.click(textarea);
      expect(textarea).toHaveFocus();

      // Navigate with arrow keys
      await user.keyboard('{ArrowUp}');
      expect(textarea).toHaveFocus();

      await user.keyboard('{ArrowDown}');
      expect(textarea).toHaveFocus();

      await user.keyboard('{ArrowLeft}');
      expect(textarea).toHaveFocus();

      await user.keyboard('{ArrowRight}');
      expect(textarea).toHaveFocus();
    });
  });

  describe('Complex Navigation Scenarios', () => {
    it('should handle navigation in nested form structures', async () => {
      const TestNestedForm = () => (
        <div>
          <fieldset>
            <legend>Personal Info</legend>
            <StableFocusInput
              value=""
              onChange={() => {}}
              data-testid="name-input"
              preventFocusLoss={true}
            />
            <StableFocusInput
              value=""
              onChange={() => {}}
              data-testid="email-input"
              preventFocusLoss={true}
            />
          </fieldset>
          <fieldset>
            <legend>Address</legend>
            <StableFocusInput
              value=""
              onChange={() => {}}
              data-testid="street-input"
              preventFocusLoss={true}
            />
            <StableFocusInput
              value=""
              onChange={() => {}}
              data-testid="city-input"
              preventFocusLoss={true}
            />
          </fieldset>
          <button data-testid="submit-btn">Submit</button>
        </div>
      );

      render(<TestNestedForm />);
      
      const nameInput = screen.getByTestId('name-input');
      const emailInput = screen.getByTestId('email-input');
      const streetInput = screen.getByTestId('street-input');
      const cityInput = screen.getByTestId('city-input');
      const submitBtn = screen.getByTestId('submit-btn');

      // Navigate through nested structure
      await user.click(nameInput);
      expect(nameInput).toHaveFocus();

      await user.keyboard('{Tab}');
      expect(emailInput).toHaveFocus();

      await user.keyboard('{Tab}');
      expect(streetInput).toHaveFocus();

      await user.keyboard('{Tab}');
      expect(cityInput).toHaveFocus();

      await user.keyboard('{Tab}');
      expect(submitBtn).toHaveFocus();
    });

    it('should handle navigation with dynamic content', async () => {
      const TestDynamicForm = () => {
        const [showExtra, setShowExtra] = React.useState(false);
        
        return (
          <div>
            <StableFocusInput
              value=""
              onChange={() => {}}
              data-testid="main-input"
              preventFocusLoss={true}
            />
            <button 
              data-testid="toggle-btn"
              onClick={() => setShowExtra(!showExtra)}
            >
              Toggle
            </button>
            {showExtra && (
              <StableFocusInput
                value=""
                onChange={() => {}}
                data-testid="extra-input"
                preventFocusLoss={true}
              />
            )}
            <button data-testid="final-btn">Final</button>
          </div>
        );
      };

      render(<TestDynamicForm />);
      
      const mainInput = screen.getByTestId('main-input');
      const toggleBtn = screen.getByTestId('toggle-btn');
      const finalBtn = screen.getByTestId('final-btn');

      // Initial navigation
      await user.click(mainInput);
      expect(mainInput).toHaveFocus();

      await user.keyboard('{Tab}');
      expect(toggleBtn).toHaveFocus();

      await user.keyboard('{Tab}');
      expect(finalBtn).toHaveFocus();

      // Add extra field
      await user.click(toggleBtn);
      
      // Navigation should now include extra field
      await user.click(mainInput);
      await user.keyboard('{Tab}');
      expect(toggleBtn).toHaveFocus();

      await user.keyboard('{Tab}');
      const extraInput = screen.getByTestId('extra-input');
      expect(extraInput).toHaveFocus();

      await user.keyboard('{Tab}');
      expect(finalBtn).toHaveFocus();
    });

    it('should maintain tab order with conditional rendering', async () => {
      const TestConditionalForm = () => {
        const [userType, setUserType] = React.useState<'basic' | 'advanced'>('basic');
        
        return (
          <div>
            <select 
              data-testid="user-type-select"
              value={userType}
              onChange={(e) => setUserType(e.target.value as 'basic' | 'advanced')}
            >
              <option value="basic">Basic</option>
              <option value="advanced">Advanced</option>
            </select>
            
            <StableFocusInput
              value=""
              onChange={() => {}}
              data-testid="name-input"
              preventFocusLoss={true}
            />
            
            {userType === 'advanced' && (
              <>
                <StableFocusInput
                  value=""
                  onChange={() => {}}
                  data-testid="advanced-input1"
                  preventFocusLoss={true}
                />
                <StableFocusInput
                  value=""
                  onChange={() => {}}
                  data-testid="advanced-input2"
                  preventFocusLoss={true}
                />
              </>
            )}
            
            <button data-testid="submit-btn">Submit</button>
          </div>
        );
      };

      render(<TestConditionalForm />);
      
      const select = screen.getByTestId('user-type-select');
      const nameInput = screen.getByTestId('name-input');
      const submitBtn = screen.getByTestId('submit-btn');

      // Test basic flow
      await user.click(select);
      await user.keyboard('{Tab}');
      expect(nameInput).toHaveFocus();

      await user.keyboard('{Tab}');
      expect(submitBtn).toHaveFocus();

      // Switch to advanced
      await user.selectOptions(select, 'advanced');
      
      // Test advanced flow
      await user.click(nameInput);
      await user.keyboard('{Tab}');
      
      const advancedInput1 = screen.getByTestId('advanced-input1');
      expect(advancedInput1).toHaveFocus();

      await user.keyboard('{Tab}');
      const advancedInput2 = screen.getByTestId('advanced-input2');
      expect(advancedInput2).toHaveFocus();

      await user.keyboard('{Tab}');
      expect(submitBtn).toHaveFocus();
    });
  });
});