# Enhanced Error Handling and Resilience Guide

This guide covers the comprehensive error handling and resilience features implemented in the AutoBotZ PM platform.

## Overview

The enhanced error handling system provides:

- **Comprehensive API error handling** with user-friendly messages
- **Network failure retry mechanisms** with exponential backoff
- **Graceful degradation** when AI services are unavailable
- **File upload failure recovery** with data preservation
- **Error boundary recovery options** and user guidance
- **Circuit breaker patterns** for external service failures

## Components

### 1. Enhanced API Error Handler (Backend)

**Location**: `apps/api/src/middleware/enhanced-error.ts`

Provides comprehensive error handling for all API endpoints with user-friendly messages and actionable guidance.

#### Features:
- Detailed error categorization (validation, database, network, AI service, file upload)
- User-friendly error messages with support actions
- Request ID tracking for debugging
- Retry information for recoverable errors
- Development vs production error details

#### Usage:
```typescript
import { createEnhancedErrorHandler } from './middleware/enhanced-error';

app.use(createEnhancedErrorHandler());
```

#### Error Response Format:
```typescript
{
  error: {
    code: 'VALIDATION_ERROR',
    message: 'The information you provided is invalid. Please check the highlighted fields.',
    details: { fields: [{ field: 'email', message: 'Invalid email format' }] },
    timestamp: '2024-01-01T00:00:00Z',
    requestId: 'req-123',
    retryable: true,
    retryAfter: 30,
    supportActions: ['Check the form for validation errors', 'Ensure all required fields are filled']
  }
}
```

### 2. Enhanced HTTP Client (Frontend)

**Location**: `apps/web/src/lib/enhanced-http.ts`

Provides network failure retry mechanisms with exponential backoff and data preservation.

#### Features:
- Automatic retry with exponential backoff
- Network status tracking
- Request data preservation for recovery
- Demo mode fallback
- Timeout handling
- File upload support with progress tracking

#### Usage:
```typescript
import { apiGet, apiPost } from '../lib/enhanced-http';

// GET request with retry
const data = await apiGet('/api/projects', {
  timeout: 10000,
  retries: { maxRetries: 3, baseDelay: 1000 }
});

// POST request with data preservation
const result = await apiPost('/api/projects', projectData, {
  preserveData: true
});
```

#### Retry Configuration:
```typescript
const retryConfig = {
  maxRetries: 3,
  baseDelay: 1000,      // 1 second
  maxDelay: 10000,      // 10 seconds
  backoffFactor: 2,     // Exponential backoff
  retryableStatuses: [408, 429, 500, 502, 503, 504],
  retryableErrors: ['NETWORK_ERROR', 'TIMEOUT', 'SERVICE_UNAVAILABLE']
};
```

### 3. Enhanced Error Boundary (Frontend)

**Location**: `apps/web/src/components/EnhancedErrorBoundary.tsx`

Provides comprehensive error boundary with recovery options and detailed error reporting.

#### Features:
- Component, page, and global level error boundaries
- Auto-recovery for component-level errors
- Error report generation and download
- Data preservation and restoration
- User-friendly error messages
- Development error details

#### Usage:
```typescript
import { EnhancedErrorBoundary } from '../components/EnhancedErrorBoundary';

// Component-level error boundary
<EnhancedErrorBoundary level="component" context="User Profile">
  <UserProfileComponent />
</EnhancedErrorBoundary>

// Page-level error boundary
<EnhancedErrorBoundary level="page" context="Dashboard">
  <DashboardPage />
</EnhancedErrorBoundary>

// Global error boundary
<EnhancedErrorBoundary level="global" onError={handleGlobalError}>
  <App />
</EnhancedErrorBoundary>
```

### 4. Error Recovery Hooks (Frontend)

**Location**: `apps/web/src/hooks/useErrorRecovery.ts`

Provides React hooks for error recovery, async operations, and form submissions.

#### useErrorRecovery Hook:
```typescript
import { useErrorRecovery } from '../hooks/useErrorRecovery';

const MyComponent = () => {
  const errorRecovery = useErrorRecovery({
    maxRetries: 3,
    retryDelay: 1000,
    autoRecover: false,
    onError: (error) => console.error('Error:', error),
    onRecover: () => console.log('Recovered')
  });

  const handleAction = async () => {
    try {
      await riskyOperation();
      errorRecovery.reset();
    } catch (error) {
      errorRecovery.handleError(error);
    }
  };

  if (errorRecovery.error) {
    return (
      <div>
        <p>Error: {errorRecovery.error.message}</p>
        <button onClick={errorRecovery.recover} disabled={!errorRecovery.canRecover}>
          Retry ({errorRecovery.recoveryAttempts}/{3})
        </button>
      </div>
    );
  }

  return <button onClick={handleAction}>Perform Action</button>;
};
```

