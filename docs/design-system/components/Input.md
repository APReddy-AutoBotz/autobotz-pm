# Input Component

The Input component provides a comprehensive form input solution with built-in validation, accessibility features, and enterprise styling. It supports various input types, icons, and states while maintaining consistency with the design system.

## Overview

The Input component follows Material Design principles with enterprise styling using brand tokens. It includes proper accessibility support, validation states, and helpful features like password visibility toggle.

## Import

```tsx
import { Input } from '@/components/ui/Input';
```

## Basic Usage

```tsx
function BasicExample() {
  const [value, setValue] = useState('');
  
  return (
    <div className="space-y-4">
      <Input
        label="Email Address"
        type="email"
        placeholder="Enter your email"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      
      <Input
        label="Password"
        type="password"
        showPasswordToggle
        placeholder="Enter your password"
      />
    </div>
  );
}
```

## API Reference

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `label` | `string` | - | Input label text |
| `helperText` | `string` | - | Helpful text below the input |
| `error` | `string` | - | Error message (overrides helperText) |
| `leftIcon` | `React.ComponentType<{ className?: string }>` | - | Icon component on the left |
| `rightIcon` | `React.ComponentType<{ className?: string }>` | - | Icon component on the right |
| `showPasswordToggle` | `boolean` | `false` | Show password visibility toggle for password inputs |
| `type` | `string` | `'text'` | HTML input type |
| `disabled` | `boolean` | `false` | Disable the input |
| `placeholder` | `string` | - | Placeholder text |
| `value` | `string` | - | Controlled value |
| `onChange` | `(e: ChangeEvent) => void` | - | Change handler |
| `className` | `string` | - | Additional CSS classes |

All standard HTML input attributes are also supported.

## Input Types

### Text Input

```tsx
<Input
  label="Full Name"
  placeholder="Enter your full name"
  helperText="This will be displayed on your profile"
/>
```

### Email Input

```tsx
<Input
  label="Email Address"
  type="email"
  placeholder="you@company.com"
  required
/>
```

### Password Input

```tsx
<Input
  label="Password"
  type="password"
  showPasswordToggle
  helperText="Must be at least 8 characters"
/>
```

### Search Input

```tsx
import { Search } from 'lucide-react';

<Input
  label="Search"
  type="search"
  leftIcon={Search}
  placeholder="Search projects..."
/>
```

### Number Input

```tsx
<Input
  label="Age"
  type="number"
  min="18"
  max="120"
  placeholder="Enter your age"
/>
```

### URL Input

```tsx
<Input
  label="Website"
  type="url"
  placeholder="https://example.com"
  helperText="Include http:// or https://"
/>
```

## States

### Default State

```tsx
<Input
  label="Project Name"
  placeholder="Enter project name"
/>
```

**Design Tokens Used:**
- Border: `border-brand-gray/30`
- Background: `bg-white`
- Text: `text-brand-surface`
- Placeholder: `placeholder-brand-gray/60`

### Focused State

```tsx
<Input
  label="Project Name"
  placeholder="Enter project name"
  autoFocus
/>
```

**Design Tokens Used:**
- Border: `border-brand-accent`
- Ring: `ring-brand-accent`
- Icon color: `text-brand-accent`

### Error State

```tsx
<Input
  label="Email Address"
  type="email"
  value="invalid-email"
  error="Please enter a valid email address"
/>
```

**Design Tokens Used:**
- Border: `border-state-danger`
- Background: `bg-state-danger/5`
- Ring: `ring-state-danger`
- Text: `text-state-danger`

### Disabled State

```tsx
<Input
  label="Read Only Field"
  value="Cannot be changed"
  disabled
/>
```

**Design Tokens Used:**
- Opacity: `opacity-50`
- Background: `bg-brand-gray/5`
- Cursor: `cursor-not-allowed`

## With Icons

### Left Icon

```tsx
import { Mail, User, Phone } from 'lucide-react';

function LeftIconExamples() {
  return (
    <div className="space-y-4">
      <Input
        label="Email"
        leftIcon={Mail}
        type="email"
        placeholder="you@company.com"
      />
      
      <Input
        label="Full Name"
        leftIcon={User}
        placeholder="Enter your name"
      />
      
      <Input
        label="Phone"
        leftIcon={Phone}
        type="tel"
        placeholder="+1 (555) 123-4567"
      />
    </div>
  );
}
```

### Right Icon

