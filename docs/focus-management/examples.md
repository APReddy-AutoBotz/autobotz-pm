# Focus Management Implementation Examples

## Overview

This document provides practical code examples for implementing focus-safe components and patterns in the AutoBotZ PM platform.

## Basic Input Components

### StableFocusInput Usage

```typescript
import React, { useState, useCallback } from 'react';
import { StableFocusInput } from '@/components/StableFocusInput';

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});

  const handleEmailChange = useCallback((value: string) => {
    setEmail(value);
    // Clear error when user starts typing
    if (errors.email) {
      setErrors(prev => ({ ...prev, email: null }));
    }
  }, [errors.email]);

  const handlePasswordChange = useCallback((value: string) => {
    setPassword(value);
    if (errors.password) {
      setErrors(prev => ({ ...prev, password: null }));
    }
  }, [errors.password]);

  return (
    <form>
      <StableFocusInput
        value={email}
        onChange={handleEmailChange}
        placeholder="Email address"
        type="email"
        preventFocusLoss={true}
        error={errors.email}
      />
      
      <StableFocusInput
        value={password}
        onChange={handlePasswordChange}
        placeholder="Password"
        type="password"
        preventFocusLoss={true}
        error={errors.password}
      />
    </form>
  );
}
```

### Search Input with Debouncing

```typescript
import React, { useState, useCallback, useMemo } from 'react';
import { StableFocusInput } from '@/components/StableFocusInput';
import { useDebounce } from '@/hooks/useDebounce';

function SearchComponent() {
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  // Debounce search term to avoid excessive API calls
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  const searchConfig = useMemo(() => ({
    placeholder: "Search projects, tasks, or documents...",
    type: "search",
    preventFocusLoss: true
  }), []);

  const handleSearchChange = useCallback((value: string) => {
    setSearchTerm(value);
  }, []);

  // Perform search when debounced term changes
  React.useEffect(() => {
    if (debouncedSearchTerm) {
      setIsLoading(true);
      performSearch(debouncedSearchTerm)
        .then(setResults)
        .finally(() => setIsLoading(false));
    } else {
      setResults([]);
    }
  }, [debouncedSearchTerm]);

  return (
    <div className="search-container">
      <StableFocusInput
        value={searchTerm}
        onChange={handleSearchChange}
        {...searchConfig}
      />
      
      {isLoading && <div className="loading">Searching...</div>}
      
      <SearchResults results={results} />
    </div>
  );
}
```

## Form Components

### Dynamic Form with Focus Management

```typescript
import React, { useState, useCallback } from 'react';
import { StableFocusInput } from '@/components/StableFocusInput';
import { useFocusRestoration } from '@/hooks/useFocusRestoration';

interface FormField {
  id: string;
  type: 'text' | 'email' | 'number' | 'textarea';
  label: string;
  required: boolean;
  value: string;
}

function DynamicForm({ fields: initialFields }: { fields: FormField[] }) {
  const [fields, setFields] = useState(initialFields);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { trackFocus, restoreFocus } = useFocusRestoration();

  const updateField = useCallback((id: string, value: string) => {
    setFields(prev => prev.map(field => 
      field.id === id ? { ...field, value } : field
    ));
    
    // Clear field error when user starts typing
    if (errors[id]) {
      setErrors(prev => ({ ...prev, [id]: undefined }));
    }
  }, [errors]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Track current focus before validation
    trackFocus();
    
    try {
      const validationErrors = validateFields(fields);
      
      if (Object.keys(validationErrors).length > 0) {
        setErrors(validationErrors);
        // Restore focus to first error field
        const firstErrorField = Object.keys(validationErrors)[0];
        restoreFocus(firstErrorField);
        return;
      }
      
      await submitForm(fields);
      
    } catch (error) {
      console.error('Form submission error:', error);
    } finally {
      // Always restore focus
      restoreFocus();
    }
  }, [fields, trackFocus, restoreFocus]);

  return (
    <form onSubmit={handleSubmit}>
      {fields.map(field => (
        <div key={field.id} className="form-field">
          <label htmlFor={field.id}>{field.label}</label>
          
          {field.type === 'textarea' ? (
            <StableFocusInput
              id={field.id}
              value={field.value}
              onChange={(value) => updateField(field.id, value)}
              multiline={true}
              preventFocusLoss={true}
              error={errors[field.id]}
            />
          ) : (
            <StableFocusInput
              id={field.id}
              value={field.value}
              onChange={(value) => updateField(field.id, value)}
              type={field.type}
              preventFocusLoss={true}
              error={errors[field.id]}
            />
          )}
          
          {errors[field.id] && (
            <span className="error-message">{errors[field.id]}</span>
          )}
        </div>
      ))}
      
      <button type="submit">Submit</button>
    </form>
  );
}
```

