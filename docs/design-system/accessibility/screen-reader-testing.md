# Screen Reader Testing Guidelines

This guide provides comprehensive instructions for testing the AutoBotZ PM Design System components with screen readers to ensure excellent accessibility for users with visual impairments.

## Table of Contents

- [Overview](#overview)
- [Screen Reader Setup](#screen-reader-setup)
- [Testing Methodology](#testing-methodology)
- [Component Testing Checklists](#component-testing-checklists)
- [Common Issues and Solutions](#common-issues-and-solutions)
- [Testing Scripts](#testing-scripts)
- [Reporting Guidelines](#reporting-guidelines)

## Overview

Screen reader testing is essential for ensuring that our design system components are accessible to users who rely on assistive technologies. This guide covers testing with the most popular screen readers across different platforms.

### Why Screen Reader Testing Matters

- **Real User Experience**: Automated tools can't catch all accessibility issues
- **Context Understanding**: Screen readers provide context about how content flows
- **Interaction Patterns**: Tests actual user interaction patterns
- **Compliance Verification**: Ensures WCAG 2.1 AA compliance

### Supported Screen Readers

| Screen Reader | Platform | Market Share | Testing Priority |
|---------------|----------|--------------|------------------|
| **NVDA** | Windows | ~41% | High |
| **JAWS** | Windows | ~40% | High |
| **VoiceOver** | macOS/iOS | ~13% | Medium |
| **TalkBack** | Android | ~4% | Medium |
| **Narrator** | Windows | ~2% | Low |

## Screen Reader Setup

### NVDA (Windows) - Free

#### Installation
1. Download from [nvaccess.org](https://www.nvaccess.org/download/)
2. Run installer with default settings
3. Restart computer after installation

#### Basic Controls
| Key Combination | Action |
|----------------|--------|
| `Ctrl + Alt + N` | Start/Stop NVDA |
| `Insert + Q` | Quit NVDA |
| `Insert + Space` | Toggle speech mode |
| `Insert + S` | Speech settings |
| `Insert + F12` | Report time and date |

#### Navigation Commands
| Key | Action |
|-----|--------|
| `Tab` | Next focusable element |
| `Shift + Tab` | Previous focusable element |
| `H` | Next heading |
| `Shift + H` | Previous heading |
| `1-6` | Next heading of level 1-6 |
| `L` | Next link |
| `B` | Next button |
| `F` | Next form field |
| `T` | Next table |
| `G` | Next graphic |

#### Testing Configuration
```
# NVDA Settings for Testing
Speech Settings:
- Rate: 50 (medium speed for testing)
- Pitch: 50
- Volume: 80

Browse Mode:
- Automatic Say All on page load: Enabled
- Automatic focus mode for focus changes: Enabled
- Use screen layout: Enabled

Formatting:
- Report font name: Disabled
- Report font size: Disabled
- Report emphasis: Enabled
- Report style: Disabled
```

### JAWS (Windows) - Commercial

#### Installation
1. Download trial from [freedomscientific.com](https://www.freedomscientific.com/products/software/jaws/)
2. Install with administrator privileges
3. Activate trial or enter license

#### Basic Controls
| Key Combination | Action |
|----------------|--------|
| `Ctrl + Alt + J` | Start JAWS |
| `Insert + F4` | Exit JAWS |
| `Insert + Space` | Toggle speech |
| `Insert + S` | Say line |
| `Insert + Up Arrow` | Say all |

#### Navigation Commands
| Key | Action |
|-----|--------|
| `Tab` | Next focusable element |
| `H` | Next heading |
| `R` | Next region/landmark |
| `B` | Next button |
| `E` | Next edit field |
| `C` | Next combo box |
| `X` | Next check box |
| `M` | Next frame |

### VoiceOver (macOS) - Built-in

#### Activation
1. System Preferences → Accessibility → VoiceOver
2. Enable VoiceOver
3. Or use `Cmd + F5` to toggle

#### Basic Controls
| Key Combination | Action |
|----------------|--------|
| `Cmd + F5` | Toggle VoiceOver |
| `Ctrl + Option + ;` | Lock/unlock VoiceOver keys |
| `Ctrl + Option + A` | Start reading |
| `Ctrl + Option + S` | Stop reading |

#### Navigation Commands
| Key Combination | Action |
|----------------|--------|
| `Ctrl + Option + Right Arrow` | Next item |
| `Ctrl + Option + Left Arrow` | Previous item |
| `Ctrl + Option + Cmd + H` | Next heading |
| `Ctrl + Option + Cmd + L` | Next link |
| `Ctrl + Option + Cmd + B` | Next button |
| `Ctrl + Option + Cmd + J` | Next form control |

## Testing Methodology

### Pre-Testing Setup

1. **Environment Preparation**
   ```bash
   # Clear browser cache
   # Disable browser extensions
   # Set browser zoom to 100%
   # Use standard browser (Chrome, Firefox, Safari)
   ```

2. **Screen Reader Configuration**
   - Set speech rate to medium (50-60%)
   - Enable all verbosity settings
   - Turn on punctuation reading
   - Enable landmark announcements

3. **Testing Browser Setup**
   - Use latest stable browser versions
   - Disable auto-play media
   - Enable focus indicators
   - Set high contrast mode (if testing)

### Testing Process

#### 1. Initial Page Load Test
```
Test Steps:
1. Navigate to test page
2. Listen to initial page announcement
3. Verify page title is announced
4. Check if main landmark is identified
5. Note any automatic reading behavior

Expected Results:
- Page title announced clearly
- Main content area identified
- No unexpected speech interruptions
- Logical reading order established
```

#### 2. Keyboard Navigation Test
```
Test Steps:
1. Use Tab to navigate through all interactive elements
2. Verify each element is announced with:
   - Element type (button, link, input, etc.)
   - Element name/label
   - Element state (checked, expanded, etc.)
   - Element description (if applicable)
3. Test reverse navigation with Shift+Tab
4. Verify focus indicators are visible

Expected Results:
- All interactive elements are reachable
- Element information is complete and accurate
- Navigation order is logical
- Focus indicators are clearly visible
```

#### 3. Landmark Navigation Test
```
Test Steps:
1. Use landmark navigation keys (R in JAWS, Ctrl+Option+U in VoiceOver)
2. Navigate through all page landmarks
3. Verify landmark labels are meaningful
4. Test skip links functionality

Expected Results:
- All major page sections have landmarks
- Landmark labels are descriptive
- Skip links work correctly
- Navigation is efficient
```

#### 4. Heading Structure Test
```
Test Steps:
1. Use heading navigation (H key)
2. Navigate through all headings
3. Verify heading hierarchy is logical
4. Check heading content is descriptive

Expected Results:
- Heading levels follow logical sequence (h1, h2, h3, etc.)
- No heading levels are skipped
- Heading text describes section content
- Page has only one h1 element
```

#### 5. Form Testing
```
Test Steps:
1. Navigate to each form field
2. Verify label association
3. Test error message announcements
4. Check required field indicators
5. Test form submission feedback

Expected Results:
- All fields have associated labels
- Required fields are clearly indicated
- Error messages are announced immediately
- Success/failure feedback is provided
- Field descriptions are available when needed
```

## Component Testing Checklists

### Button Component Testing

#### Basic Button Test
```
□ Button role is announced ("button")
□ Button text/label is clear and descriptive
□ Button state is announced (pressed/not pressed for toggles)
□ Disabled state is announced when applicable
□ Loading state provides appropriate feedback
□ Icon-only buttons have accessible names (aria-label)
□ Button purpose is clear from announcement alone
```

#### Interactive Button Test
```
Test Script:
1. Tab to button
   Expected: "Save changes, button"
   
2. Press Enter or Space
   Expected: Action executes, feedback provided
   
3. For toggle buttons, press again
   Expected: "Save changes, button, pressed" or similar state change
   
4. For loading buttons during action
   Expected: "Saving, button, busy" or loading indicator
```

### Input Component Testing

#### Text Input Test
```
□ Input type is announced ("edit", "text field", etc.)
□ Label is associated and announced
□ Required state is indicated
□ Placeholder text is announced (if no label)
□ Current value is announced when focused
□ Character/word count announced (if applicable)
□ Input format requirements are communicated
```

#### Input with Validation Test
```
Test Script:
1. Tab to input field
   Expected: "Email address, edit, required"
   
2. Enter invalid data and tab away
   Expected: Error message announced immediately
   
3. Return to field
   Expected: "Email address, edit, invalid data, [error message]"
   
4. Enter valid data
   Expected: Success feedback or error cleared
```

#### Password Input Test
```
□ Password field type is announced
□ Show/hide password button is accessible
□ Button state reflects current visibility
□ Password visibility changes are announced
□ Security warnings are communicated appropriately
```

### Modal Component Testing

#### Modal Accessibility Test
```
□ Modal opening is announced
□ Focus moves to modal content
□ Modal title is announced as heading
□ Modal content is in logical reading order
□ Focus is trapped within modal
□ Escape key closes modal
□ Focus returns to trigger element on close
□ Background content is not accessible while modal is open
```

#### Modal Test Script
```
Test Steps:
1. Activate modal trigger
   Expected: "Dialog, [modal title]" + focus moves to modal
   
2. Tab through modal content
   Expected: Focus stays within modal boundaries
   
3. Press Escape
   Expected: Modal closes, focus returns to trigger
   
4. Try to access background content (should fail)
   Expected: Background remains inaccessible
```

### Table Component Testing

#### Data Table Test
```
□ Table role is announced
□ Table caption/title is provided
□ Column headers are properly associated
□ Row headers are identified (if applicable)
□ Cell content is announced with context
□ Sorting controls are accessible
□ Pagination controls work with screen reader
```

#### Table Navigation Test
```
Test Script:
1. Navigate to table
   Expected: "Table with X rows and Y columns, [caption]"
   
2. Use table navigation commands
   Expected: Efficient movement between cells with context
   
3. Test sorting controls
   Expected: Sort state announced, table updates communicated
```

### Form Component Testing

#### Complete Form Test
```
□ Form landmark is identified
□ Form purpose is clear from context
□ All fields have proper labels
□ Field groups use fieldset/legend
□ Required fields are clearly marked
□ Error messages are associated with fields
□ Success/failure feedback is provided
□ Submit button purpose is clear
```

## Common Issues and Solutions

### Issue: Missing or Inadequate Labels

**Problem**: Screen reader announces "button" or "edit" without descriptive text.

**Solution**:
```tsx
// Bad
<button><Icon /></button>

// Good
<button aria-label="Close dialog">
  <Icon />
</button>

// Better
<button>
  <Icon />
  <span className="sr-only">Close dialog</span>
</button>
```

### Issue: Poor Focus Management

**Problem**: Focus jumps unexpectedly or gets lost.

**Solution**:
```tsx
// Proper focus management in modals
useEffect(() => {
  if (isOpen) {
    const previousFocus = document.activeElement;
    modalRef.current?.focus();
    
    return () => {
      previousFocus?.focus();
    };
  }
}, [isOpen]);
```

### Issue: Dynamic Content Not Announced

**Problem**: Content changes but screen reader doesn't announce updates.

**Solution**:
```tsx
// Use live regions for dynamic content
<div aria-live="polite" aria-atomic="true">
  {statusMessage}
</div>

// For urgent updates
<div aria-live="assertive">
  {errorMessage}
</div>
```

### Issue: Complex Interactions Not Clear

**Problem**: Multi-step processes or complex widgets confuse users.

**Solution**:
```tsx
// Provide clear instructions and state
<div role="tabpanel" aria-labelledby="tab1" aria-describedby="tab1-desc">
  <div id="tab1-desc" className="sr-only">
    Use arrow keys to navigate between tabs
  </div>
  {/* Tab content */}
</div>
```

### Issue: Form Errors Not Associated

**Problem**: Error messages appear but aren't connected to form fields.

**Solution**:
```tsx
// Proper error association
<input
  aria-describedby={error ? "field-error" : "field-help"}
  aria-invalid={!!error}
/>
{error && (
  <div id="field-error" role="alert">
    {error}
  </div>
)}
```

## Testing Scripts

### Automated Screen Reader Testing

```javascript
// Basic screen reader simulation for testing
class ScreenReaderSimulator {
  constructor() {
    this.announcements = [];
  }
  
  // Simulate focus events
  simulateFocus(element) {
    const announcement = this.getElementAnnouncement(element);
    this.announcements.push(announcement);
    console.log('SR:', announcement);
  }
  
  getElementAnnouncement(element) {
    const role = element.getAttribute('role') || element.tagName.toLowerCase();
    const label = this.getAccessibleName(element);
    const state = this.getElementState(element);
    
    return `${label}, ${role}${state ? ', ' + state : ''}`;
  }
  
  getAccessibleName(element) {
    // Check aria-label first
    if (element.getAttribute('aria-label')) {
      return element.getAttribute('aria-label');
    }
    
    // Check aria-labelledby
    const labelledBy = element.getAttribute('aria-labelledby');
    if (labelledBy) {
      const labelElement = document.getElementById(labelledBy);
      return labelElement?.textContent || '';
    }
    
    // Check associated label
    if (element.id) {
      const label = document.querySelector(`label[for="${element.id}"]`);
      if (label) return label.textContent;
    }
    
    // Fall back to text content
    return element.textContent || element.value || '';
  }
  
  getElementState(element) {
    const states = [];
    
    if (element.disabled) states.push('disabled');
    if (element.required) states.push('required');
    if (element.getAttribute('aria-expanded')) {
      states.push(element.getAttribute('aria-expanded') === 'true' ? 'expanded' : 'collapsed');
    }
    if (element.getAttribute('aria-pressed')) {
      states.push(element.getAttribute('aria-pressed') === 'true' ? 'pressed' : 'not pressed');
    }
    if (element.getAttribute('aria-invalid') === 'true') {
      states.push('invalid');
    }
    
    return states.join(', ');
  }
}

// Usage in tests
const sr = new ScreenReaderSimulator();

// Test button announcements
document.querySelectorAll('button').forEach(button => {
  sr.simulateFocus(button);
});
```

### Manual Testing Checklist Generator

```javascript
// Generate testing checklist for components
function generateTestingChecklist(componentType) {
  const checklists = {
    button: [
      'Button role is announced',
      'Button label is descriptive',
      'Button state is communicated',
      'Disabled state is announced',
      'Loading state provides feedback',
      'Icon-only buttons have accessible names'
    ],
    input: [
      'Input type is announced',
      'Label is associated',
      'Required state is indicated',
      'Error messages are announced',
      'Help text is available',
      'Current value is communicated'
    ],
    modal: [
      'Modal opening is announced',
      'Focus moves to modal',
      'Focus is trapped',
      'Escape closes modal',
      'Focus returns on close',
      'Background is inaccessible'
    ]
  };
  
  return checklists[componentType] || [];
}

// Generate test report template
function generateTestReport(component, issues = []) {
  return `
# Screen Reader Test Report: ${component}

## Test Environment
- Screen Reader: NVDA 2023.1
- Browser: Chrome 118
- OS: Windows 11
- Date: ${new Date().toLocaleDateString()}

## Test Results
${issues.length === 0 ? '✅ All tests passed' : '❌ Issues found'}

## Issues Found
${issues.map(issue => `- ${issue}`).join('\n')}

## Recommendations
${issues.length > 0 ? 'Address the issues listed above before release.' : 'Component is ready for release.'}
  `;
}
```

## Reporting Guidelines

### Issue Reporting Template

```markdown
# Screen Reader Accessibility Issue

## Component
[Component name and version]

## Screen Reader
- **Name**: NVDA/JAWS/VoiceOver
- **Version**: [Version number]
- **Browser**: [Browser and version]
- **OS**: [Operating system]

## Issue Description
[Clear description of the problem]

## Steps to Reproduce
1. [Step 1]
2. [Step 2]
3. [Step 3]

## Expected Behavior
[What should happen]

## Actual Behavior
[What actually happens]

## Impact Level
- [ ] Critical (Blocks basic functionality)
- [ ] High (Significantly impacts usability)
- [ ] Medium (Minor usability issue)
- [ ] Low (Enhancement opportunity)

## Suggested Solution
[Proposed fix or improvement]

## Additional Notes
[Any other relevant information]
```

### Test Results Documentation

```markdown
# Screen Reader Test Results

## Test Summary
- **Component**: [Component name]
- **Test Date**: [Date]
- **Tester**: [Name]
- **Screen Readers Tested**: NVDA, JAWS, VoiceOver

## Pass/Fail Summary
| Test Category | NVDA | JAWS | VoiceOver | Notes |
|---------------|------|------|-----------|-------|
| Basic Navigation | ✅ | ✅ | ✅ | |
| Label Association | ✅ | ❌ | ✅ | JAWS issue with aria-describedby |
| State Changes | ✅ | ✅ | ⚠️ | VoiceOver delay in announcement |
| Error Handling | ✅ | ✅ | ✅ | |

## Detailed Results
[Detailed test results for each category]

## Recommendations
[Specific recommendations for improvements]
```

---

Regular screen reader testing ensures that our design system components provide excellent accessibility for all users. Follow these guidelines to maintain high accessibility standards and create inclusive user experiences.