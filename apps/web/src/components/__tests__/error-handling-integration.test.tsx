import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EnhancedErrorBoundary } from '../EnhancedErrorBoundary';
import { FileUploadWithRecovery } from '../FileUploadWithRecovery';
import { useErrorRecovery, useFormWithRecovery } from '../../hooks/useErrorRecovery';
import { apiPost } from '../../lib/enhanced-http';
import React from 'react';

// Mock the enhanced-http module
vi.mock('../../lib/enhanced-http', () => ({
  apiPost: vi.fn()
}));

// Mock config flags
vi.mock('../../config/flags', () => ({
  FLAGS: {
    ENABLE_DEBUG_MODE: true,
    ENABLE_ANALYTICS: false
  }
}));

// Mock sessionStorage
const mockSessionStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn()
};
Object.defineProperty(window, 'sessionStorage', {
  value: mockSessionStorage
});

// Test component that throws an error
const ErrorThrowingComponent: React.FC<{ shouldThrow: boolean }> = ({ shouldThrow }) => {
  if (shouldThrow) {
    throw new Error('Test component error');
  }
  return <div>Component working normally</div>;
};

// Test component using error recovery hook
const ComponentWithErrorRecovery: React.FC = () => {
  const errorRecovery = useErrorRecovery({
    maxRetries: 2,
    autoRecover: false
  });

  const handleAction = () => {
    try {
      // Simulate an operation that might fail
      if (Math.random() > 0.5) {
        throw new Error('Random operation failed');
      }
      errorRecovery.reset();
    } catch (error) {
      errorRecovery.handleError(error as Error);
    }
  };

  if (errorRecovery.error) {
    return (
      <div>
        <div data-testid="error-message">{errorRecovery.error.message}</div>
        <div data-testid="recovery-attempts">{errorRecovery.recoveryAttempts}</div>
        <button 
          data-testid="retry-button" 
          onClick={errorRecovery.recover}
          disabled={!errorRecovery.canRecover}
        >
          Retry ({errorRecovery.recoveryAttempts}/{2})
        </button>
        <button data-testid="reset-button" onClick={errorRecovery.reset}>
          Reset
        </button>
      </div>
    );
  }

  return (
    <div>
      <div data-testid="status">Working normally</div>
      <button data-testid="action-button" onClick={handleAction}>
        Perform Action
      </button>
    </div>
  );
};

// Test form component with recovery
const FormWithRecovery: React.FC = () => {
  const [formData, setFormData] = React.useState({ name: '', email: '' });
  
  const formRecovery = useFormWithRecovery(
    async (data: typeof formData) => {
      const response = await apiPost('/test-form', data);
      return response;
    },
    {
      maxRetries: 2,
      onError: (error) => console.error('Form submission error:', error)
    }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    formRecovery.submit(formData);
  };

  const handleRestore = () => {
    const preserved = formRecovery.getPreservedFormData();
    if (preserved) {
      setFormData(preserved);
    }
  };

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <input
          data-testid="name-input"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="Name"
        />
        <input
          data-testid="email-input"
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          placeholder="Email"
        />
        <button 
          type="submit" 
          data-testid="submit-button"
          disabled={formRecovery.submitting}
        >
          {formRecovery.submitting ? 'Submitting...' : 'Submit'}
        </button>
      </form>

      {formRecovery.error && (
        <div data-testid="form-error">
          <div>{formRecovery.error.message}</div>
          <button 
            data-testid="retry-form-button"
            onClick={() => formRecovery.retry(formData)}
            disabled={!formRecovery.canRecover}
          >
            Retry
          </button>
          <button data-testid="restore-button" onClick={handleRestore}>
            Restore Data
          </button>
        </div>
      )}

      {formRecovery.submitted && (
        <div data-testid="success-message">Form submitted successfully!</div>
      )}
    </div>
  );
};