### Multi-Step Form with Focus Preservation

```typescript
import React, { useState, useCallback } from 'react';
import { StableFocusInput } from '@/components/StableFocusInput';
import { useFocusRestoration } from '@/hooks/useFocusRestoration';

interface Step {
  id: string;
  title: string;
  fields: FormField[];
}

function MultiStepForm({ steps }: { steps: Step[] }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const { trackFocus, restoreFocus } = useFocusRestoration();

  const handleNext = useCallback(async () => {
    // Track focus before step change
    trackFocus();
    
    const currentStepData = steps[currentStep];
    const stepErrors = validateStep(currentStepData, formData);
    
    if (Object.keys(stepErrors).length === 0) {
      setCurrentStep(prev => Math.min(prev + 1, steps.length - 1));
      
      // Restore focus to first field of next step
      setTimeout(() => {
        const nextStepFirstField = steps[currentStep + 1]?.fields[0]?.id;
        if (nextStepFirstField) {
          restoreFocus(nextStepFirstField);
        }
      }, 100);
    } else {
      // Focus first error field
      const firstErrorField = Object.keys(stepErrors)[0];
      restoreFocus(firstErrorField);
    }
  }, [currentStep, steps, formData, trackFocus, restoreFocus]);

  const handlePrevious = useCallback(() => {
    setCurrentStep(prev => Math.max(prev - 1, 0));
  }, []);

  const updateFormData = useCallback((fieldId: string, value: string) => {
    setFormData(prev => ({ ...prev, [fieldId]: value }));
  }, []);

  const currentStepData = steps[currentStep];

  return (
    <div className="multi-step-form">
      <div className="step-indicator">
        Step {currentStep + 1} of {steps.length}: {currentStepData.title}
      </div>
      
      <div className="step-content">
        {currentStepData.fields.map(field => (
          <div key={field.id} className="form-field">
            <label htmlFor={field.id}>{field.label}</label>
            <StableFocusInput
              id={field.id}
              value={formData[field.id] || ''}
              onChange={(value) => updateFormData(field.id, value)}
              type={field.type}
              preventFocusLoss={true}
            />
          </div>
        ))}
      </div>
      
      <div className="step-navigation">
        {currentStep > 0 && (
          <button type="button" onClick={handlePrevious}>
            Previous
          </button>
        )}
        
        {currentStep < steps.length - 1 ? (
          <button type="button" onClick={handleNext}>
            Next
          </button>
        ) : (
          <button type="submit">
            Submit
          </button>
        )}
      </div>
    </div>
  );
}
```

## Advanced Patterns

### Conditional Rendering with Focus Preservation

```typescript
import React, { useState, useCallback, useRef } from 'react';
import { StableFocusInput } from '@/components/StableFocusInput';

function ConditionalForm() {
  const [formType, setFormType] = useState<'login' | 'register'>('login');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: ''
  });
  
  // Use refs to maintain focus across conditional renders
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const handleFormTypeChange = useCallback((newType: 'login' | 'register') => {
    // Store current focus
    const activeElement = document.activeElement as HTMLInputElement;
    const activeFieldName = activeElement?.name;
    
    setFormType(newType);
    
    // Restore focus after render
    setTimeout(() => {
      if (activeFieldName === 'email' && emailRef.current) {
        emailRef.current.focus();
      } else if (activeFieldName === 'password' && passwordRef.current) {
        passwordRef.current.focus();
      }
    }, 0);
  }, []);

  const updateField = useCallback((field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  }, []);

  return (
    <div className="conditional-form">
      <div className="form-type-selector">
        <button 
          onClick={() => handleFormTypeChange('login')}
          className={formType === 'login' ? 'active' : ''}
        >
          Login
        </button>
        <button 
          onClick={() => handleFormTypeChange('register')}
          className={formType === 'register' ? 'active' : ''}
        >
          Register
        </button>
      </div>
      
      <form>
        {/* Always render email field to maintain focus */}
        <StableFocusInput
          ref={emailRef}
          name="email"
          value={formData.email}
          onChange={(value) => updateField('email', value)}
          placeholder="Email address"
          type="email"
          preventFocusLoss={true}
        />
        
        <StableFocusInput
          ref={passwordRef}
          name="password"
          value={formData.password}
          onChange={(value) => updateField('password', value)}
          placeholder="Password"
          type="password"
          preventFocusLoss={true}
        />
        
        {/* Conditionally render additional fields for registration */}
        {formType === 'register' && (
          <>
            <StableFocusInput
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={(value) => updateField('confirmPassword', value)}
              placeholder="Confirm Password"
              type="password"
              preventFocusLoss={true}
            />
            
            <StableFocusInput
              name="firstName"
              value={formData.firstName}
              onChange={(value) => updateField('firstName', value)}
              placeholder="First Name"
              preventFocusLoss={true}
            />
            
            <StableFocusInput
              name="lastName"
              value={formData.lastName}
              onChange={(value) => updateField('lastName', value)}
              placeholder="Last Name"
              preventFocusLoss={true}
            />
          </>
        )}
        
        <button type="submit">
          {formType === 'login' ? 'Login' : 'Create Account'}
        </button>
      </form>
    </div>
  );
}
```

