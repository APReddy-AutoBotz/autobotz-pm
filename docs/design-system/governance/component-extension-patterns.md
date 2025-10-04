# Component Extension Patterns

This guide provides clear patterns and guidelines for extending design system components while maintaining consistency, accessibility, and brand alignment.

## Table of Contents

- [Extension Principles](#extension-principles)
- [Approved Extension Patterns](#approved-extension-patterns)
- [Component Composition](#component-composition)
- [Custom Variants](#custom-variants)
- [Token Extensions](#token-extensions)
- [Anti-Patterns](#anti-patterns)
- [Review Process](#review-process)

## Extension Principles

### 1. Consistency First
All extensions must maintain visual and behavioral consistency with the existing design system.

### 2. Accessibility by Default
Extensions must meet or exceed WCAG 2.1 AA standards and maintain keyboard navigation patterns.

### 3. Token-Based Design
Use design tokens exclusively - no raw values or custom colors outside the token system.

### 4. Composable Architecture
Prefer composition over modification when extending functionality.

### 5. Backward Compatibility
Extensions should not break existing implementations or require migration.

## Approved Extension Patterns

### Pattern 1: Component Composition

**Use Case**: Creating complex components by combining existing ones.

```tsx
// ✅ APPROVED: Compose existing components
import { Card, Button, Badge, Avatar } from '@autobotz/ui';

function ProjectCard({ project, onEdit, onDelete }) {
  return (
    <Card>
      <Card.Header>
        <div className="flex items-start justify-between">
          <div>
            <Card.Title>{project.name}</Card.Title>
            <Card.Description>{project.description}</Card.Description>
          </div>
          <Badge variant={project.status === 'active' ? 'success' : 'secondary'}>
            {project.status}
          </Badge>
        </div>
      </Card.Header>
      
      <Card.Content>
        <div className="flex items-center gap-2">
          <Avatar size="sm" src={project.owner.avatar} />
          <span className="text-sm text-brand-gray">{project.owner.name}</span>
        </div>
      </Card.Content>
      
      <Card.Footer>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={onEdit}>
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={onDelete}>
            Delete
          </Button>
        </div>
      </Card.Footer>
    </Card>
  );
}
```

**Guidelines**:
- Use existing components as building blocks
- Maintain component hierarchy and structure
- Apply consistent spacing using design tokens
- Preserve accessibility patterns

### Pattern 2: Wrapper Components

**Use Case**: Adding domain-specific logic while preserving core component behavior.

```tsx
// ✅ APPROVED: Wrapper with domain logic
import { Input } from '@autobotz/ui';
import { useState, useEffect } from 'react';

interface ProjectNameInputProps {
  value: string;
  onChange: (value: string) => void;
  existingNames?: string[];
}

function ProjectNameInput({ value, onChange, existingNames = [] }: ProjectNameInputProps) {
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (value && existingNames.includes(value.toLowerCase())) {
      setError('A project with this name already exists');
    } else if (value && value.length < 3) {
      setError('Project name must be at least 3 characters');
    } else {
      setError(undefined);
    }
  }, [value, existingNames]);

  return (
    <Input
      label="Project Name"
      placeholder="Enter a unique project name"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={error}
      helperText="Choose a descriptive name for your project"
      required
    />
  );
}
```

**Guidelines**:
- Wrap core components with domain-specific validation
- Pass through all original props
- Add domain logic without modifying core behavior
- Maintain original accessibility features

### Pattern 3: Slot-Based Extensions

**Use Case**: Adding customizable areas to existing components.

```tsx
// ✅ APPROVED: Slot-based extension
import { Card, Button } from '@autobotz/ui';

interface EnhancedCardProps {
  children: React.ReactNode;
  title: string;
  description?: string;
  headerActions?: React.ReactNode;
  footerActions?: React.ReactNode;
  className?: string;
}

function EnhancedCard({ 
  children, 
  title, 
  description, 
  headerActions, 
  footerActions,
  className 
}: EnhancedCardProps) {
  return (
    <Card className={className}>
      <Card.Header>
        <div className="flex items-start justify-between">
          <div>
            <Card.Title>{title}</Card.Title>
            {description && <Card.Description>{description}</Card.Description>}
          </div>
          {headerActions && (
            <div className="flex gap-2">
              {headerActions}
            </div>
          )}
        </div>
      </Card.Header>
      
      <Card.Content>
        {children}
      </Card.Content>
      
      {footerActions && (
        <Card.Footer>
          <div className="flex gap-2 justify-end">
            {footerActions}
          </div>
        </Card.Footer>
      )}
    </Card>
  );
}

// Usage
function ProjectOverview() {
  return (
    <EnhancedCard
      title="Project Statistics"
      description="Overview of project metrics"
      headerActions={
        <Button variant="ghost" size="sm">
          Refresh
        </Button>
      }
      footerActions={
        <>
          <Button variant="secondary">Export</Button>
          <Button>View Details</Button>
        </>
      }
    >
      {/* Chart or statistics content */}
    </EnhancedCard>
  );
}
```

**Guidelines**:
- Use slots for customizable areas
- Maintain consistent layout patterns
- Provide sensible defaults
- Document slot purposes and constraints

### Pattern 4: Hook-Based Extensions

**Use Case**: Adding reusable logic that works with existing components.

```tsx
// ✅ APPROVED: Custom hook for component logic
import { useState, useCallback } from 'react';
import { Toast } from '@autobotz/ui';

interface UseFormSubmissionOptions {
  onSuccess?: (data: any) => void;
  onError?: (error: Error) => void;
  successMessage?: string;
  errorMessage?: string;
}

function useFormSubmission<T>(
  submitFn: (data: T) => Promise<any>,
  options: UseFormSubmissionOptions = {}
) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  const submit = useCallback(async (data: T) => {
    setIsSubmitting(true);
    setError(undefined);

    try {
      const result = await submitFn(data);
      
      if (options.successMessage) {
        Toast.success(options.successMessage);
      }
      
      options.onSuccess?.(result);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      
      if (options.errorMessage) {
        Toast.error(options.errorMessage);
      }
      
      options.onError?.(err as Error);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  }, [submitFn, options]);

  return {
    submit,
    isSubmitting,
    error,
    clearError: () => setError(undefined)
  };
}

// Usage with existing components
function ProjectForm() {
  const [formData, setFormData] = useState({ name: '', description: '' });
  
  const { submit, isSubmitting, error } = useFormSubmission(
    async (data) => await createProject(data),
    {
      successMessage: 'Project created successfully!',
      errorMessage: 'Failed to create project'
    }
  );

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      submit(formData);
    }}>
      <Input
        label="Project Name"
        value={formData.name}
        onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
        error={error}
      />
      
      <Button type="submit" loading={isSubmitting}>
        Create Project
      </Button>
    </form>
  );
}
```

**Guidelines**:
- Extract reusable logic into custom hooks
- Work seamlessly with existing components
- Provide clear, typed interfaces
- Handle loading and error states consistently

## Component Composition

### Composition Hierarchy

```tsx
// ✅ APPROVED: Proper composition hierarchy
function TaskManagementPage() {
  return (
    <PageLayout>
      <PageHeader
        title="Task Management"
        subtitle="Organize and track your team's work"
        actions={
          <Button leftIcon={Plus}>New Task</Button>
        }
      />
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <TaskList tasks={tasks} />
        </div>
        
        <div>
          <TaskFilters onFilterChange={handleFilterChange} />
        </div>
      </div>
    </PageLayout>
  );
}

function TaskList({ tasks }) {
  return (
    <Card>
      <Card.Header>
        <Card.Title>Active Tasks</Card.Title>
        <Card.Description>
          {tasks.length} tasks in progress
        </Card.Description>
      </Card.Header>
      
      <Card.Content>
        <div className="space-y-3">
          {tasks.map(task => (
            <TaskCard key={task.id} task={task} />
          ))}
        </div>
      </Card.Content>
    </Card>
  );
}
```

### Layout Composition

```tsx
// ✅ APPROVED: Consistent layout patterns
function DashboardGrid({ children }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {children}
    </div>
  );
}

function MetricCard({ title, value, change, icon: Icon }) {
  return (
    <Card>
      <Card.Content className="flex items-center gap-4 p-6">
        <div className="p-3 bg-brand-accent/10 rounded-lg">
          <Icon className="w-6 h-6 text-brand-accent" />
        </div>
        <div>
          <p className="text-2xl font-bold text-brand-primary">{value}</p>
          <p className="text-sm text-brand-gray">{title}</p>
          {change && (
            <p className={cn(
              "text-xs",
              change > 0 ? "text-state-success" : "text-state-danger"
            )}>
              {change > 0 ? '+' : ''}{change}%
            </p>
          )}
        </div>
      </Card.Content>
    </Card>
  );
}
```

## Custom Variants

### Adding New Variants

When existing variants don't meet specific needs, follow this pattern:

```tsx
// ✅ APPROVED: Extending variants through composition
import { Button, ButtonProps } from '@autobotz/ui';
import { cn } from '@/utils/cn';

interface ExtendedButtonProps extends Omit<ButtonProps, 'variant'> {
  variant?: ButtonProps['variant'] | 'brand' | 'outline-brand';
}

function ExtendedButton({ variant, className, ...props }: ExtendedButtonProps) {
  const customVariants = {
    brand: 'bg-brand-primary text-brand-paper hover:bg-brand-primary/90',
    'outline-brand': 'border-2 border-brand-primary text-brand-primary hover:bg-brand-primary hover:text-brand-paper'
  };

  if (variant && variant in customVariants) {
    return (
      <button
        className={cn(
          // Base button styles from design system
          'inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors',
          'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2',
          'disabled:opacity-50 disabled:pointer-events-none',
          'h-10 px-4 py-2', // Default size
          customVariants[variant],
          className
        )}
        {...props}
      />
    );
  }

  return <Button variant={variant as ButtonProps['variant']} className={className} {...props} />;
}
```

**Guidelines for Custom Variants**:
- Extend through composition, not modification
- Maintain accessibility patterns (focus rings, disabled states)
- Use design tokens exclusively
- Document new variants thoroughly
- Consider proposing successful variants for inclusion in core system

## Token Extensions

### Extending Color Tokens

```tsx
// ✅ APPROVED: Extending tokens through Tailwind config
// tailwind.config.js
module.exports = {
  presets: [
    require('@autobotz/ui/tailwind-preset')
  ],
  theme: {
    extend: {
      colors: {
        // Domain-specific color extensions
        project: {
          active: '#10B981',    // Maps to state.success
          paused: '#F59E0B',    // Maps to state.warn
          archived: '#6B7280'   // Maps to brand.gray
        },
        priority: {
          low: '#10B981',       // Maps to state.success
          medium: '#F59E0B',    // Maps to state.warn
          high: '#EF4444',      // Maps to state.danger
          urgent: '#DC2626'     // Darker red for urgent
        }
      }
    }
  }
}
```

### Custom Spacing Extensions

```tsx
// ✅ APPROVED: Domain-specific spacing
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      spacing: {
        // Card-specific spacing
        'card-sm': '1rem',    // 16px - Small card padding
        'card-md': '1.5rem',  // 24px - Default card padding
        'card-lg': '2rem',    // 32px - Large card padding
        
        // Layout-specific spacing
        'sidebar': '16rem',   // 256px - Sidebar width
        'header': '4rem'      // 64px - Header height
      }
    }
  }
}
```

## Anti-Patterns

### ❌ DON'T: Modify Core Components

```tsx
// ❌ WRONG: Modifying core component internals
import { Button } from '@autobotz/ui';

// Don't override internal styles
const CustomButton = styled(Button)`
  background: #custom-color !important;
  border-radius: 20px !important;
`;

// Don't modify component props directly
Button.defaultProps = {
  variant: 'custom' // This breaks the design system
};
```

### ❌ DON'T: Use Raw Values

```tsx
// ❌ WRONG: Using raw colors and spacing
function CustomCard() {
  return (
    <div 
      className="p-[18px] bg-[#1a1a1a] text-[#ffffff] rounded-[12px]"
      style={{ 
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        border: '1px solid #333333'
      }}
    >
      Content
    </div>
  );
}

// ✅ CORRECT: Using design tokens
function CustomCard() {
  return (
    <div className="p-6 bg-brand-surface text-brand-paper rounded-lg shadow-elev-1 border border-brand-gray/20">
      Content
    </div>
  );
}
```

### ❌ DON'T: Break Accessibility

```tsx
// ❌ WRONG: Breaking accessibility patterns
function CustomButton({ onClick, children }) {
  return (
    <div 
      onClick={onClick}
      className="cursor-pointer bg-brand-accent text-brand-primary p-2 rounded"
    >
      {children}
    </div>
  );
}

// ✅ CORRECT: Maintaining accessibility
function CustomButton({ onClick, children, ...props }) {
  return (
    <Button onClick={onClick} {...props}>
      {children}
    </Button>
  );
}
```

### ❌ DON'T: Create Inconsistent Patterns

```tsx
// ❌ WRONG: Inconsistent component structure
function InconsistentCard() {
  return (
    <div className="border rounded p-4">
      <div className="font-bold mb-2">Title</div>
      <div>Content</div>
      <div className="mt-4 text-right">
        <button>Action</button>
      </div>
    </div>
  );
}

// ✅ CORRECT: Following established patterns
function ConsistentCard() {
  return (
    <Card>
      <Card.Header>
        <Card.Title>Title</Card.Title>
      </Card.Header>
      <Card.Content>
        Content
      </Card.Content>
      <Card.Footer>
        <Button>Action</Button>
      </Card.Footer>
    </Card>
  );
}
```

## Review Process

### Extension Review Checklist

Before implementing any extension, ensure it meets these criteria:

#### Design Consistency
- [ ] Uses design tokens exclusively
- [ ] Follows established visual patterns
- [ ] Maintains brand alignment
- [ ] Consistent with existing component hierarchy

#### Accessibility
- [ ] Meets WCAG 2.1 AA standards
- [ ] Supports keyboard navigation
- [ ] Provides proper ARIA labels
- [ ] Works with screen readers
- [ ] Maintains focus management

#### Technical Quality
- [ ] TypeScript types are complete and accurate
- [ ] Component is properly tested
- [ ] Performance impact is minimal
- [ ] Bundle size increase is justified
- [ ] No breaking changes to existing code

#### Documentation
- [ ] Usage examples are provided
- [ ] Props and APIs are documented
- [ ] Accessibility features are explained
- [ ] Migration guide (if needed) is included

### Approval Process

1. **Self-Review**: Complete the checklist above
2. **Peer Review**: Have another developer review the extension
3. **Design Review**: Get approval from design team for visual changes
4. **Accessibility Review**: Validate accessibility compliance
5. **Design System Team Review**: Final approval from design system maintainers

### Documentation Requirements

Every extension must include:

```markdown
# Component Extension: [Name]

## Purpose
Brief description of why this extension was needed.

## Usage
```tsx
// Code examples showing how to use the extension
```

## Props
| Prop | Type | Default | Description |
|------|------|---------|-------------|
| ... | ... | ... | ... |

## Accessibility
- Keyboard navigation: [description]
- Screen reader support: [description]
- ARIA attributes: [list]

## Design Tokens Used
- Colors: [list of tokens]
- Spacing: [list of tokens]
- Typography: [list of tokens]

## Testing
- Unit tests: [location]
- Accessibility tests: [location]
- Visual regression tests: [location]
```

---

## Getting Help

### Resources
- [Design System Documentation](../README.md)
- [Component Guidelines](../components/README.md)
- [Accessibility Standards](../accessibility/README.md)

### Support Channels
- **Slack**: #design-system
- **Office Hours**: Tuesdays 2-3 PM EST
- **Email**: design-system@autobotz.com

### Contribution Process
See [Contributing Guidelines](./contributing.md) for information on proposing extensions for inclusion in the core design system.

---

**Last Updated**: December 2024  
**Version**: 1.0.0  
**Maintained by**: AutoBotZ Design System Team