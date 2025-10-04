# Focus Management Best Practices

## Overview

This guide outlines best practices for implementing focus-safe components and preventing focus loss issues in React applications.

## Core Principles

### 1. Stable Component Identity
- Use consistent `key` props to prevent component remounting
- Avoid generating new objects or functions in render methods
- Implement proper memoization with `React.memo`, `useMemo`, and `useCallback`

```typescript
// ❌ Bad - Creates new object on every render
const inputProps = { placeholder: "Enter text", type: "text" };

// ✅ Good - Stable object reference
const inputProps = useMemo(() => ({ 
  placeholder: "Enter text", 
  type: "text" 
}), []);
```

### 2. Event Handler Stability
- Use `useCallback` for event handlers passed to child components
- Avoid inline functions in JSX when possible
- Implement debouncing for frequent events

```typescript
// ❌ Bad - New function on every render
<input onChange={(e) => setValue(e.target.value)} />

// ✅ Good - Stable callback reference
const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
  setValue(e.target.value);
}, []);

<input onChange={handleChange} />
```

### 3. State Management
- Minimize state updates that trigger re-renders
- Use local state for UI-only changes
- Implement proper state lifting when necessary

```typescript
// ✅ Good - Separate concerns
const [inputValue, setInputValue] = useState(''); // Local UI state
const [submittedValue, setSubmittedValue] = useState(''); // App state

const handleSubmit = useCallback(() => {
  setSubmittedValue(inputValue);
}, [inputValue]);
```

## Component Patterns

### Using StableFocusInput

```typescript
import { StableFocusInput } from '@/components/StableFocusInput';

function LoginForm() {
  const [email, setEmail] = useState('');
  
  return (
    <StableFocusInput
      value={email}
      onChange={setEmail}
      placeholder="Email address"
      type="email"
      preventFocusLoss={true}
    />
  );
}
```

### Focus Restoration Hook

```typescript
import { useFocusRestoration } from '@/hooks/useFocusRestoration';

function FormComponent() {
  const { restoreFocus, trackFocus } = useFocusRestoration();
  
  useEffect(() => {
    // Track focus for restoration
    trackFocus('email-input');
  }, [trackFocus]);
  
  const handleFormUpdate = useCallback(() => {
    // Perform updates that might cause re-render
    updateFormData();
    
    // Restore focus after update
    restoreFocus();
  }, [restoreFocus]);
}
```

## Development Guidelines

### 1. Testing Focus Behavior
- Always test continuous typing scenarios
- Verify keyboard navigation (Tab, Shift+Tab)
- Test form submission workflows
- Validate mobile touch input behavior

### 2. Debugging Focus Issues
- Use the focus debugger in development
- Monitor re-render frequency
- Check for unnecessary component remounting
- Validate event handler stability

```typescript
import { useFocusDebugger } from '@/hooks/useFocusDebugger';

function DevelopmentComponent() {
  const { enableDebugger, getFocusReport } = useFocusDebugger();
  
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      enableDebugger();
    }
  }, [enableDebugger]);
}
```

### 3. Performance Considerations
- Minimize focus event listeners
- Use passive event listeners when possible
- Implement proper cleanup in useEffect
- Monitor memory usage for focus tracking

## Code Review Checklist

### Focus Safety Review
- [ ] Components use stable keys and references
- [ ] Event handlers are properly memoized
- [ ] State updates don't cause unnecessary re-renders
- [ ] Focus restoration is implemented where needed
- [ ] Input components use StableFocusInput wrapper

### Testing Requirements
- [ ] Continuous typing tests pass
- [ ] Keyboard navigation works correctly
- [ ] Mobile touch input functions properly
- [ ] Form submission maintains focus context
- [ ] Cross-browser compatibility verified

## Common Anti-Patterns

### 1. Inline Object Creation
```typescript
// ❌ Avoid
<input style={{ width: '100%' }} />

// ✅ Use
const inputStyle = { width: '100%' };
<input style={inputStyle} />
```

### 2. Conditional Rendering with Different Keys
```typescript
// ❌ Avoid
{isEditing ? <input key="edit" /> : <span key="view" />}

// ✅ Use
<div>
  {isEditing ? <input /> : <span />}
</div>
```

### 3. Direct DOM Manipulation
```typescript
// ❌ Avoid
document.getElementById('input').focus();

// ✅ Use
const inputRef = useRef<HTMLInputElement>(null);
inputRef.current?.focus();
```

## Migration Guide

### Updating Existing Components
1. Identify components with focus issues
2. Wrap inputs with StableFocusInput
3. Add focus restoration hooks
4. Implement proper memoization
5. Add focus behavior tests
6. Validate cross-browser compatibility

### Gradual Rollout Strategy
1. Start with critical forms (login, search)
2. Update high-traffic input components
3. Apply fixes to remaining forms
4. Monitor production metrics
5. Gather user feedback
6. Iterate based on findings