### Real-time Validation with Focus Management

```typescript
import React, { useState, useCallback, useEffect } from 'react';
import { StableFocusInput } from '@/components/StableFocusInput';
import { useDebounce } from '@/hooks/useDebounce';

function RealTimeValidationForm() {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: ''
  });
  
  const [validationState, setValidationState] = useState({
    username: { isValid: null, message: '', isChecking: false },
    email: { isValid: null, message: '', isChecking: false },
    password: { isValid: null, message: '', isChecking: false }
  });

  // Debounce values for validation
  const debouncedUsername = useDebounce(formData.username, 500);
  const debouncedEmail = useDebounce(formData.email, 500);
  const debouncedPassword = useDebounce(formData.password, 300);

  // Real-time username availability check
  useEffect(() => {
    if (debouncedUsername.length >= 3) {
      setValidationState(prev => ({
        ...prev,
        username: { ...prev.username, isChecking: true }
      }));
      
      checkUsernameAvailability(debouncedUsername)
        .then(isAvailable => {
          setValidationState(prev => ({
            ...prev,
            username: {
              isValid: isAvailable,
              message: isAvailable ? 'Username available' : 'Username taken',
              isChecking: false
            }
          }));
        });
    }
  }, [debouncedUsername]);

  // Real-time email validation
  useEffect(() => {
    if (debouncedEmail) {
      const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(debouncedEmail);
      setValidationState(prev => ({
        ...prev,
        email: {
          isValid: isValidEmail,
          message: isValidEmail ? 'Valid email' : 'Invalid email format',
          isChecking: false
        }
      }));
    }
  }, [debouncedEmail]);

  // Real-time password strength check
  useEffect(() => {
    if (debouncedPassword) {
      const strength = calculatePasswordStrength(debouncedPassword);
      setValidationState(prev => ({
        ...prev,
        password: {
          isValid: strength.score >= 3,
          message: strength.message,
          isChecking: false
        }
      }));
    }
  }, [debouncedPassword]);

  const updateField = useCallback((field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Reset validation state when user starts typing
    setValidationState(prev => ({
      ...prev,
      [field]: { ...prev[field], isValid: null, message: '' }
    }));
  }, []);

  const getFieldStatus = (field: string) => {
    const state = validationState[field];
    if (state.isChecking) return 'checking';
    if (state.isValid === true) return 'valid';
    if (state.isValid === false) return 'invalid';
    return 'neutral';
  };

  return (
    <form className="real-time-validation-form">
      <div className="form-field">
        <StableFocusInput
          value={formData.username}
          onChange={(value) => updateField('username', value)}
          placeholder="Username"
          preventFocusLoss={true}
          status={getFieldStatus('username')}
        />
        <div className={`validation-message ${getFieldStatus('username')}`}>
          {validationState.username.isChecking && 'Checking availability...'}
          {validationState.username.message}
        </div>
      </div>

      <div className="form-field">
        <StableFocusInput
          value={formData.email}
          onChange={(value) => updateField('email', value)}
          placeholder="Email address"
          type="email"
          preventFocusLoss={true}
          status={getFieldStatus('email')}
        />
        <div className={`validation-message ${getFieldStatus('email')}`}>
          {validationState.email.message}
        </div>
      </div>

      <div className="form-field">
        <StableFocusInput
          value={formData.password}
          onChange={(value) => updateField('password', value)}
          placeholder="Password"
          type="password"
          preventFocusLoss={true}
          status={getFieldStatus('password')}
        />
        <div className={`validation-message ${getFieldStatus('password')}`}>
          {validationState.password.message}
        </div>
      </div>

      <button 
        type="submit"
        disabled={!Object.values(validationState).every(state => state.isValid)}
      >
        Create Account
      </button>
    </form>
  );
}
```

