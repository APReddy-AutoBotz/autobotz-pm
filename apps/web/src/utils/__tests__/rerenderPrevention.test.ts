import { renderHook, act } from '@testing-library/react';
import { useMemoizedForm, useMemoizedState, useMemoizedCallback } from '../../hooks/useMemoizedForm';

describe('Re-render Prevention Utilities', () => {
  describe('useMemoizedForm', () => {
    it('should provide stable form handlers', () => {
      const initialState = { name: '', email: '' };
      const { result } = renderHook(() => useMemoizedForm(initialState));

      const firstHandlers = {
        updateField: result.current.updateField,
        updateFields: result.current.updateFields,
        resetForm: result.current.resetForm,
        createChangeHandler: result.current.createChangeHandler,
      };

      // Re-render the hook
      act(() => {
        result.current.updateField('name')('John');
      });

      const secondHandlers = {
        updateField: result.current.updateField,
        updateFields: result.current.updateFields,
        resetForm: result.current.resetForm,
        createChangeHandler: result.current.createChangeHandler,
      };

      // Handlers should be the same reference (memoized)
      expect(firstHandlers.updateField).toBe(secondHandlers.updateField);
      expect(firstHandlers.updateFields).toBe(secondHandlers.updateFields);
      expect(firstHandlers.resetForm).toBe(secondHandlers.resetForm);
      expect(firstHandlers.createChangeHandler).toBe(secondHandlers.createChangeHandler);
    });

    it('should update form state correctly', () => {
      const initialState = { name: '', email: '' };
      const { result } = renderHook(() => useMemoizedForm(initialState));

      act(() => {
        result.current.updateField('name')('John');
      });

      expect(result.current.formState.name).toBe('John');
      expect(result.current.formState.email).toBe('');

      act(() => {
        result.current.updateFields({ email: 'john@example.com' });
      });

      expect(result.current.formState.name).toBe('John');
      expect(result.current.formState.email).toBe('john@example.com');
    });

    it('should handle change events correctly', () => {
      const initialState = { name: '', email: '' };
      const { result } = renderHook(() => useMemoizedForm(initialState));

      const mockEvent = {
        target: { value: 'John Doe', type: 'text' }
      } as React.ChangeEvent<HTMLInputElement>;

      act(() => {
        result.current.createChangeHandler('name')(mockEvent);
      });

      expect(result.current.formState.name).toBe('John Doe');
    });

    it('should handle checkbox events correctly', () => {
      const initialState = { isActive: false };
      const { result } = renderHook(() => useMemoizedForm(initialState));

      const mockEvent = {
        target: { checked: true, type: 'checkbox' }
      } as React.ChangeEvent<HTMLInputElement>;

      act(() => {
        result.current.createChangeHandler('isActive')(mockEvent);
      });

      expect(result.current.formState.isActive).toBe(true);
    });

    it('should reset form correctly', () => {
      const initialState = { name: '', email: '' };
      const { result } = renderHook(() => useMemoizedForm(initialState));

      act(() => {
        result.current.updateField('name')('John');
        result.current.updateField('email')('john@example.com');
      });

      expect(result.current.formState.name).toBe('John');
      expect(result.current.formState.email).toBe('john@example.com');

      act(() => {
        result.current.resetForm();
      });

      expect(result.current.formState.name).toBe('');
      expect(result.current.formState.email).toBe('');
    });
  });

  describe('useMemoizedState', () => {
    it('should provide stable setter function', () => {
      const { result } = renderHook(() => useMemoizedState('initial'));

      const firstSetter = result.current[1];

      act(() => {
        result.current[1]('updated');
      });

      const secondSetter = result.current[1];

      // Setter should be the same reference (memoized)
      expect(firstSetter).toBe(secondSetter);
    });

    it('should update state correctly', () => {
      const { result } = renderHook(() => useMemoizedState('initial'));

      expect(result.current[0]).toBe('initial');

      act(() => {
        result.current[1]('updated');
      });

      expect(result.current[0]).toBe('updated');
    });

    it('should handle function updates correctly', () => {
      const { result } = renderHook(() => useMemoizedState(0));

      act(() => {
        result.current[1](prev => prev + 1);
      });

      expect(result.current[0]).toBe(1);
    });
  });

  describe('useMemoizedCallback', () => {
    it('should provide stable callback with same dependencies', () => {
      const dep = 'test';
      const { result, rerender } = renderHook(() => 
        useMemoizedCallback(() => dep, [dep])
      );

      const firstCallback = result.current;

      // Re-render with same dependency
      rerender();

      const secondCallback = result.current;

      // Callback should be the same reference
      expect(firstCallback).toBe(secondCallback);
    });

    it('should update callback when dependencies change', () => {
      let dep = 'test';
      const { result, rerender } = renderHook(() => 
        useMemoizedCallback(() => dep, [dep])
      );

      const firstCallback = result.current;
      expect(firstCallback()).toBe('test');

      // Change dependency
      dep = 'updated';
      rerender();

      const secondCallback = result.current;

      // Callback should be different reference
      expect(firstCallback).not.toBe(secondCallback);
      expect(secondCallback()).toBe('updated');
    });
  });
});

describe('Re-render Prevention Integration', () => {
  it('should prevent unnecessary re-renders in form scenarios', () => {
    let renderCount = 0;
    
    const { result } = renderHook(() => {
      renderCount++;
      return useMemoizedForm({ email: '', password: '' });
    });

    const initialRenderCount = renderCount;

    // Multiple state updates should not cause additional re-renders
    // due to memoized handlers
    act(() => {
      const emailHandler = result.current.updateField('email');
      const passwordHandler = result.current.updateField('password');
      
      emailHandler('test@example.com');
      passwordHandler('password123');
    });

    // Should have re-rendered for state changes, but handlers remain stable
    expect(renderCount).toBeGreaterThan(initialRenderCount);
    
    // Get handlers again - they should be the same references
    const emailHandler1 = result.current.updateField('email');
    const emailHandler2 = result.current.updateField('email');
    
    expect(emailHandler1).toBe(emailHandler2);
  });
});