```tsx
import { Calendar, Clock } from 'lucide-react';

function RightIconExamples() {
  return (
    <div className="space-y-4">
      <Input
        label="Due Date"
        rightIcon={Calendar}
        placeholder="Select date"
      />
      
      <Input
        label="Time"
        rightIcon={Clock}
        type="time"
      />
    </div>
  );
}
```

### Password Toggle

```tsx
function PasswordExample() {
  return (
    <div className="space-y-4">
      <Input
        label="Current Password"
        type="password"
        showPasswordToggle
        placeholder="Enter current password"
      />
      
      <Input
        label="New Password"
        type="password"
        showPasswordToggle
        helperText="Must be at least 8 characters with mixed case and numbers"
      />
    </div>
  );
}
```

## Validation

### Real-time Validation

```tsx
function ValidationExample() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  
  const validateEmail = (value: string) => {
    if (!value) {
      setError('Email is required');
    } else if (!/\S+@\S+\.\S+/.test(value)) {
      setError('Please enter a valid email address');
    } else {
      setError('');
    }
  };
  
  return (
    <Input
      label="Email Address"
      type="email"
      value={email}
      onChange={(e) => {
        setEmail(e.target.value);
        validateEmail(e.target.value);
      }}
      error={error}
      required
    />
  );
}
```

### Form Integration

```tsx
import { useForm } from 'react-hook-form';

function FormExample() {
  const { register, handleSubmit, formState: { errors } } = useForm();
  
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Input
        label="First Name"
        {...register('firstName', { required: 'First name is required' })}
        error={errors.firstName?.message}
      />
      
      <Input
        label="Email"
        type="email"
        {...register('email', { 
          required: 'Email is required',
          pattern: {
            value: /\S+@\S+\.\S+/,
            message: 'Please enter a valid email'
          }
        })}
        error={errors.email?.message}
      />
      
      <Button type="submit">Submit</Button>
    </form>
  );
}
```

## Accessibility

### Keyboard Navigation

- **Tab**: Focus the input
- **Shift+Tab**: Focus previous element
- **Enter**: Submit form (if in form)
- **Escape**: Clear input (for search inputs)

### Screen Reader Support

```tsx
// Basic accessibility
<Input
  label="Email Address"
  type="email"
  required
  aria-describedby="email-help"
/>
<div id="email-help">
  We'll use this to send you important updates
</div>

// Error states
<Input
  label="Password"
  type="password"
  error="Password must be at least 8 characters"
  aria-invalid="true"
/>

// Complex descriptions
<Input
  label="Credit Card Number"
  type="text"
  pattern="[0-9\s]{13,19}"
  aria-describedby="cc-help cc-format"
/>
<div id="cc-help">Enter your 16-digit credit card number</div>
<div id="cc-format">Format: 1234 5678 9012 3456</div>
```

### ARIA Attributes

The Input component automatically handles:

- `aria-describedby`: Links to helper text and error messages
- `aria-invalid`: Set to "true" when there's an error
- `aria-required`: Set when the `required` prop is used
- `role="alert"`: Applied to error messages
- `aria-live="polite"`: Applied to error messages for screen reader announcements

### Focus Management

- Visible focus rings using `focus:ring-2 focus:ring-brand-accent`
- Focus offset for better visibility: `focus:ring-offset-2`
- Support for `focus-visible` for keyboard-only focus
- Proper focus restoration after modal interactions

## Testing

### Unit Tests

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Input } from '@/components/ui/Input';

describe('Input', () => {
  it('renders with label and placeholder', () => {
    render(
      <Input 
        label="Email" 
        placeholder="Enter email" 
      />
    );
    
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter email')).toBeInTheDocument();
  });
  
  it('handles value changes', async () => {
    const user = userEvent.setup();
    const handleChange = jest.fn();
    
    render(
      <Input 
        label="Name" 
        onChange={handleChange}
      />
    );
    
    const input = screen.getByLabelText('Name');
    await user.type(input, 'John Doe');
    
    expect(handleChange).toHaveBeenCalledTimes(8); // One for each character
    expect(input).toHaveValue('John Doe');
  });
  
  it('shows error state', () => {
    render(
      <Input 
        label="Email" 
        error="Invalid email address"
      />
    );
    
    const input = screen.getByLabelText('Email');
    const error = screen.getByRole('alert');
    
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(error).toHaveTextContent('Invalid email address');
  });
  
  it('toggles password visibility', async () => {
    const user = userEvent.setup();
    
    render(
      <Input 
        label="Password" 
        type="password"
        showPasswordToggle
      />
    );
    
    const input = screen.getByLabelText('Password');
    const toggle = screen.getByRole('button', { name: 'Show password' });
    
    expect(input).toHaveAttribute('type', 'password');
    
    await user.click(toggle);
    
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeInTheDocument();
  });
});
```

### Accessibility Tests

```tsx
import { render } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { Input } from '@/components/ui/Input';

