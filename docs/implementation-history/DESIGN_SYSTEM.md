# AutoBotZ PM Design System

> **Enterprise-grade design system for modern project management**

A comprehensive design system built for scalability, accessibility, and developer experience. This system provides the foundation for consistent, high-quality user interfaces across the AutoBotZ PM platform.

## Table of Contents

- [Overview](#overview)
- [Design Tokens](#design-tokens)
- [Components](#components)
- [Layout System](#layout-system)
- [Accessibility Guidelines](#accessibility-guidelines)
- [Usage Patterns](#usage-patterns)
- [Governance](#governance)

## Overview

The AutoBotZ PM Design System is built on four core principles:

1. **Consistency** - Unified visual language across all touchpoints
2. **Accessibility** - WCAG 2.1 AA compliance by default
3. **Performance** - Optimized for speed and efficiency
4. **Developer Experience** - Clear APIs and comprehensive documentation

### Technology Stack

- **Tokens**: Tailwind CSS custom configuration
- **Components**: React + TypeScript
- **Styling**: Tailwind CSS with design tokens
- **Icons**: Lucide React
- **Fonts**: Inter (system fallbacks)

## Design Tokens

Design tokens are the atomic elements of our design system. They ensure consistency and enable systematic design decisions.

### Color System

Our color system is built around brand identity and functional states:

#### Brand Colors

```typescript
brand: {
  primary: '#0B2447',    // Deep Navy - Primary brand color
  surface: '#0F172A',    // Dark surface for elevated elements  
  elevated: '#132E57',   // Elevated surfaces and cards
  accent: '#FDB515',     // Gold accent for CTAs and highlights
  paper: '#F8FAFC',      // Light background paper color
  gray: '#6B7280'        // Neutral gray for text and borders
}
```

#### State Colors

```typescript
state: {
  success: '#10B981',    // Green for success states
  warn: '#F59E0B',       // Amber for warnings  
  danger: '#EF4444'      // Red for errors and destructive actions
}
```

#### Usage Guidelines

- **Primary**: Main brand elements, navigation, primary CTAs
- **Surface**: App backgrounds, elevated content areas
- **Elevated**: Cards, modals, dropdowns
- **Accent**: Interactive elements, highlights, secondary CTAs
- **Paper**: Marketing pages, light backgrounds
- **Gray**: Text, borders, subtle elements

### Typography

Our typography system uses Inter font family with systematic sizing and weights:

#### Font Sizes

```typescript
fontSize: {
  xs: ['0.75rem', { lineHeight: '1rem' }],      // 12px
  sm: ['0.875rem', { lineHeight: '1.25rem' }],  // 14px
  base: ['1rem', { lineHeight: '1.5rem' }],     // 16px
  lg: ['1.125rem', { lineHeight: '1.75rem' }],  // 18px
  xl: ['1.25rem', { lineHeight: '1.75rem' }],   // 20px
  '2xl': ['1.5rem', { lineHeight: '2rem' }],    // 24px
  '3xl': ['1.875rem', { lineHeight: '2.25rem' }] // 30px
}
```

#### Font Weights

```typescript
fontWeight: {
  normal: '400',    // Body text
  medium: '500',    // Emphasized text
  semibold: '600',  // Headings, labels
  bold: '700'       // Strong emphasis
}
```

### Spacing System

Consistent spacing creates visual rhythm and hierarchy:

```typescript
// Base spacing scale (rem units)
spacing: {
  0: '0',
  1: '0.25rem',   // 4px
  2: '0.5rem',    // 8px
  3: '0.75rem',   // 12px
  4: '1rem',      // 16px
  5: '1.25rem',   // 20px
  6: '1.5rem',    // 24px
  8: '2rem',      // 32px
  10: '2.5rem',   // 40px
  12: '3rem',     // 48px
  16: '4rem',     // 64px
  20: '5rem',     // 80px
  24: '6rem'      // 96px
}
```

### Elevation System

Shadows create depth and hierarchy:

```typescript
boxShadow: {
  'focus': '0 0 0 3px rgba(253, 181, 21, 0.3)',  // Focus rings
  'elev-1': '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
  'elev-2': '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
}
```

### Border Radius

Consistent corner rounding:

```typescript
borderRadius: {
  none: '0',
  sm: '0.125rem',   // 2px
  DEFAULT: '0.25rem', // 4px
  md: '0.375rem',   // 6px
  lg: '0.5rem',     // 8px
  xl: '0.75rem',    // 12px
  xl2: '1rem'       // 16px
}
```

## Components

Our component library provides consistent, accessible building blocks for user interfaces.

### Core Components

#### Button

The Button component supports multiple variants and states:

```tsx
import { Button } from '@/components/ui/Button';

// Primary CTA
<Button variant="primary">Save Changes</Button>

// Secondary action
<Button variant="secondary">Cancel</Button>

// Subtle action
<Button variant="ghost">Learn More</Button>

// Destructive action
<Button variant="danger">Delete</Button>

// With icons
<Button leftIcon={Plus}>Add Item</Button>

// Loading state
<Button loading>Saving...</Button>
```

**Variants:**
- `primary` - Main CTAs, uses `brand.accent`
- `secondary` - Secondary actions, outlined style
- `ghost` - Subtle actions, minimal styling
- `danger` - Destructive actions, uses `state.danger`

**Sizes:**
- `sm` - Compact buttons (32px height)
- `md` - Default buttons (40px height)
- `lg` - Prominent buttons (48px height)

#### Input

Form inputs with built-in validation and accessibility:

```tsx
import { Input } from '@/components/ui/Input';

// Basic input
<Input 
  label="Email Address"
  placeholder="Enter your email"
  type="email"
  required
/>

// With validation
<Input 
  label="Password"
  type="password"
  error="Password must be at least 8 characters"
  helperText="Use a strong, unique password"
/>

// With icon
<Input 
  label="Search"
  leftIcon={Search}
  placeholder="Search projects..."
/>
```

#### Card

Container component for grouping related content:

```tsx
import { Card } from '@/components/ui/Card';

<Card>
  <Card.Header>
    <Card.Title>Project Overview</Card.Title>
    <Card.Description>Track progress and metrics</Card.Description>
  </Card.Header>
  <Card.Content>
    {/* Card content */}
  </Card.Content>
  <Card.Footer>
    <Button>View Details</Button>
  </Card.Footer>
</Card>
```

#### Modal

Overlay component for focused interactions:

```tsx
import { Modal } from '@/components/ui/Modal';

<Modal open={isOpen} onOpenChange={setIsOpen}>
  <Modal.Content>
    <Modal.Header>
      <Modal.Title>Confirm Action</Modal.Title>
      <Modal.Description>
        This action cannot be undone.
      </Modal.Description>
    </Modal.Header>
    <Modal.Body>
      {/* Modal content */}
    </Modal.Body>
    <Modal.Footer>
      <Button variant="secondary" onClick={() => setIsOpen(false)}>
        Cancel
      </Button>
      <Button variant="danger" onClick={handleConfirm}>
        Delete
      </Button>
    </Modal.Footer>
  </Modal.Content>
</Modal>
```

### Layout Components

#### PageHeader

Standardized page headers with consistent structure:

```tsx
import { PageHeader } from '@/components/ui/PageHeader';

<PageHeader
  title="Project Dashboard"
  subtitle="Monitor progress and team activity"
  breadcrumbs={[
    { label: 'Projects', href: '/projects' },
    { label: 'My Project' }
  ]}
  actions={
    <Button leftIcon={Plus}>New Task</Button>
  }
/>
```

#### AppShell

Main application layout with navigation:

```tsx
import { AppShell } from '@/components/layout/AppShell';

<AppShell>
  <AppShell.Navigation>
    {/* Navigation items */}
  </AppShell.Navigation>
  <AppShell.Main>
    {/* Page content */}
  </AppShell.Main>
</AppShell>
```

### Page Templates

Pre-built page layouts for common patterns:

#### DashboardPage

```tsx
import { DashboardPage } from '@/pages/_templates/DashboardPage';

<DashboardPage
  title="Analytics Dashboard"
  subtitle="Performance insights and metrics"
  actions={<Button>Export Report</Button>}
>
  {/* Dashboard content */}
</DashboardPage>
```

#### CrudListPage

```tsx
import { CrudListPage } from '@/pages/_templates/CrudListPage';

<CrudListPage
  title="Projects"
  subtitle="Manage your projects"
  searchPlaceholder="Search projects..."
  filters={<ProjectFilters />}
  actions={<Button>New Project</Button>}
  data={projects}
  columns={columns}
/>
```

## Layout System

### Grid System

Use CSS Grid for complex layouts:

```css
/* 12-column grid */
.grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)); }

/* Common patterns */
.grid-cols-sidebar { grid-template-columns: 240px 1fr; }
.grid-cols-content { grid-template-columns: 1fr 320px; }
```

### Flexbox Patterns

Common flex utilities:

```css
/* Center content */
.flex-center { display: flex; align-items: center; justify-content: center; }

/* Space between */
.flex-between { display: flex; align-items: center; justify-content: space-between; }

/* Vertical stack */
.flex-col { display: flex; flex-direction: column; }
```

### Responsive Design

Mobile-first approach with consistent breakpoints:

```css
/* Breakpoints */
sm: '640px',   // Small devices
md: '768px',   // Medium devices  
lg: '1024px',  // Large devices
xl: '1280px',  // Extra large devices
2xl: '1536px'  // 2X large devices
```

## Accessibility Guidelines

### Focus Management

All interactive elements must have visible focus indicators:

```css
/* Focus ring token */
.focus-ring {
  @apply focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2;
}
```

### ARIA Labels

Provide accessible names for all interactive elements:

```tsx
// Icon-only buttons
<Button aria-label="Close dialog">
  <X className="w-4 h-4" />
</Button>

// Form inputs
<Input 
  label="Email"
  aria-describedby="email-help"
  required
/>
<div id="email-help">We'll never share your email</div>
```

### Keyboard Navigation

Support standard keyboard interactions:

- **Tab/Shift+Tab**: Navigate between focusable elements
- **Enter/Space**: Activate buttons and links
- **Escape**: Close modals and dropdowns
- **Arrow keys**: Navigate within components (tabs, menus)

### Screen Reader Support

Use semantic HTML and ARIA attributes:

```tsx
// Live regions for dynamic content
<div aria-live="polite" aria-atomic="true">
  {statusMessage}
</div>

// Landmark roles
<nav role="navigation" aria-label="Main navigation">
  {/* Navigation items */}
</nav>

<main role="main">
  {/* Page content */}
</main>
```

## Usage Patterns

### Component Composition

Build complex interfaces by composing simple components:

```tsx
// Good: Composable components
<Card>
  <Card.Header>
    <div className="flex items-center justify-between">
      <Card.Title>Task Details</Card.Title>
      <Badge variant="success">Complete</Badge>
    </div>
  </Card.Header>
  <Card.Content>
    <div className="space-y-4">
      <Input label="Task Name" value={task.name} />
      <Textarea label="Description" value={task.description} />
    </div>
  </Card.Content>
  <Card.Footer>
    <div className="flex gap-2">
      <Button variant="secondary">Cancel</Button>
      <Button>Save Changes</Button>
    </div>
  </Card.Footer>
</Card>
```

### State Management

Handle component states consistently:

```tsx
// Loading states
{isLoading ? (
  <Skeleton className="h-8 w-32" />
) : (
  <Button>Action</Button>
)}

// Error states
{error && (
  <Toast variant="error">
    {error.message}
  </Toast>
)}

// Empty states
{items.length === 0 ? (
  <EmptyState
    icon={Inbox}
    title="No items found"
    description="Get started by creating your first item"
    action={<Button>Create Item</Button>}
  />
) : (
  <ItemList items={items} />
)}
```

### Form Patterns

Consistent form layouts and validation:

```tsx
<form onSubmit={handleSubmit} className="space-y-6">
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    <Input
      label="First Name"
      name="firstName"
      required
      error={errors.firstName}
    />
    <Input
      label="Last Name"
      name="lastName"
      required
      error={errors.lastName}
    />
  </div>
  
  <Input
    label="Email Address"
    name="email"
    type="email"
    required
    error={errors.email}
    helperText="We'll use this for account notifications"
  />
  
  <div className="flex justify-end gap-3">
    <Button type="button" variant="secondary">
      Cancel
    </Button>
    <Button type="submit" loading={isSubmitting}>
      Save Changes
    </Button>
  </div>
</form>
```

## Governance

### Design System Evolution

#### Adding New Components

1. **Proposal**: Document the need and use cases
2. **Design**: Create designs following system principles
3. **Review**: Get approval from design system team
4. **Implementation**: Build with accessibility and testing
5. **Documentation**: Add to design system docs
6. **Adoption**: Communicate to development teams

#### Modifying Existing Components

1. **Impact Assessment**: Identify affected implementations
2. **Migration Plan**: Plan for breaking changes
3. **Backward Compatibility**: Maintain when possible
4. **Communication**: Notify teams of changes
5. **Timeline**: Provide reasonable migration period

### Quality Standards

#### Code Quality

- **TypeScript**: All components must be fully typed
- **Testing**: Unit tests for all components
- **Accessibility**: WCAG 2.1 AA compliance
- **Performance**: Optimized bundle size
- **Documentation**: Comprehensive examples

#### Design Quality

- **Consistency**: Follow established patterns
- **Accessibility**: Meet accessibility standards
- **Responsiveness**: Work across all devices
- **Performance**: Optimize for speed
- **Usability**: Test with real users

### Maintenance

#### Regular Reviews

- **Quarterly**: Review component usage and feedback
- **Annually**: Major version updates and improvements
- **Continuous**: Monitor performance and accessibility

#### Deprecation Process

1. **Notice**: 6-month advance notice
2. **Migration Guide**: Provide clear upgrade path
3. **Support**: Help teams migrate
4. **Removal**: Remove after migration period

### Training and Onboarding

#### Developer Onboarding

1. **Design System Overview**: Principles and architecture
2. **Component Library**: Usage patterns and examples
3. **Token System**: Design tokens and customization
4. **Best Practices**: Accessibility and performance
5. **Contribution**: How to contribute improvements

#### Resources

- **Documentation**: This comprehensive guide
- **Storybook**: Interactive component examples
- **Figma Library**: Design components and tokens
- **Slack Channel**: #design-system for questions
- **Office Hours**: Weekly Q&A sessions

---

## Getting Started

### Installation

```bash
# Install the design system
npm install @autobotz/ui

# Install peer dependencies
npm install react react-dom tailwindcss
```

### Configuration

```javascript
// tailwind.config.js
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx}',
    './node_modules/@autobotz/ui/**/*.{js,ts,jsx,tsx}'
  ],
  presets: [
    require('@autobotz/ui/tailwind-preset')
  ]
}
```

### Usage

```tsx
import { Button, Card, Input } from '@autobotz/ui';
import '@autobotz/ui/styles.css';

function App() {
  return (
    <Card>
      <Card.Header>
        <Card.Title>Welcome to AutoBotZ PM</Card.Title>
      </Card.Header>
      <Card.Content>
        <Input label="Get Started" placeholder="Enter your name" />
      </Card.Content>
      <Card.Footer>
        <Button>Continue</Button>
      </Card.Footer>
    </Card>
  );
}
```

---

**Version**: 2.0.0  
**Last Updated**: December 2024  
**Maintained by**: AutoBotZ Design System Team

For questions or contributions, please reach out to the design system team or visit our [documentation site](https://docs.autobotz.com/design-system).