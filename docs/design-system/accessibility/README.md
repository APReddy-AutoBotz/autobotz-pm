# Accessibility Guidelines

The AutoBotZ PM Design System is built with accessibility as a core principle. All components meet WCAG 2.1 AA standards and provide excellent support for keyboard navigation, screen readers, and assistive technologies.

## Table of Contents

- [Overview](#overview)
- [Standards and Compliance](#standards-and-compliance)
- [Keyboard Navigation](#keyboard-navigation)
- [Screen Reader Support](#screen-reader-support)
- [Focus Management](#focus-management)
- [Color and Contrast](#color-and-contrast)
- [Motion and Animation](#motion-and-animation)
- [Testing Guidelines](#testing-guidelines)
- [Component-Specific Guidelines](#component-specific-guidelines)

## Overview

### Accessibility Principles

Our design system follows the four principles of accessibility (POUR):

1. **Perceivable** - Information must be presentable in ways users can perceive
2. **Operable** - Interface components must be operable by all users
3. **Understandable** - Information and UI operation must be understandable
4. **Robust** - Content must be robust enough for various assistive technologies

### Target Standards

- **WCAG 2.1 AA** - All components meet Level AA standards
- **Section 508** - Compliant with US federal accessibility requirements
- **EN 301 549** - European accessibility standard compliance
- **ADA** - Americans with Disabilities Act compliance

## Standards and Compliance

### WCAG 2.1 AA Requirements

#### Level A Requirements (All Met)
- ✅ Non-text content has text alternatives
- ✅ Time-based media has alternatives
- ✅ Content is adaptable and distinguishable
- ✅ All functionality is keyboard accessible
- ✅ Users have enough time to read content
- ✅ Content doesn't cause seizures
- ✅ Users can navigate and find content
- ✅ Content is readable and predictable
- ✅ Users are helped to avoid and correct mistakes
- ✅ Content is compatible with assistive technologies

#### Level AA Requirements (All Met)
- ✅ Color contrast ratio of at least 4.5:1
- ✅ Text can be resized up to 200% without loss of functionality
- ✅ Images of text are avoided when possible
- ✅ Content reflows for 320px viewport width
- ✅ Focus indicators are visible
- ✅ Multiple ways to locate pages
- ✅ Headings and labels describe topic or purpose
- ✅ Keyboard focus is visible
- ✅ Context changes are predictable

### Automated Testing

We use automated tools to ensure compliance:

```bash
# Install accessibility testing tools
npm install --save-dev @axe-core/react jest-axe

# Run accessibility tests
npm run test:a11y
```

## Keyboard Navigation

### Standard Keyboard Interactions

All components support standard keyboard interactions:

| Key | Action |
|-----|--------|
| `Tab` | Move focus to next focusable element |
| `Shift + Tab` | Move focus to previous focusable element |
| `Enter` | Activate buttons, links, and form submissions |
| `Space` | Activate buttons, checkboxes, and toggle states |
| `Escape` | Close modals, dropdowns, and cancel operations |
| `Arrow Keys` | Navigate within components (tabs, menus, lists) |
| `Home` | Move to first item in lists or beginning of text |
| `End` | Move to last item in lists or end of text |
| `Page Up/Down` | Scroll content or navigate large lists |

### Focus Order

Focus order follows a logical sequence:

```tsx
// Good: Logical focus order
<form>
  <Input label="First Name" />      {/* Focus order: 1 */}
  <Input label="Last Name" />       {/* Focus order: 2 */}
  <Input label="Email" />           {/* Focus order: 3 */}
  <Button type="submit">Save</Button> {/* Focus order: 4 */}
</form>

// Bad: Illogical focus order with tabIndex
<form>
  <Input label="Email" tabIndex={1} />     {/* Focus order: 1 */}
  <Button type="submit" tabIndex={3}>Save</Button> {/* Focus order: 3 */}
  <Input label="First Name" tabIndex={2} /> {/* Focus order: 2 */}
</form>
```

### Skip Links

Provide skip links for keyboard users:

```tsx
function App() {
  return (
    <>
      <a 
        href="#main-content" 
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 bg-brand-accent text-brand-primary px-4 py-2 rounded"
      >
        Skip to main content
      </a>
      
      <nav>
        {/* Navigation */}
      </nav>
      
      <main id="main-content">
        {/* Main content */}
      </main>
    </>
  );
}
```

## Screen Reader Support

### Semantic HTML

Use semantic HTML elements for better screen reader support:

```tsx
// Good: Semantic HTML
<main>
  <header>
    <h1>Dashboard</h1>
    <nav aria-label="Main navigation">
      <ul>
        <li><a href="/projects">Projects</a></li>
        <li><a href="/tasks">Tasks</a></li>
      </ul>
    </nav>
  </header>
  
  <section aria-labelledby="recent-tasks">
    <h2 id="recent-tasks">Recent Tasks</h2>
    <ul>
      <li>Task 1</li>
      <li>Task 2</li>
    </ul>
  </section>
</main>

// Bad: Non-semantic HTML
<div>
  <div>
    <div>Dashboard</div>
    <div>
      <div>Projects</div>
      <div>Tasks</div>
    </div>
  </div>
  
  <div>
    <div>Recent Tasks</div>
    <div>Task 1</div>
    <div>Task 2</div>
  </div>
</div>
```

### ARIA Labels and Descriptions

Provide accessible names and descriptions:

```tsx
// Icon-only buttons need aria-label
<Button leftIcon={Close} aria-label="Close dialog" />

// Complex descriptions
<Input
  label="Password"
  type="password"
  aria-describedby="password-help password-requirements"
/>
<div id="password-help">
  Choose a strong password to protect your account
</div>
<div id="password-requirements">
  Must be at least 8 characters with uppercase, lowercase, and numbers
</div>

// Form sections
<fieldset>
  <legend>Contact Information</legend>
  <Input label="Email" type="email" />
  <Input label="Phone" type="tel" />
</fieldset>
```

### Live Regions

Announce dynamic content changes:

```tsx
function StatusUpdates() {
  const [status, setStatus] = useState('');
  
  return (
    <div>
      <Button onClick={() => setStatus('Task completed successfully')}>
        Complete Task
      </Button>
      
      {/* Screen readers will announce status changes */}
      <div 
        aria-live="polite" 
        aria-atomic="true"
        className="sr-only"
      >
        {status}
      </div>
      
      {/* Visual status display */}
      {status && (
        <Toast variant="success">
          {status}
        </Toast>
      )}
    </div>
  );
}
```

### Screen Reader Only Content

Provide additional context for screen readers:

```tsx
// Screen reader only text
<span className="sr-only">Current page: </span>
<span>Dashboard</span>

// Additional context for complex interactions
<Button onClick={handleDelete}>
  <Trash className="w-4 h-4" />
  <span className="sr-only">Delete project "{project.name}"</span>
</Button>

// Table headers for screen readers
<table>
  <thead>
    <tr>
      <th scope="col">Task Name</th>
      <th scope="col">Status</th>
      <th scope="col">Due Date</th>
      <th scope="col">
        <span className="sr-only">Actions</span>
      </th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Design Review</td>
      <td>In Progress</td>
      <td>Dec 15, 2024</td>
      <td>
        <Button size="sm" aria-label="Edit Design Review task">
          Edit
        </Button>
      </td>
    </tr>
  </tbody>
</table>
```

## Focus Management

### Visible Focus Indicators

All interactive elements have visible focus indicators:

```css
/* Focus ring utility class */
.focus-ring {
  @apply focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2;
}

/* Component-specific focus styles */
.button-focus {
  @apply focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2;
}

.input-focus {
  @apply focus:ring-2 focus:ring-brand-accent focus:border-brand-accent;
}
```

### Focus Trapping

Trap focus within modals and dialogs:

```tsx
import { useEffect, useRef } from 'react';

function Modal({ isOpen, onClose, children }) {
  const modalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  
  useEffect(() => {
    if (isOpen) {
      // Store the previously focused element
      previousFocusRef.current = document.activeElement as HTMLElement;
      
      // Focus the modal
      modalRef.current?.focus();
      
      // Trap focus within modal
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Tab') {
          const focusableElements = modalRef.current?.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          
          if (focusableElements && focusableElements.length > 0) {
            const firstElement = focusableElements[0] as HTMLElement;
            const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;
            
            if (e.shiftKey && document.activeElement === firstElement) {
              e.preventDefault();
              lastElement.focus();
            } else if (!e.shiftKey && document.activeElement === lastElement) {
              e.preventDefault();
              firstElement.focus();
            }
          }
        }
      };
      
      document.addEventListener('keydown', handleKeyDown);
      
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
        
        // Restore focus to previously focused element
        if (previousFocusRef.current) {
          previousFocusRef.current.focus();
        }
      };
    }
  }, [isOpen]);
  
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
      <div
        ref={modalRef}
        className="bg-white rounded-lg p-6 max-w-md w-full mx-4"
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
}
```

### Focus Restoration

Restore focus after interactions:

```tsx
function useRestoreFocus() {
  const previousFocusRef = useRef<HTMLElement | null>(null);
  
  const saveFocus = () => {
    previousFocusRef.current = document.activeElement as HTMLElement;
  };
  
  const restoreFocus = () => {
    if (previousFocusRef.current) {
      previousFocusRef.current.focus();
    }
  };
  
  return { saveFocus, restoreFocus };
}

function DropdownMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const { saveFocus, restoreFocus } = useRestoreFocus();
  
  const handleOpen = () => {
    saveFocus();
    setIsOpen(true);
  };
  
  const handleClose = () => {
    setIsOpen(false);
    restoreFocus();
  };
  
  return (
    <div className="relative">
      <Button onClick={handleOpen}>
        Menu
      </Button>
      
      {isOpen && (
        <div className="absolute top-full left-0 bg-white border rounded-lg shadow-lg">
          <Button onClick={handleClose}>Close</Button>
          {/* Menu items */}
        </div>
      )}
    </div>
  );
}
```

## Color and Contrast

### Contrast Ratios

All text meets WCAG AA contrast requirements:

| Use Case | Minimum Ratio | Our Ratio |
|----------|---------------|-----------|
| Normal text | 4.5:1 | 7.2:1 |
| Large text (18pt+) | 3:1 | 5.8:1 |
| UI components | 3:1 | 4.8:1 |
| Graphical objects | 3:1 | 4.2:1 |

### Color Independence

Information is not conveyed by color alone:

```tsx
// Good: Color + icon + text
<div className="flex items-center gap-2">
  <CheckCircle className="w-4 h-4 text-state-success" />
  <span className="text-state-success">Success</span>
</div>

<div className="flex items-center gap-2">
  <XCircle className="w-4 h-4 text-state-danger" />
  <span className="text-state-danger">Error</span>
</div>

// Bad: Color only
<div className="text-green-500">Success</div>
<div className="text-red-500">Error</div>
```

### High Contrast Mode Support

Support Windows High Contrast Mode:

```css
/* High contrast mode styles */
@media (prefers-contrast: high) {
  .button {
    border: 2px solid;
  }
  
  .input {
    border: 2px solid;
    background: transparent;
  }
}

/* Forced colors mode (Windows High Contrast) */
@media (forced-colors: active) {
  .focus-ring {
    outline: 2px solid;
  }
}
```

## Motion and Animation

### Reduced Motion Support

Respect user preferences for reduced motion:

```css
/* Default animations */
.fade-in {
  animation: fadeIn 0.2s ease-out;
}

.slide-up {
  animation: slideUp 0.3s ease-out;
}

/* Reduced motion preferences */
@media (prefers-reduced-motion: reduce) {
  .fade-in,
  .slide-up {
    animation: none;
  }
  
  * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

### Safe Animation Practices

```tsx
// Good: Respects motion preferences
function AnimatedComponent() {
  return (
    <div className="transition-transform duration-200 hover:scale-105 motion-reduce:transition-none motion-reduce:hover:scale-100">
      Content
    </div>
  );
}

// Good: Essential motion only
function LoadingSpinner() {
  return (
    <div 
      className="animate-spin motion-reduce:animate-none"
      role="status"
      aria-label="Loading"
    >
      <Loader2 className="w-4 h-4" />
    </div>
  );
}
```

## Testing Guidelines

### Automated Testing

```tsx
// Accessibility testing with jest-axe
import { render } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';

expect.extend(toHaveNoViolations);

describe('Component Accessibility', () => {
  it('should not have accessibility violations', async () => {
    const { container } = render(<Component />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
```

### Manual Testing Checklist

#### Keyboard Testing
- [ ] All interactive elements are focusable with Tab
- [ ] Focus order is logical and intuitive
- [ ] All functionality is available via keyboard
- [ ] Focus indicators are clearly visible
- [ ] Escape key closes modals and dropdowns

#### Screen Reader Testing
- [ ] All content is announced correctly
- [ ] Headings create proper document structure
- [ ] Form labels are associated with inputs
- [ ] Error messages are announced
- [ ] Dynamic content changes are announced

#### Visual Testing
- [ ] Text meets contrast requirements
- [ ] Content is readable at 200% zoom
- [ ] Layout works at 320px viewport width
- [ ] High contrast mode is supported
- [ ] Color is not the only way to convey information

### Testing Tools

#### Browser Extensions
- **axe DevTools** - Automated accessibility testing
- **WAVE** - Web accessibility evaluation
- **Lighthouse** - Performance and accessibility audits
- **Colour Contrast Analyser** - Color contrast checking

#### Screen Readers
- **NVDA** (Windows) - Free screen reader
- **JAWS** (Windows) - Popular commercial screen reader
- **VoiceOver** (macOS/iOS) - Built-in screen reader
- **TalkBack** (Android) - Built-in screen reader

#### Testing Commands

```bash
# Run accessibility tests
npm run test:a11y

# Run Lighthouse audit
npm run audit:a11y

# Check color contrast
npm run contrast:check

# Validate HTML semantics
npm run validate:html
```

## Component-Specific Guidelines

### Button Accessibility

```tsx
// Icon-only buttons need aria-label
<Button leftIcon={Close} aria-label="Close dialog" />

// Toggle buttons need aria-pressed
<Button 
  aria-pressed={isActive}
  onClick={() => setIsActive(!isActive)}
>
  {isActive ? 'Active' : 'Inactive'}
</Button>

// Buttons controlling other elements
<Button 
  aria-expanded={isExpanded}
  aria-controls="collapsible-content"
>
  Toggle Content
</Button>
```

### Form Accessibility

```tsx
// Proper form labeling
<form>
  <fieldset>
    <legend>Personal Information</legend>
    
    <Input
      label="First Name"
      required
      aria-describedby="name-help"
    />
    <div id="name-help">Enter your legal first name</div>
    
    <Input
      label="Email"
      type="email"
      required
      error={emailError}
      aria-invalid={!!emailError}
    />
  </fieldset>
  
  <Button type="submit">Submit</Button>
</form>
```

### Table Accessibility

```tsx
<table>
  <caption>Project Tasks Overview</caption>
  <thead>
    <tr>
      <th scope="col">Task Name</th>
      <th scope="col">Assignee</th>
      <th scope="col">Status</th>
      <th scope="col">Due Date</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th scope="row">Design Review</th>
      <td>John Doe</td>
      <td>In Progress</td>
      <td>Dec 15, 2024</td>
    </tr>
  </tbody>
</table>
```

### Modal Accessibility

```tsx
<Modal
  isOpen={isOpen}
  onClose={handleClose}
  aria-labelledby="modal-title"
  aria-describedby="modal-description"
>
  <Modal.Header>
    <Modal.Title id="modal-title">
      Confirm Deletion
    </Modal.Title>
  </Modal.Header>
  <Modal.Body>
    <p id="modal-description">
      Are you sure you want to delete this project? This action cannot be undone.
    </p>
  </Modal.Body>
  <Modal.Footer>
    <Button variant="secondary" onClick={handleClose}>
      Cancel
    </Button>
    <Button variant="danger" onClick={handleDelete}>
      Delete
    </Button>
  </Modal.Footer>
</Modal>
```

## Resources

### Documentation
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/)
- [WebAIM Resources](https://webaim.org/)

### Testing Tools
- [axe-core](https://github.com/dequelabs/axe-core)
- [jest-axe](https://github.com/nickcolley/jest-axe)
- [Lighthouse](https://developers.google.com/web/tools/lighthouse)

### Training
- [Web Accessibility by Google](https://www.udacity.com/course/web-accessibility--ud891)
- [Accessibility Fundamentals](https://www.w3.org/WAI/fundamentals/)
- [Inclusive Design Principles](https://inclusivedesignprinciples.org/)

---

For questions about accessibility implementation or to report accessibility issues, please contact the design system team or create an issue in our repository.