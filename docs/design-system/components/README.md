# Component Library Documentation

Complete documentation for all AutoBotZ PM Design System components with interactive examples, accessibility guidelines, and usage patterns.

## Component Index

### Core Components

| Component | Description | Status | Accessibility |
|-----------|-------------|--------|---------------|
| [Button](./Button.md) | Primary interaction component with variants | ✅ Complete | WCAG 2.1 AA |
| [Input](./Input.md) | Form input with validation and states | ✅ Complete | WCAG 2.1 AA |
| [Card](./Card.md) | Flexible content container | ✅ Complete | WCAG 2.1 AA |
| [Modal](./Modal.md) | Overlay dialogs with focus management | ✅ Complete | WCAG 2.1 AA |
| [Checkbox](./Checkbox.md) | Boolean input with custom styling | ✅ Complete | WCAG 2.1 AA |
| [Select](./Select.md) | Dropdown selection component | ✅ Complete | WCAG 2.1 AA |

### Layout Components

| Component | Description | Status | Accessibility |
|-----------|-------------|--------|---------------|
| [PageHeader](./PageHeader.md) | Standardized page headers | ✅ Complete | WCAG 2.1 AA |
| [Table](./Table.md) | Data display with sorting and filtering | ✅ Complete | WCAG 2.1 AA |
| [Tabs](./Tabs.md) | Tab navigation component | ✅ Complete | WCAG 2.1 AA |

### Feedback Components

| Component | Description | Status | Accessibility |
|-----------|-------------|--------|---------------|
| [Toast](./Toast.md) | Notification messages | ✅ Complete | WCAG 2.1 AA |
| [Skeleton](./Skeleton.md) | Loading state placeholders | ✅ Complete | WCAG 2.1 AA |
| [Badge](./Badge.md) | Status and category indicators | ✅ Complete | WCAG 2.1 AA |

### Advanced Components

| Component | Description | Status | Accessibility |
|-----------|-------------|--------|---------------|
| [CommandPalette](./CommandPalette.md) | Global search and commands | ✅ Complete | WCAG 2.1 AA |
| [TaskDrawer](./TaskDrawer.md) | Task detail sidebar | ✅ Complete | WCAG 2.1 AA |
| [KanbanBoard](./KanbanBoard.md) | Drag-and-drop task board | ✅ Complete | WCAG 2.1 AA |
| [DocumentEditor](./DocumentEditor.md) | Rich text editor | ✅ Complete | WCAG 2.1 AA |

## Usage Guidelines

### Import Patterns

```tsx
// Individual component imports (recommended)
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

// Bulk imports (use sparingly)
import { Button, Input, Card } from '@/components/ui';
```

### Styling Guidelines

All components use design tokens exclusively:

```tsx
// ✅ Good - Uses design tokens
<Button className="bg-brand-accent text-white">
  Primary Action
</Button>

// ❌ Bad - Uses raw values
<Button className="bg-yellow-500 text-black">
  Primary Action
</Button>
```

### Accessibility Requirements

Every component must:

1. **Keyboard Navigation** - Support Tab, Enter, Space, Arrow keys
2. **Screen Reader** - Provide ARIA labels and descriptions
3. **Focus Management** - Visible focus indicators using `shadow-focus`
4. **Color Contrast** - Meet WCAG 2.1 AA standards (4.5:1 minimum)
5. **Motion Respect** - Honor `prefers-reduced-motion`

### Testing Guidelines

Each component should have:

1. **Unit Tests** - Component behavior and props
2. **Accessibility Tests** - axe-core integration
3. **Visual Tests** - Storybook visual regression
4. **Integration Tests** - Real usage scenarios

## Component Anatomy

### Standard Structure

```tsx
interface ComponentProps {
  // Required props first
  children: React.ReactNode;
  
  // Optional props with defaults
  variant?: 'primary' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  
  // Event handlers
  onClick?: () => void;
  
  // Styling props
  className?: string;
}

export function Component({
  children,
  variant = 'primary',
  size = 'md',
  disabled = false,
  onClick,
  className,
  ...props
}: ComponentProps) {
  return (
    <element
      className={cn(
        // Base styles
        'base-classes',
        // Variant styles
        variant === 'primary' && 'primary-classes',
        variant === 'secondary' && 'secondary-classes',
        // Size styles
        size === 'sm' && 'small-classes',
        size === 'md' && 'medium-classes',
        size === 'lg' && 'large-classes',
        // State styles
        disabled && 'disabled-classes',
        // Custom classes
        className
      )}
      disabled={disabled}
      onClick={onClick}
      {...props}
    >
      {children}
    </element>
  );
}
```

### Compound Components

For complex components, use compound patterns:

```tsx
export function Card({ children, className, ...props }: CardProps) {
  return (
    <div className={cn('card-base', className)} {...props}>
      {children}
    </div>
  );
}

Card.Header = function CardHeader({ children, className, ...props }: CardHeaderProps) {
  return (
    <div className={cn('card-header', className)} {...props}>
      {children}
    </div>
  );
};

Card.Content = function CardContent({ children, className, ...props }: CardContentProps) {
  return (
    <div className={cn('card-content', className)} {...props}>
      {children}
    </div>
  );
};

Card.Footer = function CardFooter({ children, className, ...props }: CardFooterProps) {
  return (
    <div className={cn('card-footer', className)} {...props}>
      {children}
    </div>
  );
};
```

## Performance Guidelines

### Bundle Optimization

- Use tree-shaking friendly exports
- Lazy load heavy components
- Minimize re-renders with React.memo
- Use CSS-in-JS sparingly

### Runtime Performance

- Avoid inline functions in render
- Use useCallback for event handlers
- Implement proper key props for lists
- Monitor component render counts

## Browser Support

| Browser | Version | Support Level |
|---------|---------|---------------|
| Chrome | 90+ | Full Support |
| Firefox | 88+ | Full Support |
| Safari | 14+ | Full Support |
| Edge | 90+ | Full Support |
| iOS Safari | 14+ | Full Support |
| Android Chrome | 90+ | Full Support |

## Migration Guide

When updating components:

1. **Check Breaking Changes** - Review component changelog
2. **Update Props** - Migrate deprecated props
3. **Test Thoroughly** - Run full test suite
4. **Update Documentation** - Keep examples current
5. **Communicate Changes** - Notify team of updates