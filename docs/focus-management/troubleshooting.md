# Focus Management Troubleshooting Guide

## Overview

This guide provides step-by-step troubleshooting procedures for common focus-related issues in the AutoBotZ PM platform.

## Common Issues and Solutions

### 1. Input Focus Loss During Typing

#### Symptoms
- Users must click on input field for each character
- Cursor disappears after each keystroke
- Text input becomes unusable

#### Diagnosis Steps

1. **Check for Component Re-renders**
   ```typescript
   // Add to component for debugging
   useEffect(() => {
     console.log('Component re-rendered:', componentName);
   });
   ```

2. **Verify Key Prop Stability**
   ```typescript
   // Check if keys are changing
   <input key={`input-${Math.random()}`} /> // ❌ Bad
   <input key="stable-input-key" />        // ✅ Good
   ```

3. **Inspect Event Handlers**
   ```typescript
   // Check for inline functions
   <input onChange={(e) => setValue(e.target.value)} /> // ❌ Problematic
   
   // Use stable callbacks
   const handleChange = useCallback((e) => {
     setValue(e.target.value);
   }, []);
   <input onChange={handleChange} /> // ✅ Better
   ```

#### Solutions

**Quick Fix: Use StableFocusInput**
```typescript
import { StableFocusInput } from '@/components/StableFocusInput';

// Replace problematic input
<StableFocusInput
  value={value}
  onChange={setValue}
  preventFocusLoss={true}
/>
```

**Root Cause Fix: Prevent Re-renders**
```typescript
// Memoize the component
const MemoizedInput = React.memo(({ value, onChange }) => (
  <input value={value} onChange={onChange} />
));

// Use stable props
const stableOnChange = useCallback((e) => {
  onChange(e.target.value);
}, [onChange]);
```

### 2. Form Submission Breaks Focus

#### Symptoms
- Focus lost after form validation
- Input fields become unresponsive after submission attempt
- User must manually refocus to continue

#### Diagnosis Steps

1. **Check Form Validation Logic**
   ```typescript
   // Look for state updates that trigger re-renders
   const handleSubmit = (e) => {
     e.preventDefault();
     setErrors({}); // This might cause re-render
     validateForm(); // Check if this causes component updates
   };
   ```

2. **Verify Focus Restoration**
   ```typescript
   // Check if focus is being restored after validation
   const { restoreFocus } = useFocusRestoration();
   
   const handleSubmit = async (e) => {
     e.preventDefault();
     await validateAndSubmit();
     restoreFocus(); // Ensure this is called
   };
   ```

#### Solutions

**Implement Focus Restoration**
```typescript
import { useFocusRestoration } from '@/hooks/useFocusRestoration';

function FormComponent() {
  const { trackFocus, restoreFocus } = useFocusRestoration();
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Track current focus before validation
    trackFocus();
    
    try {
      await validateAndSubmit();
    } finally {
      // Restore focus regardless of outcome
      restoreFocus();
    }
  };
}
```

### 3. Mobile Touch Input Issues

#### Symptoms
- Touch input doesn't focus properly on mobile
- Virtual keyboard behavior is inconsistent
- Focus jumps unexpectedly on mobile devices

#### Diagnosis Steps

1. **Test on Different Mobile Browsers**
   - iOS Safari
   - Chrome Mobile
   - Firefox Mobile
   - Samsung Internet

2. **Check Viewport and CSS**
   ```css
   /* Ensure proper mobile input styling */
   input {
     font-size: 16px; /* Prevents zoom on iOS */
     -webkit-appearance: none;
     border-radius: 0; /* Prevents iOS styling issues */
   }
   ```

3. **Verify Touch Event Handling**
   ```typescript
   // Check for conflicting touch handlers
   const handleTouchStart = (e) => {
     // Ensure touch events don't interfere with focus
     e.stopPropagation();
   };
   ```

#### Solutions

**Mobile-Specific Focus Handling**
```typescript
import { browserSpecificFixes } from '@/utils/browserSpecificFixes';

function MobileInput({ value, onChange }) {
  useEffect(() => {
    // Apply mobile-specific fixes
    browserSpecificFixes.applyMobileFixes();
  }, []);

  const handleFocus = (e) => {
    // Mobile-specific focus handling
    if (browserSpecificFixes.isMobile()) {
      e.target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <input
      value={value}
      onChange={onChange}
      onFocus={handleFocus}
      style={{ fontSize: '16px' }} // Prevent iOS zoom
    />
  );
}
```

### 4. Cross-Browser Compatibility Issues

#### Symptoms
- Focus works in Chrome but not Firefox/Safari
- Different behavior across browser versions
- Edge-specific focus problems

#### Diagnosis Steps

1. **Browser-Specific Testing**
   ```bash
   # Run cross-browser tests
   npm run test:browser-compatibility
   ```

2. **Check Browser-Specific CSS**
   ```css
   /* Firefox-specific fixes */
   @-moz-document url-prefix() {
     input:focus {
       outline: 2px solid #007acc;
     }
   }
   
   /* Safari-specific fixes */
   @supports (-webkit-appearance: none) {
     input {
       -webkit-appearance: none;
     }
   }
   ```

#### Solutions