expect.extend(toHaveNoViolations);

describe('Input Accessibility', () => {
  it('should not have accessibility violations', async () => {
    const { container } = render(
      <div>
        <Input label="Name" placeholder="Enter name" />
        <Input label="Email" type="email" error="Invalid email" />
        <Input label="Password" type="password" showPasswordToggle />
      </div>
    );
    
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
  
  it('associates label with input', () => {
    render(<Input label="Email Address" />);
    
    const input = screen.getByLabelText('Email Address');
    const label = screen.getByText('Email Address');
    
    expect(input).toHaveAttribute('id');
    expect(label).toHaveAttribute('for', input.getAttribute('id'));
  });
  
  it('associates helper text with input', () => {
    render(
      <Input 
        label="Password" 
        helperText="Must be 8+ characters"
      />
    );
    
    const input = screen.getByLabelText('Password');
    const helperText = screen.getByText('Must be 8+ characters');
    
    expect(input).toHaveAttribute('aria-describedby');
    expect(helperText).toHaveAttribute('id', input.getAttribute('aria-describedby'));
  });
});
```

## Common Patterns

### Search Input

```tsx
import { Search, X } from 'lucide-react';

function SearchInput() {
  const [query, setQuery] = useState('');
  
  return (
    <Input
      label="Search Projects"
      type="search"
      leftIcon={Search}
      rightIcon={query ? X : undefined}
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder="Type to search..."
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setQuery('');
        }
      }}
    />
  );
}
```

### Auto-complete Input

```tsx
function AutoCompleteInput() {
  const [value, setValue] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  
  return (
    <div className="relative">
      <Input
        label="Project Name"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          // Fetch suggestions based on value
        }}
        placeholder="Start typing..."
        role="combobox"
        aria-expanded={suggestions.length > 0}
        aria-autocomplete="list"
      />
      
      {suggestions.length > 0 && (
        <ul className="absolute z-10 w-full bg-white border border-brand-gray/30 rounded-lg mt-1 max-h-60 overflow-auto">
          {suggestions.map((suggestion, index) => (
            <li
              key={index}
              className="px-4 py-2 hover:bg-brand-gray/10 cursor-pointer"
              onClick={() => setValue(suggestion)}
            >
              {suggestion}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

### File Input Wrapper

```tsx
import { Upload } from 'lucide-react';

function FileInputWrapper() {
  const [fileName, setFileName] = useState('');
  
  return (
    <div>
      <Input
        label="Upload File"
        leftIcon={Upload}
        value={fileName}
        placeholder="No file selected"
        readOnly
        onClick={() => document.getElementById('file-input')?.click()}
        className="cursor-pointer"
      />
      <input
        id="file-input"
        type="file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          setFileName(file ? file.name : '');
        }}
      />
    </div>
  );
}
```

## Performance

### Bundle Size
- Base component: ~3KB gzipped
- With icons: ~4KB gzipped
- Tree-shakeable when using individual imports

### Runtime Performance
- Uses React.forwardRef for ref forwarding
- Minimal re-renders with proper state management
- Debounced validation for better UX

### Optimization Tips

```tsx
// Debounce validation for better performance
import { useDebouncedCallback } from 'use-debounce';

function OptimizedInput() {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  
  const debouncedValidation = useDebouncedCallback(
    (value: string) => {
      // Perform validation
      validateValue(value).then(setError);
    },
    300
  );
  
  return (
    <Input
      label="Email"
      value={value}
      onChange={(e) => {
        setValue(e.target.value);
        debouncedValidation(e.target.value);
      }}
      error={error}
    />
  );
}
```

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+
- iOS Safari 14+
- Android Chrome 90+

## Related Components

- [Button](./Button.md) - Often used with inputs in forms
- [Select](./Select.md) - Alternative input for predefined options
- [Checkbox](./Checkbox.md) - Boolean input alternative
- [Modal](./Modal.md) - Often contains input forms
- [Card](./Card.md) - Container for input forms