#### useAsyncWithRecovery Hook:
```typescript
import { useAsyncWithRecovery } from '../hooks/useErrorRecovery';

const MyComponent = () => {
  const { loading, result, error, execute, retry } = useAsyncWithRecovery(
    async () => {
      const response = await fetch('/api/data');
      return response.json();
    },
    {
      onSuccess: (data) => console.log('Success:', data),
      onError: (error) => console.error('Error:', error)
    }
  );

  return (
    <div>
      <button onClick={execute} disabled={loading}>
        {loading ? 'Loading...' : 'Load Data'}
      </button>
      {error && (
        <div>
          <p>Error: {error.message}</p>
          <button onClick={retry}>Retry</button>
        </div>
      )}
      {result && <pre>{JSON.stringify(result, null, 2)}</pre>}
    </div>
  );
};
```

#### useFormWithRecovery Hook:
```typescript
import { useFormWithRecovery } from '../hooks/useErrorRecovery';

const MyForm = () => {
  const [formData, setFormData] = useState({ name: '', email: '' });
  
  const formRecovery = useFormWithRecovery(
    async (data) => {
      const response = await apiPost('/api/submit', data);
      return response;
    }
  );

  const handleSubmit = (e) => {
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
    <form onSubmit={handleSubmit}>
      <input
        value={formData.name}
        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
      />
      <button type="submit" disabled={formRecovery.submitting}>
        {formRecovery.submitting ? 'Submitting...' : 'Submit'}
      </button>
      
      {formRecovery.error && (
        <div>
          <p>Error: {formRecovery.error.message}</p>
          <button onClick={() => formRecovery.retry(formData)}>Retry</button>
          <button onClick={handleRestore}>Restore Data</button>
        </div>
      )}
    </form>
  );
};
```

### 5. File Upload with Recovery (Frontend)

**Location**: `apps/web/src/components/FileUploadWithRecovery.tsx`

Provides file upload with comprehensive error handling and recovery.

#### Features:
- File validation (size, type, count)
- Upload progress tracking
- Individual file retry
- Drag and drop support
- Error recovery with preserved file information

#### Usage:
```typescript
import { FileUploadWithRecovery } from '../components/FileUploadWithRecovery';

<FileUploadWithRecovery
  endpoint="/api/upload"
  accept="image/*,.pdf,.doc,.docx"
  maxSize={10 * 1024 * 1024} // 10MB
  maxFiles={5}
  onSuccess={(results) => console.log('Upload success:', results)}
  onError={(error) => console.error('Upload error:', error)}
/>
```

### 6. AI Graceful Degradation (Backend)

**Location**: `apps/api/src/middleware/ai-graceful-degradation.ts`

Provides graceful degradation when AI services are unavailable with circuit breaker patterns.

#### Features:
- Circuit breaker for AI service failures
- Automatic fallback to manual workflows
- AI service health monitoring
- Fallback document and flow generation
- Service status tracking

#### Usage:
```typescript
import { 
  withAIGracefulDegradation, 
  AIFallbacks,
  createAIGracefulDegradationMiddleware 
} from '../middleware/ai-graceful-degradation';

// Apply middleware
app.use('/ai', createAIGracefulDegradationMiddleware());

// Use with fallback
const document = await withAIGracefulDegradation(
  'openai',
  async () => {
    return await generateDocumentWithAI(prompt);
  },
  async () => {
    return AIFallbacks.documentGeneration.BRD('Fallback Document');
  }
);
```

## Error Types and Handling

### 1. Network Errors
- **Automatic retry** with exponential backoff
- **Network status tracking** (online/offline/degraded)
- **Demo mode fallback** when API is unavailable
- **Timeout handling** with configurable limits

### 2. Validation Errors
- **Field-level error details** with specific validation messages
- **User-friendly explanations** of what went wrong
- **Actionable guidance** on how to fix the issues
- **Form state preservation** for retry

### 3. Authentication/Authorization Errors
- **Session expiry handling** with login prompts
- **Permission-based error messages** with role guidance
- **Security event logging** for audit trails
- **Graceful degradation** to public features

### 4. File Upload Errors
- **Size and type validation** with clear limits
- **Progress tracking** with cancellation support
- **Individual file retry** for batch uploads
- **File information preservation** for recovery

### 5. AI Service Errors
- **Circuit breaker pattern** to prevent cascading failures
- **Automatic fallback** to manual workflows
- **Service health monitoring** with recovery detection
- **Template-based fallbacks** for document generation

### 6. Database Errors
- **Connection failure handling** with retry logic
- **Constraint violation explanations** with user guidance
- **Transaction rollback** with state preservation
- **Performance degradation** detection and alerts

## Configuration

### Environment Variables

```bash
# Error handling configuration
ENABLE_ERROR_RECOVERY=true
MAX_RETRY_ATTEMPTS=3
RETRY_BASE_DELAY=1000
CIRCUIT_BREAKER_THRESHOLD=5
CIRCUIT_BREAKER_TIMEOUT=60000

# AI service configuration
ENABLE_AI=1
AI_PROVIDER=openai
AI_FALLBACK_ENABLED=true

# Demo mode configuration
DEMO_MODE=false
VITE_DEMO_MODE=false
```

