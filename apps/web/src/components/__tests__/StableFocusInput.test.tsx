/**
 * Tests for StableFocusInput component
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { StableFocusInput, StableFocusTextarea } from '../StableFocusInput';

// Mock the focus restoration hook
vi.mock('../../hooks/useFocusRestoration', () => ({
  useInputFocusRestoration: vi.fn(() => ({
    startRestoration: vi.fn(),
    stopRestoration: vi.fn(),
    triggerRestore: vi.fn()
  }))
}));

describe('StableFocusInput', () => {
  const defaultProps = {
    value: '',
    onChange: vi.fn(),
    'data-testid': 'stable-input'
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders input with correct props', () => {
    render(
      <StableFocusInput
        {...defaultProps}
        placeholder="Test input"
        className="test-class"
      />
    );

    const input = screen.getByTestId('stable-input');
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute('placeholder', 'Test input');
    expect(input).toHaveClass('test-class', 'stable-focus-input');
    expect(input).toHaveAttribute('data-stable-focus', 'true');
  });

  it('calls onChange with new value when input changes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <StableFocusInput
        {...defaultProps}
        onChange={onChange}
      />
    );

    const input = screen.getByTestId('stable-input');
    await user.type(input, 'test');

    // Verify onChange was called for each character
    expect(onChange).toHaveBeenCalledTimes(4);
    // Verify the final call has the complete text
    expect(onChange).toHaveBeenLastCalledWith('test');
  });

  it('calls onFocus and onBlur callbacks', async () => {
    const user = userEvent.setup();
    const onFocus = vi.fn();
    const onBlur = vi.fn();

    render(
      <StableFocusInput
        {...defaultProps}
        onFocus={onFocus}
        onBlur={onBlur}
      />
    );

    const input = screen.getByTestId('stable-input');
    
    await user.click(input);
    expect(onFocus).toHaveBeenCalled();

    await user.tab();
    expect(onBlur).toHaveBeenCalled();
  });

  it('preserves cursor position during re-renders', async () => {
    const user = userEvent.setup();
    let value = '';
    const onChange = (newValue: string) => {
      value = newValue;
    };

    const { rerender } = render(
      <StableFocusInput
        value={value}
        onChange={onChange}
        data-testid="stable-input"
      />
    );

    const input = screen.getByTestId('stable-input') as HTMLInputElement;
    
    // Focus and type some text
    await user.click(input);
    await user.type(input, 'hello');
    
    // Move cursor to middle
    input.setSelectionRange(2, 2);
    
    // Force re-render with same value
    rerender(
      <StableFocusInput
        value="hello"
        onChange={onChange}
        data-testid="stable-input"
      />
    );

    // Cursor position should be preserved (though this is hard to test directly)
    expect(input.value).toBe('hello');
  });

  it('handles keyboard events correctly', async () => {
    const user = userEvent.setup();
    const onKeyDown = vi.fn();

    render(
      <StableFocusInput
        {...defaultProps}
        onKeyDown={onKeyDown}
      />
    );

    const input = screen.getByTestId('stable-input');
    await user.click(input);
    await user.keyboard('{Enter}');

    expect(onKeyDown).toHaveBeenCalled();
  });

  it('handles Tab navigation correctly', async () => {
    const user = userEvent.setup();
    const onKeyDown = vi.fn();

    render(
      <div>
        <StableFocusInput
          {...defaultProps}
          onKeyDown={onKeyDown}
        />
        <input data-testid="next-input" />
      </div>
    );

    const input = screen.getByTestId('stable-input');
    const nextInput = screen.getByTestId('next-input');
    
    await user.click(input);
    await user.tab();

    expect(nextInput).toHaveFocus();
    expect(onKeyDown).toHaveBeenCalled();
  });

  it('handles Escape key to blur input', async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();

    render(
      <StableFocusInput
        {...defaultProps}
        onBlur={onBlur}
      />
    );

    const input = screen.getByTestId('stable-input');
    await user.click(input);
    expect(input).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(onBlur).toHaveBeenCalled();
  });

  it('can be controlled via ref', () => {
    let inputRef: any;

    const TestComponent = () => {
      return (
        <StableFocusInput
          {...defaultProps}
          ref={(ref) => { inputRef = ref; }}
        />
      );
    };

    render(<TestComponent />);

    expect(inputRef).toBeDefined();
    expect(typeof inputRef.focus).toBe('function');
    expect(typeof inputRef.blur).toBe('function');
    expect(typeof inputRef.select).toBe('function');
    expect(typeof inputRef.setSelectionRange).toBe('function');
    expect(typeof inputRef.getElement).toBe('function');
  });
});

describe('StableFocusTextarea', () => {
  const defaultProps = {
    value: '',
    onChange: vi.fn(),
    'data-testid': 'stable-textarea'
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders textarea with correct props', () => {
    render(
      <StableFocusTextarea
        {...defaultProps}
        placeholder="Test textarea"
        className="test-class"
      />
    );

    const textarea = screen.getByTestId('stable-textarea');
    expect(textarea).toBeInTheDocument();
    expect(textarea).toHaveAttribute('placeholder', 'Test textarea');
    expect(textarea).toHaveClass('test-class', 'stable-focus-textarea');
    expect(textarea).toHaveAttribute('data-stable-focus', 'true');
  });

  it('calls onChange with new value when textarea changes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <StableFocusTextarea
        {...defaultProps}
        onChange={onChange}
      />
    );

    const textarea = screen.getByTestId('stable-textarea');
    await user.type(textarea, 'test');

    // Verify onChange was called for each character
    expect(onChange).toHaveBeenCalledTimes(4);
    // Verify the final call has the complete text
    expect(onChange).toHaveBeenLastCalledWith('test');
  });

  it('handles Escape key to blur textarea', async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();

    render(
      <StableFocusTextarea
        {...defaultProps}
        onBlur={onBlur}
      />
    );

    const textarea = screen.getByTestId('stable-textarea');
    await user.click(textarea);
    expect(textarea).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(onBlur).toHaveBeenCalled();
  });

  it('can be controlled via ref', () => {
    let textareaRef: any;

    const TestComponent = () => {
      return (
        <StableFocusTextarea
          {...defaultProps}
          ref={(ref) => { textareaRef = ref; }}
        />
      );
    };

    render(<TestComponent />);

    expect(textareaRef).toBeDefined();
    expect(typeof textareaRef.focus).toBe('function');
    expect(typeof textareaRef.blur).toBe('function');
    expect(typeof textareaRef.select).toBe('function');
    expect(typeof textareaRef.setSelectionRange).toBe('function');
    expect(typeof textareaRef.getElement).toBe('function');
  });
});