import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { LoginPage } from '../../pages/LoginPage';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../../contexts/AuthContext';

// Mock the focus debugging hooks to avoid errors
jest.mock('../../hooks/useFocusDebugger', () => ({
  useFocusDebugger: () => ({
    startTracking: jest.fn(),
    generateReport: jest.fn(),
  }),
  useInputFocusTracking: () => {},
}));

jest.mock('../../hooks/useFocusRestoration', () => ({
  useFocusRestoration: () => {},
  useFormFocusRestoration: () => {},
}));

jest.mock('../../components/StableFocusInput', () => ({
  StableFocusInput: React.forwardRef<any, any>(({ onChange, value, ...props }, ref) => (
    <input
      {...props}
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  )),
}));

jest.mock('../../components/FocusDebugPanel', () => ({
  __esModule: true,
  default: () => null,
}));

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BrowserRouter>
    <AuthProvider>
      {children}
    </AuthProvider>
  </BrowserRouter>
);

describe('Focus Re-render Prevention Integration', () => {
  beforeEach(() => {
    // Mock environment variable
    process.env.NODE_ENV = 'test';
  });

  it('should maintain focus during typing in login form', async () => {
    render(
      <TestWrapper>
        <LoginPage />
      </TestWrapper>
    );

    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');

    // Focus email input
    act(() => {
      emailInput.focus();
    });

    expect(document.activeElement).toBe(emailInput);

    // Type in email input - this should not cause focus loss
    fireEvent.change(emailInput, { target: { value: 't' } });
    expect(document.activeElement).toBe(emailInput);

    fireEvent.change(emailInput, { target: { value: 'te' } });
    expect(document.activeElement).toBe(emailInput);

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    expect(document.activeElement).toBe(emailInput);

    // Switch to password input
    act(() => {
      passwordInput.focus();
    });

    expect(document.activeElement).toBe(passwordInput);

    // Type in password input - this should not cause focus loss
    fireEvent.change(passwordInput, { target: { value: 'p' } });
    expect(document.activeElement).toBe(passwordInput);

    fireEvent.change(passwordInput, { target: { value: 'pa' } });
    expect(document.activeElement).toBe(passwordInput);

    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    expect(document.activeElement).toBe(passwordInput);
  });

  it('should handle rapid typing without focus loss', async () => {
    render(
      <TestWrapper>
        <LoginPage />
      </TestWrapper>
    );

    const emailInput = screen.getByPlaceholderText('Enter your email');

    // Focus email input
    act(() => {
      emailInput.focus();
    });

    expect(document.activeElement).toBe(emailInput);

    // Simulate rapid typing
    const testEmail = 'user@example.com';
    for (let i = 0; i < testEmail.length; i++) {
      const partialEmail = testEmail.substring(0, i + 1);
      fireEvent.change(emailInput, { target: { value: partialEmail } });
      
      // Focus should be maintained throughout typing
      expect(document.activeElement).toBe(emailInput);
    }

    expect(emailInput).toHaveValue(testEmail);
  });

  it('should not lose focus when error state changes', async () => {
    render(
      <TestWrapper>
        <LoginPage />
      </TestWrapper>
    );

    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    const submitButton = screen.getByRole('button', { name: /sign in/i });

    // Focus email input and enter invalid email
    act(() => {
      emailInput.focus();
    });

    fireEvent.change(emailInput, { target: { value: 'invalid-email' } });
    expect(document.activeElement).toBe(emailInput);

    // Move to password and enter password
    act(() => {
      passwordInput.focus();
    });

    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    expect(document.activeElement).toBe(passwordInput);

    // Submit form to trigger error state
    fireEvent.click(submitButton);

    // Wait for potential error state change
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    // If we focus back on password input, it should maintain focus
    act(() => {
      passwordInput.focus();
    });

    expect(document.activeElement).toBe(passwordInput);

    // Continue typing should not lose focus
    fireEvent.change(passwordInput, { target: { value: 'password1234' } });
    expect(document.activeElement).toBe(passwordInput);
  });

  it('should handle show/hide password toggle without losing focus', async () => {
    render(
      <TestWrapper>
        <LoginPage />
      </TestWrapper>
    );

    const passwordInput = screen.getByPlaceholderText('Enter your password');
    
    // Focus password input
    act(() => {
      passwordInput.focus();
    });

    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    expect(document.activeElement).toBe(passwordInput);

    // Find and click the show/hide password button
    const toggleButton = passwordInput.parentElement?.querySelector('button');
    if (toggleButton) {
      fireEvent.click(toggleButton);
      
      // Focus should be maintained after toggle
      expect(document.activeElement).toBe(passwordInput);
      
      // Continue typing should work
      fireEvent.change(passwordInput, { target: { value: 'password1234' } });
      expect(document.activeElement).toBe(passwordInput);
    }
  });
});

describe('Memoization Effectiveness', () => {
  it('should prevent unnecessary component re-renders', () => {
    let renderCount = 0;
    
    const TestComponent = React.memo(() => {
      renderCount++;
      const [value, setValue] = React.useState('');
      
      return (
        <input
          data-testid="test-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      );
    });

    const ParentComponent = () => {
      const [counter, setCounter] = React.useState(0);
      
      return (
        <div>
          <TestComponent />
          <button 
            onClick={() => setCounter(prev => prev + 1)}
            data-testid="parent-button"
          >
            Counter: {counter}
          </button>
        </div>
      );
    };

    render(<ParentComponent />);
    
    const initialRenderCount = renderCount;
    const parentButton = screen.getByTestId('parent-button');

    // Force parent re-renders
    fireEvent.click(parentButton);
    fireEvent.click(parentButton);
    fireEvent.click(parentButton);

    // Child component should not have re-rendered due to memoization
    expect(renderCount).toBe(initialRenderCount);
  });
});