### Feature Flags

```typescript
// apps/web/src/config/flags.ts
export const FLAGS = {
  DEMO_MODE: import.meta?.env?.VITE_DEMO_MODE === 'true',
  ENABLE_ERROR_RECOVERY: import.meta?.env?.VITE_ENABLE_ERROR_RECOVERY !== 'false',
  ENABLE_AI_FALLBACK: import.meta?.env?.VITE_ENABLE_AI_FALLBACK !== 'false',
  ENABLE_DEBUG_MODE: import.meta?.env?.VITE_ENABLE_DEBUG_MODE === 'true'
};
```

## Best Practices

### 1. Error Message Design
- Use **clear, non-technical language** for user-facing messages
- Provide **specific, actionable guidance** on how to resolve issues
- Include **context** about what the user was trying to do
- Offer **alternative approaches** when primary action fails

### 2. Retry Logic
- Use **exponential backoff** to avoid overwhelming services
- Add **jitter** to prevent thundering herd problems
- Set **reasonable maximum retry counts** (typically 3-5)
- **Preserve user data** during retry attempts

### 3. Circuit Breaker Implementation
- Set appropriate **failure thresholds** (typically 5-10 failures)
- Use **reasonable timeout periods** (30-60 seconds)
- Implement **health checks** to detect service recovery
- Provide **fallback mechanisms** when circuits are open

### 4. Data Preservation
- **Automatically preserve** form data on submission failures
- Set **reasonable expiry times** for preserved data (5-30 minutes)
- **Clear preserved data** on successful operations
- Handle **storage quota exceeded** gracefully

### 5. User Experience
- Show **progress indicators** for long-running operations
- Provide **cancel options** for user-initiated actions
- Use **optimistic updates** where appropriate
- Implement **graceful degradation** rather than complete failures

## Monitoring and Debugging

### 1. Error Tracking
- All errors include **unique request IDs** for correlation
- **Structured logging** with consistent error formats
- **Error categorization** for easier analysis
- **User context** (ID, organization) for debugging

### 2. Metrics Collection
- **Error rates** by endpoint and error type
- **Retry success rates** and attempt distributions
- **Circuit breaker state changes** and recovery times
- **Network status** and degradation events

### 3. Development Tools
- **Enhanced error details** in development mode
- **Error boundary visualization** with component stacks
- **Network request logging** with retry information
- **State preservation debugging** tools

## Testing

### 1. Unit Tests
- **Error handler middleware** with various error types
- **Retry logic** with different failure scenarios
- **Circuit breaker** state transitions
- **Data preservation** and restoration

### 2. Integration Tests
- **End-to-end error recovery** workflows
- **Network failure simulation** with retry validation
- **AI service degradation** with fallback testing
- **File upload failure** and recovery scenarios

### 3. Manual Testing
- **Network disconnection** during operations
- **Server shutdown** during requests
- **Large file uploads** with interruptions
- **Form submission** with various error conditions

## Troubleshooting

### Common Issues

1. **Infinite retry loops**
   - Check retry configuration limits
   - Verify error classification logic
   - Ensure circuit breaker thresholds

2. **Data not preserved**
   - Check browser storage quotas
   - Verify preservation logic triggers
   - Test storage error handling

3. **Circuit breaker not opening**
   - Verify failure threshold settings
   - Check error counting logic
   - Test health check intervals

4. **Fallbacks not working**
   - Verify fallback availability flags
   - Check service status detection
   - Test fallback data quality

### Debug Commands

```bash
# Check error handling configuration
npm run validate:error-handling

# Test retry mechanisms
npm run test:retry-logic

# Validate circuit breaker
npm run test:circuit-breaker

# Test data preservation
npm run test:data-preservation
```

## Migration Guide

### From Basic Error Handling

1. **Replace error middleware**:
   ```typescript
   // Old
   app.use(basicErrorHandler);
   
   // New
   app.use(createEnhancedErrorHandler());
   ```

2. **Update HTTP client**:
   ```typescript
   // Old
   import { apiGet } from './lib/http';
   
   // New
   import { apiGet } from './lib/enhanced-http';
   ```

3. **Wrap components with error boundaries**:
   ```typescript
   // Old
   <MyComponent />
   
   // New
   <EnhancedErrorBoundary level="component">
     <MyComponent />
   </EnhancedErrorBoundary>
   ```

4. **Add error recovery to forms**:
   ```typescript
   // Old
   const handleSubmit = async (data) => {
     await submitForm(data);
   };
   
   // New
   const formRecovery = useFormWithRecovery(submitForm);
   const handleSubmit = (data) => formRecovery.submit(data);
   ```

## Support

For questions or issues with the error handling system:

1. Check the **troubleshooting section** above
2. Review **error logs** with request IDs
3. Test with **demo mode** enabled
4. Contact the development team with **error reports**

---

This comprehensive error handling system ensures that users have a resilient and user-friendly experience even when things go wrong. The system gracefully handles failures, provides clear guidance, and offers multiple recovery options to minimize user frustration and data loss.