**Browser-Specific Fixes**
```typescript
import { browserSpecificFixes } from '@/utils/browserSpecificFixes';

function CrossBrowserInput(props) {
  useEffect(() => {
    // Apply browser-specific fixes
    const cleanup = browserSpecificFixes.applyFixes();
    return cleanup;
  }, []);

  return <StableFocusInput {...props} />;
}
```

### 5. Performance Issues with Focus Management

#### Symptoms
- Slow typing response
- High CPU usage during input
- Memory leaks in focus tracking

#### Diagnosis Steps

1. **Performance Profiling**
   ```typescript
   // Add performance monitoring
   const { measurePerformance } = useFocusPerformanceMonitor();
   
   const handleChange = useCallback((value) => {
     measurePerformance('input_change', () => {
       setValue(value);
     });
   }, []);
   ```

2. **Memory Usage Analysis**
   ```typescript
   // Check for memory leaks
   useEffect(() => {
     const monitor = new FocusMemoryMonitor();
     monitor.start();
     
     return () => {
       monitor.stop();
       monitor.report();
     };
   }, []);
   ```

#### Solutions

**Optimize Focus Performance**
```typescript
// Use optimized focus restoration
import { optimizedFocusRestoration } from '@/utils/optimizedFocusRestoration';

function OptimizedForm() {
  const focusManager = useMemo(() => 
    optimizedFocusRestoration.create({
      debounceMs: 100,
      maxRetries: 3,
      enableBatching: true
    }), []
  );

  return (
    <form onSubmit={focusManager.handleSubmit}>
      {/* Form content */}
    </form>
  );
}
```

## Debugging Tools

### Focus Debugger Usage

```typescript
import { useFocusDebugger } from '@/hooks/useFocusDebugger';

function DebugComponent() {
  const { enableDebugger, getFocusReport, clearLogs } = useFocusDebugger();
  
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      enableDebugger();
    }
  }, []);

  const handleDebugReport = () => {
    const report = getFocusReport();
    console.table(report.focusEvents);
    console.log('Problematic components:', report.problematicComponents);
  };

  return (
    <div>
      <button onClick={handleDebugReport}>Generate Focus Report</button>
      <button onClick={clearLogs}>Clear Debug Logs</button>
    </div>
  );
}
```

### Browser DevTools Integration

1. **Focus Event Monitoring**
   ```javascript
   // Run in browser console
   window.focusDebugger = {
     events: [],
     track: function() {
       document.addEventListener('focusin', (e) => {
         this.events.push({ type: 'focus', target: e.target, time: Date.now() });
       });
       document.addEventListener('focusout', (e) => {
         this.events.push({ type: 'blur', target: e.target, time: Date.now() });
       });
     },
     report: function() {
       console.table(this.events);
     }
   };
   window.focusDebugger.track();
   ```

2. **Component Re-render Tracking**
   ```javascript
   // Add to React DevTools Profiler
   const originalRender = React.Component.prototype.render;
   React.Component.prototype.render = function() {
     console.log('Rendering:', this.constructor.name);
     return originalRender.call(this);
   };
   ```

## Emergency Procedures

### Critical Focus Failure

If focus management completely fails in production:

1. **Immediate Response**
   ```typescript
   // Emergency fallback
   window.addEventListener('click', (e) => {
     if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
       setTimeout(() => e.target.focus(), 0);
     }
   });
   ```

2. **Feature Flag Rollback**
   ```typescript
   // Disable focus management features
   const FOCUS_FEATURES = {
     stableFocusInput: false,
     focusRestoration: false,
     focusDebugger: false
   };
   ```

3. **User Communication**
   - Display user-friendly error message
   - Provide alternative input methods
   - Collect user feedback for debugging

### Rollback Procedures

1. **Component Rollback**
   ```typescript
   // Revert to basic input components
   const InputComponent = FOCUS_FEATURES.stableFocusInput 
     ? StableFocusInput 
     : 'input';
   ```

2. **Monitoring Rollback**
   ```typescript
   // Disable focus monitoring
   if (!FOCUS_FEATURES.monitoring) {
     focusMonitor.disable();
   }
   ```

## Prevention Strategies

### Code Review Checklist

- [ ] Components use stable keys and references
- [ ] Event handlers are properly memoized
- [ ] Focus restoration is implemented for forms
- [ ] Mobile compatibility is tested
- [ ] Performance impact is measured
- [ ] Browser compatibility is verified

### Automated Testing

```typescript
// Focus regression tests
describe('Focus Management', () => {
  test('maintains focus during continuous typing', async () => {
    const input = screen.getByRole('textbox');
    input.focus();
    
    // Simulate rapid typing
    for (let i = 0; i < 10; i++) {
      await user.type(input, 'a');
      expect(input).toHaveFocus();
    }
  });

  test('restores focus after form validation', async () => {
    const input = screen.getByRole('textbox');
    const submit = screen.getByRole('button');
    
    input.focus();
    await user.click(submit);
    
    // Focus should be restored after validation
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
  });
});
```

### Monitoring and Alerting

- Set up alerts for focus loss rate > 5%
- Monitor restoration success rate < 95%
- Track user abandonment due to focus issues
- Implement automated rollback triggers