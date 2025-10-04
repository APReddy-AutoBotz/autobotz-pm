# Focus Management Implementation Guide

## Overview

This guide provides step-by-step instructions for implementing the focus management system in the AutoBotZ PM platform. The system includes components, monitoring, and troubleshooting tools to prevent and resolve input focus issues.

## Quick Start

### 1. Initialize Focus Monitoring

Add to your main application entry point:

```typescript
// apps/web/src/main.tsx
import { initializeFocusMonitoring } from '@/utils/focusProductionMonitor';

// Initialize focus monitoring in production
if (import.meta.env.PROD) {
  initializeFocusMonitoring({
    sampleRate: 0.1, // Sample 10% of events in production
    batchSize: 25,
    flushInterval: 60000 // 1 minute
  });
}
```

### 2. Replace Standard Inputs

Replace problematic input elements with StableFocusInput:

```typescript
// Before
<input 
  value={email} 
  onChange={(e) => setEmail(e.target.value)} 
  placeholder="Email"
/>

// After
import { StableFocusInput } from '@/components/StableFocusInput';

<StableFocusInput
  value={email}
  onChange={setEmail}
  placeholder="Email"
  preventFocusLoss={true}
/>
```

### 3. Add Focus Restoration to Forms

```typescript
import { useFocusRestoration } from '@/hooks/useFocusRestoration';

function MyForm() {
  const { trackFocus, restoreFocus } = useFocusRestoration();
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    trackFocus(); // Track current focus
    
    try {
      await validateAndSubmit();
    } finally {
      restoreFocus(); // Restore focus after validation
    }
  };
}
```

## Component Integration

### Login Form Example

```typescript
import React, { useState, useCallback } from 'react';
import { StableFocusInput } from '@/components/StableFocusInput';
import { useFocusRestoration } from '@/hooks/useFocusRestoration';
import { useFocusMonitoring } from '@/utils/focusProductionMonitor';

export function LoginForm() {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const { trackFocus, restoreFocus } = useFocusRestoration();
  const { trackFocusLoss, trackError } = useFocusMonitoring('LoginForm');

  const updateField = useCallback((field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear field error
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  }, [errors]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    trackFocus();
    
    try {
      const validationErrors = validateForm(formData);
      
      if (Object.keys(validationErrors).length > 0) {
        setErrors(validationErrors);
        // Focus first error field
        const firstErrorField = Object.keys(validationErrors)[0];
        restoreFocus(firstErrorField);
        return;
      }
      
      await submitLogin(formData);
      
    } catch (error) {
      trackError(error as Error);
      console.error('Login failed:', error);
    } finally {
      restoreFocus();
    }
  }, [formData, trackFocus, restoreFocus, trackError]);

  return (
    <form onSubmit={handleSubmit} className="login-form">
      <div className="form-field">
        <label htmlFor="email">Email</label>
        <StableFocusInput
          id="email"
          value={formData.email}
          onChange={(value) => updateField('email', value)}
          type="email"
          placeholder="Enter your email"
          preventFocusLoss={true}
          error={errors.email}
          onFocusLoss={(element) => trackFocusLoss(element, 'rerender')}
        />
        {errors.email && <span className="error">{errors.email}</span>}
      </div>

      <div className="form-field">
        <label htmlFor="password">Password</label>
        <StableFocusInput
          id="password"
          value={formData.password}
          onChange={(value) => updateField('password', value)}
          type="password"
          placeholder="Enter your password"
          preventFocusLoss={true}
          error={errors.password}
          onFocusLoss={(element) => trackFocusLoss(element, 'rerender')}
        />
        {errors.password && <span className="error">{errors.password}</span>}
      </div>

      <button type="submit" className="submit-button">
        Login
      </button>
    </form>
  );
}
```

## Development Setup

### 1. Enable Debug Mode

```typescript
// In development environment
import { useFocusDebugger } from '@/hooks/useFocusDebugger';

function App() {
  const { enableDebugger, getFocusReport } = useFocusDebugger();
  
  useEffect(() => {
    if (import.meta.env.DEV) {
      enableDebugger();
      
      // Add global debug function
      window.getFocusReport = getFocusReport;
    }
  }, []);
}
```

### 2. Add Development Tools