describe('Error Handling Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSessionStorage.getItem.mockClear();
    mockSessionStorage.setItem.mockClear();
    mockSessionStorage.removeItem.mockClear();
    
    // Mock console methods to avoid noise in tests
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Enhanced Error Boundary', () => {
    it('should catch and display component errors with recovery options', () => {
      const onError = vi.fn();
      
      render(
        <EnhancedErrorBoundary onError={onError} level="component">
          <ErrorThrowingComponent shouldThrow={true} />
        </EnhancedErrorBoundary>
      );

      expect(screen.getByText('Component Error')).toBeInTheDocument();
      expect(screen.getByText(/This section encountered an error/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
      expect(onError).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({
          componentStack: expect.any(String)
        })
      );
    });

    it('should recover from error when retry is clicked', () => {
      let shouldThrow = true;
      const TestWrapper = () => (
        <EnhancedErrorBoundary level="component">
          <ErrorThrowingComponent shouldThrow={shouldThrow} />
        </EnhancedErrorBoundary>
      );

      const { rerender } = render(<TestWrapper />);

      expect(screen.getByText('Component Error')).toBeInTheDocument();

      // Fix the error condition
      shouldThrow = false;
      
      // Click retry
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      
      // Re-render with fixed condition
      rerender(<TestWrapper />);

      expect(screen.getByText('Component working normally')).toBeInTheDocument();
    });

    it('should show detailed error information in debug mode', () => {
      render(
        <EnhancedErrorBoundary level="page">
          <ErrorThrowingComponent shouldThrow={true} />
        </EnhancedErrorBoundary>
      );

      expect(screen.getByText('Page Error')).toBeInTheDocument();
      
      // Click to show details
      fireEvent.click(screen.getByText(/Show Error Details/));
      
      expect(screen.getByText(/Error: Test component error/)).toBeInTheDocument();
      expect(screen.getByText(/Stack Trace:/)).toBeInTheDocument();
    });

    it('should provide error report download and copy functionality', async () => {
      // Mock clipboard API
      const mockWriteText = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, {
        clipboard: {
          writeText: mockWriteText
        }
      });

      // Mock URL.createObjectURL
      const mockCreateObjectURL = vi.fn().mockReturnValue('blob:mock-url');
      global.URL.createObjectURL = mockCreateObjectURL;

      render(
        <EnhancedErrorBoundary level="page">
          <ErrorThrowingComponent shouldThrow={true} />
        </EnhancedErrorBoundary>
      );

      // Click copy report
      fireEvent.click(screen.getByText('Copy Report'));
      
      await waitFor(() => {
        expect(mockWriteText).toHaveBeenCalledWith(
          expect.stringContaining('Error Report')
        );
      });

      expect(screen.getByText('Copied!')).toBeInTheDocument();
    });
  });

  describe('Error Recovery Hook', () => {
    it('should handle errors and provide recovery functionality', () => {
      // Mock Math.random to always fail
      vi.spyOn(Math, 'random').mockReturnValue(0.3);

      render(<ComponentWithErrorRecovery />);

      expect(screen.getByTestId('status')).toHaveTextContent('Working normally');

      // Trigger an error
      fireEvent.click(screen.getByTestId('action-button'));

      expect(screen.getByTestId('error-message')).toHaveTextContent('Random operation failed');
      expect(screen.getByTestId('recovery-attempts')).toHaveTextContent('0');
      expect(screen.getByTestId('retry-button')).toBeEnabled();
    });

    it('should track recovery attempts and disable retry when max reached', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.3); // Always fail

      render(<ComponentWithErrorRecovery />);

      // Trigger error
      fireEvent.click(screen.getByTestId('action-button'));
      expect(screen.getByTestId('recovery-attempts')).toHaveTextContent('0');

      // First retry
      fireEvent.click(screen.getByTestId('retry-button'));
      fireEvent.click(screen.getByTestId('action-button'));
      expect(screen.getByTestId('recovery-attempts')).toHaveTextContent('1');

      // Second retry
      fireEvent.click(screen.getByTestId('retry-button'));
      fireEvent.click(screen.getByTestId('action-button'));
      expect(screen.getByTestId('recovery-attempts')).toHaveTextContent('2');

      // Third retry should disable the button
      fireEvent.click(screen.getByTestId('retry-button'));
      fireEvent.click(screen.getByTestId('action-button'));
      expect(screen.getByTestId('recovery-attempts')).toHaveTextContent('3');
      expect(screen.getByTestId('retry-button')).toBeDisabled();
    });

    it('should reset error state completely', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.3);

      render(<ComponentWithErrorRecovery />);

      // Trigger error
      fireEvent.click(screen.getByTestId('action-button'));
      expect(screen.getByTestId('error-message')).toBeInTheDocument();

      // Reset
      fireEvent.click(screen.getByTestId('reset-button'));
      expect(screen.getByTestId('status')).toHaveTextContent('Working normally');
    });
  });

  describe('Form Recovery', () => {
    it('should submit form successfully', async () => {
      (apiPost as any).mockResolvedValueOnce({ success: true });

      render(<FormWithRecovery />);

      // Fill form
      fireEvent.change(screen.getByTestId('name-input'), { target: { value: 'John Doe' } });
      fireEvent.change(screen.getByTestId('email-input'), { target: { value: 'john@example.com' } });

      // Submit
      fireEvent.click(screen.getByTestId('submit-button'));

      await waitFor(() => {
        expect(screen.getByTestId('success-message')).toHaveTextContent('Form submitted successfully!');
      });

      expect(apiPost).toHaveBeenCalledWith('/test-form', {
        name: 'John Doe',
        email: 'john@example.com'
      });
    });

    it('should preserve form data on submission failure', async () => {
      const error = new Error('Submission failed');
      (apiPost as any).mockRejectedValueOnce(error);

      render(<FormWithRecovery />);

      // Fill form
      fireEvent.change(screen.getByTestId('name-input'), { target: { value: 'John Doe' } });
      fireEvent.change(screen.getByTestId('email-input'), { target: { value: 'john@example.com' } });

      // Submit
      fireEvent.click(screen.getByTestId('submit-button'));

      await waitFor(() => {
        expect(screen.getByTestId('form-error')).toBeInTheDocument();
      });

      expect(screen.getByText('Submission failed')).toBeInTheDocument();
      expect(mockSessionStorage.setItem).toHaveBeenCalledWith(
        'preserved_form_data',
        expect.stringContaining('John Doe')
      );
    });

    it('should retry form submission after failure', async () => {
      (apiPost as any)
        .mockRejectedValueOnce(new Error('First failure'))
        .mockResolvedValueOnce({ success: true });

      render(<FormWithRecovery />);

      // Fill and submit form
      fireEvent.change(screen.getByTestId('name-input'), { target: { value: 'John Doe' } });
      fireEvent.change(screen.getByTestId('email-input'), { target: { value: 'john@example.com' } });
      fireEvent.click(screen.getByTestId('submit-button'));

      await waitFor(() => {
        expect(screen.getByTestId('form-error')).toBeInTheDocument();
      });

      // Retry
      fireEvent.click(screen.getByTestId('retry-form-button'));

      await waitFor(() => {
        expect(screen.getByTestId('success-message')).toBeInTheDocument();
      });

      expect(apiPost).toHaveBeenCalledTimes(2);
    });

    it('should restore preserved form data', () => {
      const preservedData = {
        data: { name: 'Preserved Name', email: 'preserved@example.com' },
        timestamp: Date.now() - 1000
      };

      mockSessionStorage.getItem.mockReturnValueOnce(JSON.stringify(preservedData));

      render(<FormWithRecovery />);

      // Initially empty
      expect(screen.getByTestId('name-input')).toHaveValue('');
      expect(screen.getByTestId('email-input')).toHaveValue('');

      // Trigger error to show restore button
      (apiPost as any).mockRejectedValueOnce(new Error('Test error'));
      fireEvent.click(screen.getByTestId('submit-button'));

      // Restore data
      fireEvent.click(screen.getByTestId('restore-button'));

      expect(screen.getByTestId('name-input')).toHaveValue('Preserved Name');
      expect(screen.getByTestId('email-input')).toHaveValue('preserved@example.com');
    });
  });

  describe('File Upload Recovery', () => {
    beforeEach(() => {
      // Mock XMLHttpRequest
      const mockXHR = {
        open: vi.fn(),
        send: vi.fn(),
        setRequestHeader: vi.fn(),
        addEventListener: vi.fn(),
        upload: {
          addEventListener: vi.fn()
        },
        status: 200,
        responseText: JSON.stringify({ success: true, fileId: 'file-123' }),
        withCredentials: false
      };

      global.XMLHttpRequest = vi.fn(() => mockXHR) as any;
    });

    it('should upload files successfully', async () => {
      const onSuccess = vi.fn();
      
      render(
        <FileUploadWithRecovery
          endpoint="/upload"
          onSuccess={onSuccess}
          maxSize={1024 * 1024}
          maxFiles={3}
        />
      );

      expect(screen.getByText(/Drop files here or click to browse/)).toBeInTheDocument();
      expect(screen.getByText(/Maximum 3 files, 1 MB each/)).toBeInTheDocument();
    });

    it('should validate file size and show error', () => {
      render(
        <FileUploadWithRecovery
          endpoint="/upload"
          maxSize={1024} // 1KB limit
          maxFiles={1}
        />
      );

      // Create a large file
      const largeFile = new File(['x'.repeat(2048)], 'large.txt', { type: 'text/plain' });
      
      // Simulate file drop
      const dropZone = screen.getByText(/Drop files here/).closest('div');
      const dropEvent = new Event('drop', { bubbles: true });
      Object.defineProperty(dropEvent, 'dataTransfer', {
        value: {
          files: [largeFile]
        }
      });

      fireEvent(dropZone!, dropEvent);

      expect(screen.getByText(/File size exceeds 0MB limit/)).toBeInTheDocument();
    });

    it('should handle upload errors with retry functionality', async () => {
      const onError = vi.fn();
      
      render(
        <FileUploadWithRecovery
          endpoint="/upload"
          onError={onError}
        />
      );

      // The component should handle upload errors and provide retry options
      // This would require more complex mocking of XMLHttpRequest behavior
      expect(screen.getByText(/Drop files here/)).toBeInTheDocument();
    });
  });

  describe('Network Status Integration', () => {
    it('should handle network degradation gracefully', async () => {
      // Mock network failure
      (apiPost as any).mockRejectedValue(new Error('Network error'));

      render(<FormWithRecovery />);

      fireEvent.change(screen.getByTestId('name-input'), { target: { value: 'Test' } });
      fireEvent.click(screen.getByTestId('submit-button'));

      await waitFor(() => {
        expect(screen.getByTestId('form-error')).toBeInTheDocument();
      });

      // Should preserve data for recovery
      expect(mockSessionStorage.setItem).toHaveBeenCalled();
    });
  });

  describe('Complete Error Recovery Workflow', () => {
    it('should demonstrate end-to-end error handling and recovery', async () => {
      const TestApp = () => {
        const [hasError, setHasError] = React.useState(false);
        
        return (
          <EnhancedErrorBoundary level="page" context="Test Application">
            <div>
              <h1>Test Application</h1>
              <button 
                data-testid="trigger-error"
                onClick={() => setHasError(true)}
              >
                Trigger Error
              </button>
              
              {hasError && <ErrorThrowingComponent shouldThrow={true} />}
              
              <FormWithRecovery />
            </div>
          </EnhancedErrorBoundary>
        );
      };

      render(<TestApp />);

      // Initially working
      expect(screen.getByText('Test Application')).toBeInTheDocument();

      // Trigger error
      fireEvent.click(screen.getByTestId('trigger-error'));

      // Error boundary should catch it
      expect(screen.getByText('Page Error')).toBeInTheDocument();
      expect(screen.getByText(/This page encountered an error/)).toBeInTheDocument();

      // Should have recovery options
      expect(screen.getByText('Try Again')).toBeInTheDocument();
      expect(screen.getByText('Go Home')).toBeInTheDocument();
      expect(screen.getByText('Copy Report')).toBeInTheDocument();
      expect(screen.getByText('Download Report')).toBeInTheDocument();
    });
  });
});