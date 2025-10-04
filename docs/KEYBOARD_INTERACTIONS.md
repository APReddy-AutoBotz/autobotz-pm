# Keyboard Interaction Standards

> **Comprehensive keyboard navigation and interaction patterns for the AutoBotZ PM design system**

## Overview

Keyboard accessibility is fundamental to creating inclusive user experiences. This document outlines the standard keyboard interactions, focus management patterns, and implementation guidelines for all components in the AutoBotZ PM design system.

## Global Keyboard Shortcuts

### Application-Level Shortcuts

| Shortcut | Action | Context |
|----------|--------|---------|
| `⌘K` / `Ctrl+K` | Open Command Palette | Global |
| `?` | Show Keyboard Shortcuts Help | Global |
| `G` then `P` | Go to Projects | Global |
| `G` then `B` | Go to Boards | Global |
| `G` then `D` | Go to Dashboard | Global |
| `N` | Create New (context-dependent) | Global |
| `/` | Focus Search | Global |
| `Esc` | Close Modal/Drawer/Dropdown | Global |

### Navigation Shortcuts

| Shortcut | Action | Context |
|----------|--------|---------|
| `Tab` | Move to next focusable element | Global |
| `Shift+Tab` | Move to previous focusable element | Global |
| `Enter` | Activate focused element | Global |
| `Space` | Activate buttons, toggle checkboxes | Global |
| `Arrow Keys` | Navigate within components | Component-specific |

## Component-Specific Interactions

### Button Component

```tsx
// Standard button interactions
<Button onKeyDown={handleKeyDown}>
  Save Changes
</Button>

// Implementation
const handleKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    handleClick();
  }
};
```

**Keyboard Behavior:**
- `Enter` or `Space`: Activate button
- `Tab`: Move focus to/from button
- Focus indicator: Visible focus ring using `shadow-focus` token

### Input Components

```tsx
// Text input with keyboard support
<Input
  label="Project Name"
  onKeyDown={handleInputKeyDown}
  aria-describedby="project-name-help"
/>

// Implementation
const handleInputKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    // Submit form or move to next field
    handleSubmit();
  }
  if (event.key === 'Escape') {
    // Clear input or cancel editing
    handleCancel();
  }
};
```

**Keyboard Behavior:**
- `Enter`: Submit form or move to next field
- `Escape`: Clear input or cancel editing
- `Tab`: Move to next form field
- `Shift+Tab`: Move to previous form field
- Arrow keys: Navigate within text

### Modal Component

```tsx
// Modal with proper focus management
<Modal open={isOpen} onOpenChange={setIsOpen}>
  <Modal.Content>
    <Modal.Header>
      <Modal.Title>Edit Project</Modal.Title>
      <Modal.CloseButton /> {/* Focusable close button */}
    </Modal.Header>
    <Modal.Body>
      <Input autoFocus label="Project Name" />
    </Modal.Body>
    <Modal.Footer>
      <Button variant="secondary" onClick={handleCancel}>
        Cancel
      </Button>
      <Button onClick={handleSave}>
        Save
      </Button>
    </Modal.Footer>
  </Modal.Content>
</Modal>
```

**Focus Management:**
1. **Opening**: Focus moves to first focusable element (usually close button or first input)
2. **Tab Trapping**: Focus cycles within modal content
3. **Closing**: Focus returns to trigger element
4. **Escape**: Closes modal and returns focus

**Keyboard Behavior:**
- `Escape`: Close modal
- `Tab`: Cycle through focusable elements within modal
- `Shift+Tab`: Reverse cycle through focusable elements

### Dropdown/Select Component

```tsx
// Dropdown with keyboard navigation
<Select
  label="Project Status"
  options={statusOptions}
  onKeyDown={handleSelectKeyDown}
/>

// Implementation
const handleSelectKeyDown = (event: KeyboardEvent) => {
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault();
      openDropdown();
      focusNextOption();
      break;
    case 'ArrowUp':
      event.preventDefault();
      openDropdown();
      focusPreviousOption();
      break;
    case 'Enter':
    case ' ':
      event.preventDefault();
      toggleDropdown();
      break;
    case 'Escape':
      closeDropdown();
      break;
  }
};
```

**Keyboard Behavior:**
- `Enter` or `Space`: Open/close dropdown
- `Arrow Down`: Open dropdown and move to next option
- `Arrow Up`: Open dropdown and move to previous option
- `Escape`: Close dropdown
- `Home`: Move to first option
- `End`: Move to last option
- `Type-ahead`: Jump to option starting with typed character