```typescript
// Development component for testing
function FocusDebugPanel() {
  const { getFocusReport, clearLogs } = useFocusDebugger();
  const [report, setReport] = useState(null);

  const generateReport = () => {
    const focusReport = getFocusReport();
    setReport(focusReport);
    console.table(focusReport.focusEvents);
  };

  if (import.meta.env.PROD) return null;

  return (
    <div className="focus-debug-panel">
      <h3>Focus Debug Tools</h3>
      <button onClick={generateReport}>Generate Report</button>
      <button onClick={clearLogs}>Clear Logs</button>
      
      {report && (
        <div className="report">
          <h4>Focus Events: {report.focusEvents.length}</h4>
          <h4>Problematic Components:</h4>
          <ul>
            {report.problematicComponents.map(comp => (
              <li key={comp}>{comp}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
```

## Production Monitoring

### 1. Dashboard Integration

```typescript
// Monitoring dashboard component
import { useEffect, useState } from 'react';

function FocusMonitoringDashboard() {
  const [health, setHealth] = useState(null);
  const [metrics, setMetrics] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [healthRes, metricsRes] = await Promise.all([
          fetch('/api/monitoring/focus-health'),
          fetch('/api/monitoring/focus-metrics')
        ]);
        
        setHealth(await healthRes.json());
        setMetrics(await metricsRes.json());
      } catch (error) {
        console.error('Failed to fetch focus monitoring data:', error);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 30000); // Update every 30 seconds
    
    return () => clearInterval(interval);
  }, []);

  if (!health || !metrics) return <div>Loading...</div>;

  return (
    <div className="focus-monitoring-dashboard">
      <div className="health-status">
        <h2>Focus System Health</h2>
        <div className={`status ${health.overall}`}>
          {health.overall.toUpperCase()}
        </div>
        <div className="metrics">
          <div>Focus Loss Rate: {(health.focusLossRate * 100).toFixed(2)}%</div>
          <div>Restoration Rate: {(health.restorationRate * 100).toFixed(2)}%</div>
          <div>Error Rate: {(health.errorRate * 100).toFixed(2)}%</div>
        </div>
      </div>

      <div className="metrics-charts">
        <h3>Browser Breakdown</h3>
        <div className="browser-stats">
          {Object.entries(metrics.browserBreakdown).map(([browser, count]) => (
            <div key={browser} className="browser-stat">
              {browser}: {count} events
            </div>
          ))}
        </div>

        <h3>Top Issues</h3>
        <div className="issues-list">
          {metrics.topIssues.map((issue, index) => (
            <div key={index} className={`issue ${issue.severity}`}>
              <span className="issue-name">{issue.issue}</span>
              <span className="issue-count">{issue.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
```

### 2. Alert Configuration

```typescript
// Alert thresholds configuration
const FOCUS_ALERT_THRESHOLDS = {
  focusLossRate: {
    warning: 0.05,  // 5%
    critical: 0.10  // 10%
  },
  restorationRate: {
    warning: 0.95,  // 95%
    critical: 0.90  // 90%
  },
  errorRate: {
    warning: 0.01,  // 1%
    critical: 0.05  // 5%
  }
};

// Alert handler
function handleFocusAlerts(health: FocusHealthReport) {
  const alerts = [];

  if (health.focusLossRate > FOCUS_ALERT_THRESHOLDS.focusLossRate.critical) {
    alerts.push({
      level: 'critical',
      message: `Critical focus loss rate: ${(health.focusLossRate * 100).toFixed(2)}%`,
      action: 'Investigate problematic components immediately'
    });
  } else if (health.focusLossRate > FOCUS_ALERT_THRESHOLDS.focusLossRate.warning) {
    alerts.push({
      level: 'warning',
      message: `High focus loss rate: ${(health.focusLossRate * 100).toFixed(2)}%`,
      action: 'Monitor and investigate if trend continues'
    });
  }

  if (health.restorationRate < FOCUS_ALERT_THRESHOLDS.restorationRate.critical) {
    alerts.push({
      level: 'critical',
      message: `Low restoration success rate: ${(health.restorationRate * 100).toFixed(2)}%`,
      action: 'Check focus restoration mechanisms'
    });
  }

  return alerts;
}
```

## Testing Integration

### 1. Automated Tests

