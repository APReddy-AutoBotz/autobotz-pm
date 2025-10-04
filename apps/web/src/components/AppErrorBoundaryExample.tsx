import React from 'react';
import AppErrorBoundary from './AppErrorBoundary';

// Example component that can throw an error for testing
const ErrorProneComponent: React.FC<{ shouldThrow?: boolean }> = ({ shouldThrow = false }) => {
  if (shouldThrow) {
    throw new Error('Example error for testing AppErrorBoundary');
  }
  
  return (
    <div className="p-4 bg-green-100 rounded">
      <h3 className="text-green-800 font-semibold">Component Working Correctly</h3>
      <p className="text-green-700">This component is rendering without errors.</p>
    </div>
  );
};

// Example usage of AppErrorBoundary
const AppErrorBoundaryExample: React.FC = () => {
  const [shouldThrow, setShouldThrow] = React.useState(false);

  const handleError = (error: Error, errorInfo: React.ErrorInfo) => {
    console.log('Custom error handler called:', { error, errorInfo });
    // In a real app, you might send this to an error tracking service
  };

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold mb-4">AppErrorBoundary Example</h2>
      
      <div className="mb-4">
        <button
          onClick={() => setShouldThrow(!shouldThrow)}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 mr-2"
        >
          {shouldThrow ? 'Fix Component' : 'Break Component'}
        </button>
        <span className="text-sm text-gray-600">
          Click to {shouldThrow ? 'fix' : 'break'} the component and test error boundary
        </span>
      </div>

      <AppErrorBoundary onError={handleError}>
        <ErrorProneComponent shouldThrow={shouldThrow} />
      </AppErrorBoundary>
    </div>
  );
};

export default AppErrorBoundaryExample;