## Testing Examples

### Focus Behavior Tests

```typescript
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StableFocusInput } from '@/components/StableFocusInput';

describe('StableFocusInput', () => {
  test('maintains focus during continuous typing', async () => {
    const user = userEvent.setup();
    const handleChange = jest.fn();
    
    render(
      <StableFocusInput
        value=""
        onChange={handleChange}
        preventFocusLoss={true}
      />
    );
    
    const input = screen.getByRole('textbox');
    
    // Focus the input
    await user.click(input);
    expect(input).toHaveFocus();
    
    // Type continuously
    const testText = 'Hello World';
    for (const char of testText) {
      await user.type(input, char);
      expect(input).toHaveFocus();
    }
    
    expect(handleChange).toHaveBeenCalledTimes(testText.length);
  });

  test('restores focus after component re-render', async () => {
    const user = userEvent.setup();
    let value = '';
    const handleChange = (newValue: string) => {
      value = newValue;
    };
    
    const { rerender } = render(
      <StableFocusInput
        value={value}
        onChange={handleChange}
        preventFocusLoss={true}
      />
    );
    
    const input = screen.getByRole('textbox');
    await user.click(input);
    
    // Trigger re-render
    rerender(
      <StableFocusInput
        value="new value"
        onChange={handleChange}
        preventFocusLoss={true}
      />
    );
    
    // Focus should be maintained
    expect(input).toHaveFocus();
  });

  test('handles keyboard navigation correctly', async () => {
    const user = userEvent.setup();
    
    render(
      <div>
        <StableFocusInput value="" onChange={() => {}} />
        <StableFocusInput value="" onChange={() => {}} />
        <button>Submit</button>
      </div>
    );
    
    const [input1, input2] = screen.getAllByRole('textbox');
    const button = screen.getByRole('button');
    
    // Start with first input
    await user.click(input1);
    expect(input1).toHaveFocus();
    
    // Tab to second input
    await user.tab();
    expect(input2).toHaveFocus();
    
    // Tab to button
    await user.tab();
    expect(button).toHaveFocus();
    
    // Shift+Tab back to second input
    await user.tab({ shift: true });
    expect(input2).toHaveFocus();
  });
});
```

### Form Integration Tests

```typescript
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginForm } from '@/components/LoginForm';

describe('LoginForm Focus Management', () => {
  test('maintains focus during form validation', async () => {
    const user = userEvent.setup();
    const mockSubmit = jest.fn();
    
    render(<LoginForm onSubmit={mockSubmit} />);
    
    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/password/i);
    const submitButton = screen.getByRole('button', { name: /login/i });
    
    // Enter invalid email
    await user.type(emailInput, 'invalid-email');
    await user.type(passwordInput, 'password');
    
    // Focus should be on password input
    expect(passwordInput).toHaveFocus();
    
    // Submit form (will trigger validation)
    await user.click(submitButton);
    
    // Wait for validation
    await waitFor(() => {
      expect(screen.getByText(/invalid email/i)).toBeInTheDocument();
    });
    
    // Focus should be restored to email input (first error)
    expect(emailInput).toHaveFocus();
  });

  test('preserves focus during async operations', async () => {
    const user = userEvent.setup();
    const mockSubmit = jest.fn().mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 100))
    );
    
    render(<LoginForm onSubmit={mockSubmit} />);
    
    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/password/i);
    
    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'password');
    
    // Focus should be on password input
    expect(passwordInput).toHaveFocus();
    
    // Submit form
    await user.click(screen.getByRole('button', { name: /login/i }));
    
    // Focus should be maintained during async operation
    expect(passwordInput).toHaveFocus();
    
    // Wait for async operation to complete
    await waitFor(() => {
      expect(mockSubmit).toHaveBeenCalled();
    });
    
    // Focus should still be maintained
    expect(passwordInput).toHaveFocus();
  });
});
```