```typescript
// Focus behavior test suite
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('Focus Management Integration', () => {
  test('maintains focus during form validation', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);
    
    const emailInput = screen.getByLabelText(/email/i);
    const submitButton = screen.getByRole('button', { name: /login/i });
    
    // Enter invalid email and submit
    await user.type(emailInput, 'invalid');
    await user.click(submitButton);
    
    // Focus should be restored to email input
    await waitFor(() => {
      expect(emailInput).toHaveFocus();
    });
  });

  test('tracks focus events correctly', async () => {
    const mockTrackFocusLoss = jest.fn();
    const user = userEvent.setup();
    
    render(
      <StableFocusInput
        value=""
        onChange={() => {}}
        onFocusLoss={mockTrackFocusLoss}
      />
    );
    
    const input = screen.getByRole('textbox');
    await user.click(input);
    
    // Simulate focus loss
    fireEvent.blur(input);
    
    expect(mockTrackFocusLoss).toHaveBeenCalled();
  });
});
```

### 2. Performance Tests

```typescript
// Performance impact tests
describe('Focus Management Performance', () => {
  test('does not significantly impact typing performance', async () => {
    const user = userEvent.setup();
    render(<StableFocusInput value="" onChange={() => {}} />);
    
    const input = screen.getByRole('textbox');
    await user.click(input);
    
    const startTime = performance.now();
    
    // Type a long string
    const testText = 'a'.repeat(100);
    await user.type(input, testText);
    
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    // Should complete within reasonable time (adjust threshold as needed)
    expect(duration).toBeLessThan(1000); // 1 second
  });

  test('memory usage remains stable', () => {
    const initialMemory = performance.memory?.usedJSHeapSize || 0;
    
    // Create and destroy multiple focus inputs
    for (let i = 0; i < 100; i++) {
      const { unmount } = render(<StableFocusInput value="" onChange={() => {}} />);
      unmount();
    }
    
    // Force garbage collection if available
    if (global.gc) {
      global.gc();
    }
    
    const finalMemory = performance.memory?.usedJSHeapSize || 0;
    const memoryIncrease = finalMemory - initialMemory;
    
    // Memory increase should be minimal
    expect(memoryIncrease).toBeLessThan(1024 * 1024); // 1MB
  });
});
```

## Deployment Checklist

### Pre-deployment

- [ ] All focus-related tests pass
- [ ] Performance benchmarks meet requirements
- [ ] Cross-browser compatibility verified
- [ ] Mobile device testing completed
- [ ] Monitoring endpoints configured
- [ ] Alert thresholds set appropriately

### Post-deployment

- [ ] Monitor focus health metrics
- [ ] Verify alert notifications work
- [ ] Check user feedback for focus issues
- [ ] Review performance impact
- [ ] Update documentation if needed

## Troubleshooting Common Issues

### Issue: High Focus Loss Rate

**Symptoms**: Dashboard shows focus loss rate > 5%

**Investigation Steps**:
1. Check component breakdown in metrics
2. Identify problematic components
3. Review recent code changes
4. Check browser-specific patterns

**Solutions**:
- Update problematic components to use StableFocusInput
- Add proper memoization to prevent re-renders
- Implement focus restoration hooks

### Issue: Low Restoration Success Rate

**Symptoms**: Restoration rate < 95%

**Investigation Steps**:
1. Check focus restoration implementation
2. Verify timing of restoration calls
3. Test across different browsers
4. Review error logs for restoration failures

**Solutions**:
- Increase restoration retry attempts
- Add delays for timing-sensitive restorations
- Implement browser-specific fixes

### Issue: Performance Degradation

**Symptoms**: Slow typing response, high CPU usage

**Investigation Steps**:
1. Profile focus event handling
2. Check for memory leaks
3. Review event listener cleanup
4. Measure impact of monitoring

**Solutions**:
- Optimize event handling code
- Reduce monitoring sample rate
- Implement event debouncing
- Clean up unused event listeners

## Support and Maintenance

### Regular Maintenance Tasks

1. **Weekly**: Review focus health metrics and trends
2. **Monthly**: Analyze top issues and implement fixes
3. **Quarterly**: Update browser compatibility tests
4. **Annually**: Review and update alert thresholds

### Getting Help

- Check the [Troubleshooting Guide](./troubleshooting.md)
- Review [Best Practices](./best-practices.md)
- Examine [Implementation Examples](./examples.md)
- Contact the development team for complex issues