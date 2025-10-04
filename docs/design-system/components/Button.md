# Button Component

The Button component is the primary interactive element in the AutoBotZ PM design system. It provides consistent styling, accessibility features, and multiple variants for different use cases.

## Overview

The Button component supports multiple variants, sizes, loading states, and accessibility features out of the box. It follows enterprise design standards and provides excellent keyboard and screen reader support.

## Import

```tsx
import { Button } from '@/components/ui/Button';
```

## Basic Usage

```tsx
function BasicExample() {
  return (
    <div className="flex gap-4">
      <Button>Default Button</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="danger">Delete</Button>
    </div>
  );
}
```

## API Reference

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `variant` | `'primary' \| 'secondary' \| 'ghost' \| 'danger'` | `'primary'` | Visual style variant |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | Button size |
| `loading` | `boolean` | `false` | Shows loading spinner and disables button |
| `disabled` | `boolean` | `false` | Disables the button |
| `leftIcon` | `React.ComponentType<{ className?: string }>` | - | Icon component to display on the left |
| `rightIcon` | `React.ComponentType<{ className?: string }>` | - | Icon component to display on the right |
| `children` | `React.ReactNode` | - | Button content |
| `className` | `string` | - | Additional CSS classes |
| `aria-label` | `string` | - | Accessible name for screen readers |
| `aria-describedby` | `string` | - | ID of element that describes the button |
| `aria-pressed` | `boolean` | - | For toggle buttons |
| `aria-expanded` | `boolean` | - | For buttons that control collapsible content |

### Variants

#### Primary
The primary variant uses the brand accent color and is intended for the main call-to-action on a page.

```tsx
<Button variant="primary">Save Changes</Button>
```

**Design Tokens Used:**
- Background: `bg-brand-accent`
- Text: `text-brand-primary`
- Border: `border-brand-accent`
- Hover: `hover:bg-brand-accent/90`

#### Secondary
The secondary variant provides a less prominent action while maintaining clear hierarchy.

```tsx
<Button variant="secondary">Cancel</Button>
```

**Design Tokens Used:**
- Background: `bg-transparent`
- Text: `text-brand-primary`
- Border: `border-brand-elevated`
- Hover: `hover:bg-brand-elevated`

#### Ghost
The ghost variant is used for subtle actions that don't need strong visual emphasis.

```tsx
<Button variant="ghost">Learn More</Button>
```

**Design Tokens Used:**
- Background: `bg-transparent`
- Text: `text-brand-gray`
- Border: `border-transparent`
- Hover: `hover:bg-brand-gray/10`

#### Danger
The danger variant is used for destructive actions like deleting items.

```tsx
<Button variant="danger">Delete Project</Button>
```

**Design Tokens Used:**
- Background: `bg-state-danger`
- Text: `text-white`
- Border: `border-state-danger`
- Hover: `hover:bg-state-danger/90`

### Sizes

#### Small (sm)
Compact buttons for tight spaces or secondary actions.

```tsx
<Button size="sm">Small Button</Button>
```

- Height: 36px minimum
- Padding: `px-3 py-2`
- Font: `text-xs`
- Icon: 12px (h-3 w-3)

#### Medium (md) - Default
Standard button size for most use cases.

```tsx
<Button size="md">Medium Button</Button>
```

- Height: 44px minimum (48px with border)
- Padding: `px-4 py-3`
- Font: `text-sm`
- Icon: 16px (h-4 w-4)

#### Large (lg)
Prominent buttons for primary actions or hero sections.

```tsx
<Button size="lg">Large Button</Button>
```

- Height: 52px minimum
- Padding: `px-6 py-4`
- Font: `text-base`
- Icon: 20px (h-5 w-5)

## Advanced Usage

### With Icons

```tsx
import { Plus, Download, ArrowRight } from 'lucide-react';

function IconExamples() {
  return (
    <div className="flex gap-4">
      {/* Left icon */}
      <Button leftIcon={Plus}>
        Add Item
      </Button>
      
      {/* Right icon */}
      <Button rightIcon={ArrowRight}>
        Continue
      </Button>
      
      {/* Icon only - requires aria-label */}
      <Button 
        leftIcon={Download} 
        aria-label="Download file"
        size="sm"
      />
    </div>
  );
}
```

### Loading States

```tsx
function LoadingExample() {
  const [loading, setLoading] = useState(false);
  
  const handleSave = async () => {
    setLoading(true);
    try {
      await saveData();
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <Button 
      loading={loading} 
      onClick={handleSave}
    >
      Save Changes
    </Button>
  );
}
```

### Form Integration

```tsx
function FormExample() {
  return (
    <form onSubmit={handleSubmit}>
      <div className="space-y-4">
        <Input label="Name" required />
        <Input label="Email" type="email" required />
        
        <div className="flex justify-end gap-3">
          <Button 
            type="button" 
            variant="secondary"
            onClick={() => router.back()}
          >
            Cancel
          </Button>
          <Button type="submit">
            Create Account
          </Button>
        </div>
      </div>
    </form>
  );
}
```

### Toggle Buttons

```tsx
function ToggleExample() {
  const [isPressed, setIsPressed] = useState(false);
  
  return (
    <Button
      variant={isPressed ? 'primary' : 'secondary'}
      aria-pressed={isPressed}
      onClick={() => setIsPressed(!isPressed)}
    >
      {isPressed ? 'Enabled' : 'Disabled'}
    </Button>
  );
}
```

## Accessibility

### Keyboard Navigation

- **Tab**: Focus the button
- **Enter/Space**: Activate the button
- **Escape**: Remove focus (when appropriate)