### Tabs Component

```tsx
// Tabs with keyboard navigation
<Tabs defaultValue="details" onKeyDown={handleTabsKeyDown}>
  <Tabs.List role="tablist">
    <Tabs.Trigger value="details">Details</Tabs.Trigger>
    <Tabs.Trigger value="comments">Comments</Tabs.Trigger>
    <Tabs.Trigger value="history">History</Tabs.Trigger>
  </Tabs.List>
  <Tabs.Content value="details">
    {/* Tab content */}
  </Tabs.Content>
</Tabs>
```

**Keyboard Behavior:**
- `Arrow Left/Right`: Navigate between tabs
- `Home`: Move to first tab
- `End`: Move to last tab
- `Enter` or `Space`: Activate focused tab
- `Tab`: Move focus into tab content

### Table Component

```tsx
// Data table with keyboard navigation
<Table onKeyDown={handleTableKeyDown}>
  <Table.Header>
    <Table.Row>
      <Table.Head>Name</Table.Head>
      <Table.Head>Status</Table.Head>
      <Table.Head>Actions</Table.Head>
    </Table.Row>
  </Table.Header>
  <Table.Body>
    {data.map((row) => (
      <Table.Row key={row.id} tabIndex={0}>
        <Table.Cell>{row.name}</Table.Cell>
        <Table.Cell>{row.status}</Table.Cell>
        <Table.Cell>
          <Button size="sm">Edit</Button>
        </Table.Cell>
      </Table.Row>
    ))}
  </Table.Body>
</Table>
```

**Keyboard Behavior:**
- `Arrow Up/Down`: Navigate between rows
- `Arrow Left/Right`: Navigate between cells
- `Enter`: Activate row or focused element
- `Tab`: Move to next focusable element in table
- `Home`: Move to first row/cell
- `End`: Move to last row/cell

## Focus Management Patterns

### Focus Indicators

All focusable elements must have visible focus indicators:

```css
/* Focus ring token - applied automatically */
.focus-ring {
  @apply focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2;
}

/* Custom focus styles for specific components */
.custom-focus:focus {
  @apply outline-none ring-2 ring-brand-accent ring-offset-2 ring-offset-white;
}
```

### Focus Restoration

When modals or overlays close, focus should return to the triggering element:

```tsx
const Modal = ({ open, onOpenChange, children }) => {
  const triggerRef = useRef<HTMLElement | null>(null);
  
  useEffect(() => {
    if (open) {
      // Store the currently focused element
      triggerRef.current = document.activeElement as HTMLElement;
    } else if (triggerRef.current) {
      // Restore focus when modal closes
      triggerRef.current.focus();
    }
  }, [open]);
  
  // Modal implementation...
};
```

### Focus Trapping

Modals and drawers should trap focus within their content:

```tsx
import { useFocusTrap } from '@/hooks/useFocusTrap';

const Modal = ({ children }) => {
  const modalRef = useRef<HTMLDivElement>(null);
  
  useFocusTrap(modalRef, {
    enabled: true,
    returnFocusOnDeactivate: true
  });
  
  return (
    <div ref={modalRef} role="dialog" aria-modal="true">
      {children}
    </div>
  );
};
```

### Skip Links

Provide skip links for keyboard users to bypass repetitive content:

```tsx
const SkipLinks = () => (
  <div className="sr-only focus:not-sr-only">
    <a 
      href="#main-content"
      className="absolute top-4 left-4 z-50 px-4 py-2 bg-brand-accent text-white rounded focus:ring-2"
    >
      Skip to main content
    </a>
    <a 
      href="#navigation"
      className="absolute top-4 left-32 z-50 px-4 py-2 bg-brand-accent text-white rounded focus:ring-2"
    >
      Skip to navigation
    </a>
  </div>
);
```

## Implementation Guidelines

### Focus Order

Ensure logical focus order that matches visual layout:

```tsx
// Good: Logical tab order
<form>
  <Input label="First Name" tabIndex={1} />
  <Input label="Last Name" tabIndex={2} />
  <Input label="Email" tabIndex={3} />
  <Button type="submit" tabIndex={4}>Submit</Button>
</form>

// Better: Let browser handle natural tab order
<form>
  <Input label="First Name" />
  <Input label="Last Name" />
  <Input label="Email" />
  <Button type="submit">Submit</Button>
</form>
```

