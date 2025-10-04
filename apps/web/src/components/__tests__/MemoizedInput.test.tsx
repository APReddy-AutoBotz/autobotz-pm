import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoizedInput, MemoizedTextArea, MemoizedSelect } from '../MemoizedInput';

describe('MemoizedInput Components', () => {
  describe('MemoizedInput', () => {
    it('should render input with correct props', () => {
      const mockOnChange = jest.fn();
      
      render(
        <MemoizedInput
          value="test value"
          onChange={mockOnChange}
          placeholder="Enter text"
          data-testid="memoized-input"
        />
      );

      const input = screen.getByTestId('memoized-input');
      expect(input).toBeInTheDocument();
      expect(input).toHaveValue('test value');
      expect(input).toHaveAttribute('placeholder', 'Enter text');
    });

    it('should call onChange with string value', () => {
      const mockOnChange = jest.fn();
      
      render(
        <MemoizedInput
          value=""
          onChange={mockOnChange}
          data-testid="memoized-input"
        />
      );

      const input = screen.getByTestId('memoized-input');
      
      fireEvent.change(input, { target: { value: 'new value' } });
      
      expect(mockOnChange).toHaveBeenCalledWith('new value');
    });

    it('should maintain focus during re-renders', () => {
      const TestComponent = () => {
        const [value, setValue] = React.useState('');
        const [, setCounter] = React.useState(0);

        return (
          <div>
            <MemoizedInput
              value={value}
              onChange={setValue}
              data-testid="memoized-input"
            />
            <button 
              onClick={() => setCounter(prev => prev + 1)}
              data-testid="rerender-button"
            >
              Force Re-render
            </button>
          </div>
        );
      };

      render(<TestComponent />);
      
      const input = screen.getByTestId('memoized-input');
      const button = screen.getByTestId('rerender-button');

      // Focus the input
      act(() => {
        input.focus();
      });

      expect(document.activeElement).toBe(input);

      // Force a re-render
      fireEvent.click(button);

      // Input should still be focused
      expect(document.activeElement).toBe(input);
    });

    it('should handle focus and blur events', () => {
      const mockOnFocus = jest.fn();
      const mockOnBlur = jest.fn();
      const mockOnChange = jest.fn();
      
      render(
        <MemoizedInput
          value=""
          onChange={mockOnChange}
          onFocus={mockOnFocus}
          onBlur={mockOnBlur}
          data-testid="memoized-input"
        />
      );

      const input = screen.getByTestId('memoized-input');
      
      fireEvent.focus(input);
      expect(mockOnFocus).toHaveBeenCalled();
      
      fireEvent.blur(input);
      expect(mockOnBlur).toHaveBeenCalled();
    });

    it('should expose ref methods', () => {
      const mockOnChange = jest.fn();
      const ref = React.createRef<any>();
      
      render(
        <MemoizedInput
          ref={ref}
          value=""
          onChange={mockOnChange}
          data-testid="memoized-input"
        />
      );

      expect(ref.current).toBeDefined();
      expect(typeof ref.current.focus).toBe('function');
      expect(typeof ref.current.blur).toBe('function');
      expect(typeof ref.current.getElement).toBe('function');
      
      const element = ref.current.getElement();
      expect(element).toBeInstanceOf(HTMLInputElement);
    });
  });

  describe('MemoizedTextArea', () => {
    it('should render textarea with correct props', () => {
      const mockOnChange = jest.fn();
      
      render(
        <MemoizedTextArea
          value="test value"
          onChange={mockOnChange}
          placeholder="Enter text"
          rows={4}
          data-testid="memoized-textarea"
        />
      );

      const textarea = screen.getByTestId('memoized-textarea');
      expect(textarea).toBeInTheDocument();
      expect(textarea).toHaveValue('test value');
      expect(textarea).toHaveAttribute('placeholder', 'Enter text');
      expect(textarea).toHaveAttribute('rows', '4');
    });

    it('should call onChange with string value', () => {
      const mockOnChange = jest.fn();
      
      render(
        <MemoizedTextArea
          value=""
          onChange={mockOnChange}
          data-testid="memoized-textarea"
        />
      );

      const textarea = screen.getByTestId('memoized-textarea');
      
      fireEvent.change(textarea, { target: { value: 'new value' } });
      
      expect(mockOnChange).toHaveBeenCalledWith('new value');
    });
  });

  describe('MemoizedSelect', () => {
    it('should render select with correct props', () => {
      const mockOnChange = jest.fn();
      
      render(
        <MemoizedSelect
          value="option1"
          onChange={mockOnChange}
          data-testid="memoized-select"
        >
          <option value="option1">Option 1</option>
          <option value="option2">Option 2</option>
        </MemoizedSelect>
      );

      const select = screen.getByTestId('memoized-select');
      expect(select).toBeInTheDocument();
      expect(select).toHaveValue('option1');
    });

    it('should call onChange with string value', () => {
      const mockOnChange = jest.fn();
      
      render(
        <MemoizedSelect
          value="option1"
          onChange={mockOnChange}
          data-testid="memoized-select"
        >
          <option value="option1">Option 1</option>
          <option value="option2">Option 2</option>
        </MemoizedSelect>
      );

      const select = screen.getByTestId('memoized-select');
      
      fireEvent.change(select, { target: { value: 'option2' } });
      
      expect(mockOnChange).toHaveBeenCalledWith('option2');
    });
  });

  describe('Component Memoization', () => {
    it('should prevent unnecessary re-renders', () => {
      let inputRenderCount = 0;
      
      const TestInput = React.memo(() => {
        inputRenderCount++;
        return (
          <MemoizedInput
            value="test"
            onChange={() => {}}
            data-testid="memoized-input"
          />
        );
      });

      const TestComponent = () => {
        const [counter, setCounter] = React.useState(0);
        
        return (
          <div>
            <TestInput />
            <button 
              onClick={() => setCounter(prev => prev + 1)}
              data-testid="rerender-button"
            >
              Counter: {counter}
            </button>
          </div>
        );
      };

      render(<TestComponent />);
      
      const initialRenderCount = inputRenderCount;
      const button = screen.getByTestId('rerender-button');

      // Force parent re-render
      fireEvent.click(button);
      fireEvent.click(button);

      // Input should not have re-rendered due to memoization
      expect(inputRenderCount).toBe(initialRenderCount);
    });
  });

  describe('Debug Mode', () => {
    it('should log debug information when enabled', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      const mockOnChange = jest.fn();
      
      render(
        <MemoizedInput
          value=""
          onChange={mockOnChange}
          debugMode={true}
          data-testid="memoized-input"
        />
      );

      const input = screen.getByTestId('memoized-input');
      
      fireEvent.change(input, { target: { value: 'test' } });
      fireEvent.focus(input);
      fireEvent.blur(input);
      
      expect(consoleSpy).toHaveBeenCalledWith('[MemoizedInput] Change event:', 'test');
      expect(consoleSpy).toHaveBeenCalledWith('[MemoizedInput] Focus gained');
      expect(consoleSpy).toHaveBeenCalledWith('[MemoizedInput] Focus lost');
      
      consoleSpy.mockRestore();
    });

    it('should not log when debug mode is disabled', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      const mockOnChange = jest.fn();
      
      render(
        <MemoizedInput
          value=""
          onChange={mockOnChange}
          debugMode={false}
          data-testid="memoized-input"
        />
      );

      const input = screen.getByTestId('memoized-input');
      
      fireEvent.change(input, { target: { value: 'test' } });
      fireEvent.focus(input);
      fireEvent.blur(input);
      
      expect(consoleSpy).not.toHaveBeenCalled();
      
      consoleSpy.mockRestore();
    });
  });
});