### Screen Reader Support

```tsx
// Icon-only buttons need aria-label
<Button leftIcon={Close} aria-label="Close dialog" />

// Buttons with additional context
<Button aria-describedby="save-help">
  Save Draft
</Button>
<div id="save-help">
  Your changes will be saved automatically
</div>

// Toggle buttons need aria-pressed
<Button 
  aria-pressed={isActive}
  onClick={() => setIsActive(!isActive)}
>
  {isActive ? 'Active' : 'Inactive'}
</Button>

// Buttons controlling collapsible content
<Button 
  aria-expanded={isExpanded}
  aria-controls="collapsible-content"
  onClick={() => setIsExpanded(!isExpanded)}
>
  {isExpanded ? 'Hide' : 'Show'} Details
</Button>
```

### Focus Management

The Button component includes:

- Visible focus rings using `focus:ring-2 focus:ring-brand-accent`
- Focus offset for better visibility: `focus:ring-offset-2`
- Support for `focus-visible` for keyboard-only focus
- Proper focus restoration after modal interactions

### Color Contrast

All button variants meet WCAG 2.1 AA standards:

- **Primary**: 4.5:1 contrast ratio
- **Secondary**: 4.5:1 contrast ratio  
- **Ghost**: 4.5:1 contrast ratio
- **Danger**: 4.5:1 contrast ratio

## Testing

### Unit Tests

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '@/components/ui/Button';

describe('Button', () => {
  it('renders with correct text', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument();
  });
  
  it('handles click events', () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Click me</Button>);
    
    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
  
  it('shows loading state', () => {
    render(<Button loading>Save</Button>);
    
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
  });
  
  it('supports icon-only buttons with aria-label', () => {
    const CloseIcon = () => <span>×</span>;
    render(<Button leftIcon={CloseIcon} aria-label="Close" />);
    
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });
});
```

### Accessibility Tests

```tsx
import { render } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { Button } from '@/components/ui/Button';

expect.extend(toHaveNoViolations);

describe('Button Accessibility', () => {
  it('should not have accessibility violations', async () => {
    const { container } = render(
      <div>
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
      </div>
    );
    
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
```

### Visual Regression Tests

```tsx
// Storybook stories for visual testing
export default {
  title: 'Components/Button',
  component: Button,
  parameters: {
    docs: {
      description: {
        component: 'Primary interactive component with multiple variants and states.'
      }
    }
  }
};

export const AllVariants = () => (
  <div className="flex gap-4">
    <Button variant="primary">Primary</Button>
    <Button variant="secondary">Secondary</Button>
    <Button variant="ghost">Ghost</Button>
    <Button variant="danger">Danger</Button>
  </div>
);

export const AllSizes = () => (
  <div className="flex items-center gap-4">
    <Button size="sm">Small</Button>
    <Button size="md">Medium</Button>
    <Button size="lg">Large</Button>
  </div>
);

export const WithIcons = () => (
  <div className="flex gap-4">
    <Button leftIcon={Plus}>Add Item</Button>
    <Button rightIcon={ArrowRight}>Continue</Button>
    <Button leftIcon={Download} aria-label="Download" />
  </div>
);

export const States = () => (
  <div className="flex gap-4">
    <Button>Normal</Button>
    <Button loading>Loading</Button>
    <Button disabled>Disabled</Button>
  </div>
);
```

## Common Patterns

### Button Groups

```tsx
function ButtonGroup() {
  return (
    <div className="flex gap-2">
      <Button variant="secondary">Cancel</Button>
      <Button>Save</Button>
    </div>
  );
}
```

### Confirmation Dialogs

```tsx
function ConfirmationDialog({ onConfirm, onCancel }) {
  return (
    <Modal>
      <Modal.Content>
        <Modal.Header>
          <Modal.Title>Confirm Action</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>Are you sure you want to delete this item?</p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            Delete
          </Button>
        </Modal.Footer>
      </Modal.Content>
    </Modal>
  );
}
```

### Loading Actions

```tsx
function AsyncAction() {
  const [loading, setLoading] = useState(false);
  
  const handleAction = async () => {
    setLoading(true);
    try {
      await performAction();
      toast.success('Action completed successfully');
    } catch (error) {
      toast.error('Action failed');
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <Button 
      loading={loading} 
      onClick={handleAction}
      disabled={!canPerformAction}
    >
      Perform Action
    </Button>
  );
}
```

## Migration Guide

### From v1.x to v2.x

```tsx
// Old API (v1.x)
<Button type="primary" small loading={true}>
  Save
</Button>

// New API (v2.x)
<Button variant="primary" size="sm" loading>
  Save
</Button>
```

### Breaking Changes

1. `type` prop renamed to `variant`
2. `small` prop replaced with `size="sm"`
3. Boolean `loading` prop (no need for `={true}`)
4. Removed `outline` variant (use `secondary`)
5. Added required `aria-label` for icon-only buttons

## Performance

### Bundle Size
- Base component: ~2KB gzipped
- With all variants: ~3KB gzipped
- Tree-shakeable when using individual imports

### Runtime Performance
- Uses React.forwardRef for ref forwarding
- Minimal re-renders with proper prop handling
- CSS-only animations for better performance

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+
- iOS Safari 14+
- Android Chrome 90+

## Related Components

- [Input](./Input.md) - Form inputs that often pair with buttons
- [Modal](./Modal.md) - Dialogs that commonly use button actions
- [Card](./Card.md) - Containers that often include button actions
- [Toast](./Toast.md) - Feedback that often results from button actions