### ARIA Attributes

Use appropriate ARIA attributes to enhance keyboard navigation:

```tsx
// Dropdown with ARIA
<div role="combobox" aria-expanded={isOpen} aria-haspopup="listbox">
  <input
    role="textbox"
    aria-autocomplete="list"
    aria-controls="dropdown-list"
    aria-activedescendant={activeOptionId}
  />
  <ul id="dropdown-list" role="listbox">
    {options.map((option) => (
      <li
        key={option.id}
        id={option.id}
        role="option"
        aria-selected={option.selected}
      >
        {option.label}
      </li>
    ))}
  </ul>
</div>
```

### Custom Keyboard Handlers

Implement consistent keyboard handling across components:

```tsx
// Reusable keyboard handler hook
export const useKeyboardNavigation = (options: {
  onEnter?: () => void;
  onEscape?: () => void;
  onArrowUp?: () => void;
  onArrowDown?: () => void;
  onArrowLeft?: () => void;
  onArrowRight?: () => void;
}) => {
  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    switch (event.key) {
      case 'Enter':
        event.preventDefault();
        options.onEnter?.();
        break;
      case 'Escape':
        options.onEscape?.();
        break;
      case 'ArrowUp':
        event.preventDefault();
        options.onArrowUp?.();
        break;
      case 'ArrowDown':
        event.preventDefault();
        options.onArrowDown?.();
        break;
      case 'ArrowLeft':
        event.preventDefault();
        options.onArrowLeft?.();
        break;
      case 'ArrowRight':
        event.preventDefault();
        options.onArrowRight?.();
        break;
    }
  }, [options]);
  
  return { handleKeyDown };
};
```

## Testing Keyboard Accessibility

### Manual Testing

1. **Tab Navigation**: Navigate through entire interface using only Tab/Shift+Tab
2. **Focus Visibility**: Ensure all focused elements have visible indicators
3. **Keyboard Shortcuts**: Test all documented shortcuts work correctly
4. **Focus Trapping**: Verify modals trap focus appropriately
5. **Focus Restoration**: Confirm focus returns to correct elements

### Automated Testing

```tsx
// Example keyboard accessibility test
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '@/components/ui/Button';

describe('Button Keyboard Accessibility', () => {
  it('should activate on Enter key', () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Click me</Button>);
    
    const button = screen.getByRole('button');
    fireEvent.keyDown(button, { key: 'Enter' });
    
    expect(handleClick).toHaveBeenCalled();
  });
  
  it('should activate on Space key', () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Click me</Button>);
    
    const button = screen.getByRole('button');
    fireEvent.keyDown(button, { key: ' ' });
    
    expect(handleClick).toHaveBeenCalled();
  });
  
  it('should be focusable', () => {
    render(<Button>Click me</Button>);
    
    const button = screen.getByRole('button');
    button.focus();
    
    expect(button).toHaveFocus();
  });
});
```

## Common Patterns

### Form Navigation

```tsx
// Auto-advance to next field on Enter
const FormField = ({ onNext, ...props }) => {
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      onNext?.();
    }
  };
  
  return <Input onKeyDown={handleKeyDown} {...props} />;
};
```

### List Navigation

```tsx
// Arrow key navigation in lists
const NavigableList = ({ items, onSelect }) => {
  const [focusedIndex, setFocusedIndex] = useState(0);
  
  const handleKeyDown = (event) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setFocusedIndex((prev) => 
          Math.min(prev + 1, items.length - 1)
        );
        break;
      case 'ArrowUp':
        event.preventDefault();
        setFocusedIndex((prev) => Math.max(prev - 1, 0));
        break;
      case 'Enter':
        event.preventDefault();
        onSelect(items[focusedIndex]);
        break;
    }
  };
  
  return (
    <ul onKeyDown={handleKeyDown}>
      {items.map((item, index) => (
        <li
          key={item.id}
          tabIndex={index === focusedIndex ? 0 : -1}
          className={index === focusedIndex ? 'focused' : ''}
        >
          {item.label}
        </li>
      ))}
    </ul>
  );
};
```

---

## Resources

- [WCAG 2.1 Keyboard Guidelines](https://www.w3.org/WAI/WCAG21/Understanding/keyboard.html)
- [ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/)
- [WebAIM Keyboard Testing](https://webaim.org/articles/keyboard/)

**Version**: 2.0.0  
**Last Updated**: December 2024  
**Maintained by**: AutoBotZ Accessibility Team