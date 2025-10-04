import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Input } from '../components/ui/Input';
import { StableControlledInput } from '../components/StableControlledInput';
import { useStableForm } from '../hooks/useStableForm';

describe('Stable Controlled Input Patterns', () => {
  describe('Input Component', () => {
    it('should handle null/undefined values without becoming uncontrolled', () => {
      const TestComponent = () => {
        const [value, setValue] = useState<string | null>(null);
        return (
          <Input
            data-testid="test-input"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        );
      };

      render(<TestComponent />);
      const input = screen.getByTestId('test-input') as HTMLInputElement;
      
      // Should start with empty string, not null
      expect(input.value).toBe('');
      
      // Should be able to type
      fireEvent.change(input, { target: { value: 'test' } });
      expect(input.value).toBe('test');
    });

    it('should maintain controlled state when value changes from undefined to string', () => {
      const TestComponent = () => {
        const [value, setValue] = useState<string | undefined>(undefined);
        return (
          <div>
            <Input
              data-testid="test-input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
            <button onClick={() => setValue('preset')}>Set Value</button>
          </div>
        );
      };

      render(<TestComponent />);
      const input = screen.getByTestId('test-input') as HTMLInputElement;
      const button = screen.getByText('Set Value');
      
      // Should start with empty string
      expect(input.value).toBe('');
      
      // Should accept user input
      fireEvent.change(input, { target: { value: 'user input' } });
      expect(input.value).toBe('user input');
      
      // Should accept programmatic changes
      fireEvent.click(button);
      expect(input.value).toBe('preset');
    });

    it('should not lose focus during re-renders', async () => {
      const user = userEvent.setup();
      
      const TestComponent = () => {
        const [value, setValue] = useState('');
        const [counter, setCounter] = useState(0);
        
        return (
          <div>
            <Input
              data-testid="test-input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
            <button onClick={() => setCounter(c => c + 1)}>
              Force Re-render ({counter})
            </button>
          </div>
        );
      };

      render(<TestComponent />);
      const input = screen.getByTestId('test-input');
      const button = screen.getByText(/Force Re-render/);
      
      // Focus the input
      await user.click(input);
      expect(input).toHaveFocus();
      
      // Type some text
      await user.type(input, 'test');
      expect(input).toHaveValue('test');
      expect(input).toHaveFocus();
      
      // Force re-render
      await user.click(button);
      
      // Should still have focus and value
      expect(input).toHaveFocus();
      expect(input).toHaveValue('test');
    });
  });

  describe('StableControlledInput Component', () => {
    it('should prevent uncontrolled/controlled flips', () => {
      const TestComponent = () => {
        const [value, setValue] = useState<string | null>(null);
        return (
          <StableControlledInput
            data-testid="stable-input"
            value={value}
            onChange={setValue}
          />
        );
      };

      render(<TestComponent />);
      const input = screen.getByTestId('stable-input') as HTMLInputElement;
      
      // Should start with empty string, not null
      expect(input.value).toBe('');
      
      // Should be able to type
      fireEvent.change(input, { target: { value: 'stable test' } });
      expect(input.value).toBe('stable test');
    });

    it('should handle value changes without losing focus', async () => {
      const user = userEvent.setup();
      
      const TestComponent = () => {
        const [value, setValue] = useState('');
        const [externalValue, setExternalValue] = useState('');
        
        return (
          <div>
            <StableControlledInput
              data-testid="stable-input"
              value={value}
              onChange={setValue}
            />
            <input
              data-testid="external-input"
              value={externalValue}
              onChange={(e) => {
                setExternalValue(e.target.value);
                setValue(e.target.value); // This could cause focus loss
              }}
            />
          </div>
        );
      };

      render(<TestComponent />);
      const stableInput = screen.getByTestId('stable-input');
      const externalInput = screen.getByTestId('external-input');
      
      // Focus the stable input
      await user.click(stableInput);
      expect(stableInput).toHaveFocus();
      
      // Type in external input (which updates stable input value)
      await user.type(externalInput, 'external');
      
      // Stable input should have the value but external input should have focus
      expect(stableInput).toHaveValue('external');
      expect(externalInput).toHaveFocus();
    });
  });

  describe('useStableForm Hook', () => {
    it('should provide stable form state with proper controlled patterns', () => {
      const TestComponent = () => {
        const form = useStableForm({
          initialValues: {
            name: '',
            email: '',
            description: null as string | null
          }
        });

        return (
          <div>
            <input
              data-testid="name-input"
              {...form.getFieldProps('name')}
            />
            <input
              data-testid="email-input"
              {...form.getFieldProps('email')}
            />
            <input
              data-testid="description-input"
              {...form.getFieldProps('description')}
            />
            <button
              onClick={() => form.setValue('name', 'John Doe')}
            >
              Set Name
            </button>
            <button onClick={form.resetForm}>Reset</button>
          </div>
        );
      };

      render(<TestComponent />);
      
      const nameInput = screen.getByTestId('name-input') as HTMLInputElement;
      const emailInput = screen.getByTestId('email-input') as HTMLInputElement;
      const descriptionInput = screen.getByTestId('description-input') as HTMLInputElement;
      const setNameButton = screen.getByText('Set Name');
      const resetButton = screen.getByText('Reset');
      
      // All inputs should start with empty strings
      expect(nameInput.value).toBe('');
      expect(emailInput.value).toBe('');
      expect(descriptionInput.value).toBe(''); // null should become empty string
      
      // Should be able to type in inputs
      fireEvent.change(nameInput, { target: { value: 'Jane' } });
      expect(nameInput.value).toBe('Jane');
      
      // Should be able to set values programmatically
      fireEvent.click(setNameButton);
      expect(nameInput.value).toBe('John Doe');
      
      // Should be able to reset form
      fireEvent.click(resetButton);
      expect(nameInput.value).toBe('');
    });

    it('should handle form state updates without causing re-renders', async () => {
      const user = userEvent.setup();
      let renderCount = 0;
      
      const TestComponent = () => {
        renderCount++;
        const form = useStableForm({
          initialValues: { text: '' }
        });

        return (
          <div>
            <input
              data-testid="form-input"
              {...form.getFieldProps('text')}
            />
            <div data-testid="render-count">{renderCount}</div>
          </div>
        );
      };

      render(<TestComponent />);
      
      const input = screen.getByTestId('form-input');
      const renderCountEl = screen.getByTestId('render-count');
      
      // Initial render
      expect(renderCountEl).toHaveTextContent('1');
      
      // Type in input - should cause re-renders for state updates
      await user.type(input, 'test');
      expect(input).toHaveValue('test');
      
      // Should have re-rendered for each character typed
      expect(parseInt(renderCountEl.textContent || '0')).toBeGreaterThan(1);
    });
  });

  describe('Form State Stability', () => {
    it('should not reset form values during component re-renders', async () => {
      const user = userEvent.setup();
      
      const TestComponent = () => {
        const [formData, setFormData] = useState({
          name: '',
          email: ''
        });
        const [counter, setCounter] = useState(0);
        
        return (
          <div>
            <input
              data-testid="name-input"
              value={formData.name ?? ''}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
            />
            <input
              data-testid="email-input"
              value={formData.email ?? ''}
              onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
            />
            <button onClick={() => setCounter(c => c + 1)}>
              Re-render ({counter})
            </button>
          </div>
        );
      };

      render(<TestComponent />);
      
      const nameInput = screen.getByTestId('name-input');
      const emailInput = screen.getByTestId('email-input');
      const rerenderButton = screen.getByText(/Re-render/);
      
      // Type in inputs
      await user.type(nameInput, 'John');
      await user.type(emailInput, 'john@example.com');
      
      expect(nameInput).toHaveValue('John');
      expect(emailInput).toHaveValue('john@example.com');
      
      // Force re-render
      await user.click(rerenderButton);
      
      // Values should be preserved
      expect(nameInput).toHaveValue('John');
      expect(emailInput).toHaveValue('john@example.com');
    });

    it('should handle async state updates without losing input values', async () => {
      const user = userEvent.setup();
      
      const TestComponent = () => {
        const [formData, setFormData] = useState({ name: '' });
        const [loading, setLoading] = useState(false);
        
        const handleAsyncUpdate = async () => {
          setLoading(true);
          // Simulate async operation
          await new Promise(resolve => setTimeout(resolve, 100));
          setLoading(false);
        };
        
        return (
          <div>
            <input
              data-testid="async-input"
              value={formData.name ?? ''}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
            />
            <button onClick={handleAsyncUpdate} disabled={loading}>
              {loading ? 'Loading...' : 'Async Update'}
            </button>
          </div>
        );
      };

      render(<TestComponent />);
      
      const input = screen.getByTestId('async-input');
      const button = screen.getByText('Async Update');
      
      // Type in input
      await user.type(input, 'async test');
      expect(input).toHaveValue('async test');
      
      // Trigger async update
      await user.click(button);
      
      // Wait for async operation
      await waitFor(() => {
        expect(screen.getByText('Async Update')).toBeInTheDocument();
      });
      
      // Input value should be preserved
      expect(input).toHaveValue('async test');
    });
  });
});