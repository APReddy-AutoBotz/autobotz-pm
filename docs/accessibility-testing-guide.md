# Accessibility Testing Guide

This guide provides comprehensive instructions for testing the accessibility features implemented in AutoBotZ PM.

## Overview

AutoBotZ PM has been enhanced with comprehensive accessibility features including:

- ARIA labels for all icon-only buttons and interactive elements
- Live regions for dynamic content announcements
- Full keyboard navigation support
- Screen reader compatibility
- Focus management and trapping
- Semantic markup validation

## Automated Testing

### Running Accessibility Tests

```bash
# Run all accessibility tests
npm run test:accessibility

# Run specific accessibility test suites
npm run test -- --testNamePattern="Accessibility"

# Run with coverage
npm run test:coverage -- --testNamePattern="Accessibility"
```

### Lighthouse Accessibility Audit

```bash
# Run Lighthouse CI for accessibility scoring
npm run lighthouse:accessibility

# Target score: ≥95 for all pages
```

## Manual Testing Procedures

### 1. Keyboard Navigation Testing

#### Basic Navigation
1. **Tab Navigation**
   - Press `Tab` to move forward through interactive elements
   - Press `Shift + Tab` to move backward
   - Verify all interactive elements are reachable
   - Ensure focus indicators are visible

2. **Arrow Key Navigation**
   - Test arrow keys in tables, lists, and grids
   - Verify proper navigation in tabs and menus
   - Check command palette navigation

3. **Keyboard Shortcuts**
   - Test global shortcuts (⌘K, G+H, G+P, etc.)
   - Verify shortcut hints are displayed
   - Ensure shortcuts work from any page

#### Expected Behavior
- All interactive elements should be keyboard accessible
- Focus should be clearly visible with brand-accent ring
- No keyboard traps (except intentional modal traps)
- Logical tab order throughout the application

### 2. Screen Reader Testing

#### Recommended Screen Readers
- **Windows**: NVDA (free), JAWS
- **macOS**: VoiceOver (built-in)
- **Linux**: Orca

#### Testing Procedures

##### VoiceOver (macOS)
```bash
# Enable VoiceOver
Cmd + F5

# Basic navigation commands
Control + Option + Right Arrow  # Next element
Control + Option + Left Arrow   # Previous element
Control + Option + Space        # Activate element
Control + Option + U            # Rotor menu
```

##### NVDA (Windows)
```bash
# Start NVDA
Ctrl + Alt + N

# Basic navigation commands
Tab                    # Next focusable element
Shift + Tab           # Previous focusable element
Enter or Space        # Activate element
NVDA + F7            # Elements list
```

#### Testing Checklist

**Page Structure**
- [ ] Page title is announced correctly
- [ ] Headings are properly structured (h1, h2, h3)
- [ ] Landmarks are identified (main, nav, header, footer)
- [ ] Skip links are available and functional

**Interactive Elements**
- [ ] All buttons have accessible names
- [ ] Form fields have proper labels
- [ ] Error messages are announced
- [ ] Loading states are communicated
- [ ] Success messages are announced

**Dynamic Content**
- [ ] Toast notifications are announced
- [ ] Form validation errors are announced
- [ ] Page navigation changes are announced
- [ ] Loading states are communicated
- [ ] Content updates are announced

**Tables**
- [ ] Table headers are properly associated
- [ ] Sortable columns indicate sort state
- [ ] Row and column counts are announced
- [ ] Empty states are communicated

**Modals and Dialogs**
- [ ] Modal opening is announced
- [ ] Focus is trapped within modal
- [ ] Modal title and description are associated
- [ ] Close button is properly labeled
- [ ] Focus returns to trigger element on close

### 3. Visual Testing

#### High Contrast Mode
1. **Windows High Contrast**
   - Enable: `Alt + Left Shift + Print Screen`
   - Verify all content remains visible
   - Check focus indicators are still visible

2. **macOS Increase Contrast**
   - System Preferences > Accessibility > Display > Increase Contrast
   - Verify interface remains usable

#### Color Contrast
- Use tools like WebAIM Contrast Checker
- Verify minimum 4.5:1 ratio for normal text
- Verify minimum 3:1 ratio for large text
- Check focus indicators meet contrast requirements

#### Reduced Motion
1. **Enable Reduced Motion**
   - macOS: System Preferences > Accessibility > Motion > Reduce Motion
   - Windows: Settings > Ease of Access > Display > Show animations

2. **Verify Behavior**
   - Animations should be reduced or disabled
   - Transitions should be minimal
   - No motion-triggered content

### 4. Mobile Accessibility Testing

#### Touch Targets
- Minimum 44px × 44px touch targets
- Adequate spacing between interactive elements
- No overlapping touch areas

#### Screen Reader Testing (Mobile)
- **iOS VoiceOver**: Settings > Accessibility > VoiceOver
- **Android TalkBack**: Settings > Accessibility > TalkBack

#### Gestures
- Swipe right/left for navigation
- Double-tap to activate
- Two-finger scroll for content

## Component-Specific Testing

### Button Component
```typescript
// Test cases
- Icon-only buttons have aria-label
- Loading state is announced
- Disabled state is communicated
- Press states for toggle buttons
```

### Input Component
```typescript
// Test cases
- Label association
- Error announcement
- Helper text association
- Password toggle accessibility
- Required field indication
```

### Modal Component
```typescript
// Test cases
- Focus trap functionality
- ESC key closes modal
- Background click closes modal
- ARIA attributes (role, aria-modal, aria-labelledby)
- Focus restoration on close
```

### Table Component
```typescript
// Test cases
- Column header association
- Sort state announcement
- Keyboard navigation
- Row selection indication
- Empty state communication
```

### Toast Component
```typescript
// Test cases
- Appropriate ARIA role (alert vs status)
- Auto-announcement to screen readers
- Close button accessibility
- Timeout communication
```

## Common Issues and Solutions

### Issue: Focus Not Visible
**Solution**: Ensure focus rings use sufficient contrast and are not hidden by CSS

### Issue: Screen Reader Not Announcing Changes
**Solution**: 
- Use aria-live regions for dynamic content
- Ensure proper ARIA attributes
- Use semantic HTML elements

### Issue: Keyboard Navigation Broken
**Solution**:
- Check tabindex values
- Ensure interactive elements are focusable
- Implement proper keyboard event handlers

### Issue: Form Errors Not Announced
**Solution**:
- Use aria-describedby to associate errors
- Set aria-invalid="true" on invalid fields
- Use role="alert" for error messages

## Accessibility Checklist

### Development Phase
- [ ] Use semantic HTML elements
- [ ] Add ARIA labels for icon-only buttons
- [ ] Implement keyboard navigation
- [ ] Add focus indicators
- [ ] Use proper heading hierarchy
- [ ] Associate form labels
- [ ] Implement live regions

### Testing Phase
- [ ] Run automated accessibility tests
- [ ] Test with keyboard only
- [ ] Test with screen reader
- [ ] Verify color contrast
- [ ] Test with high contrast mode
- [ ] Test with reduced motion
- [ ] Validate HTML semantics

### Pre-Release Phase
- [ ] Lighthouse accessibility score ≥95
- [ ] Manual screen reader testing complete
- [ ] Keyboard navigation verified
- [ ] Color contrast validated
- [ ] Mobile accessibility tested
- [ ] Documentation updated

## Resources

### Tools
- [axe DevTools](https://www.deque.com/axe/devtools/) - Browser extension for accessibility testing
- [WAVE](https://wave.webaim.org/) - Web accessibility evaluation tool
- [Lighthouse](https://developers.google.com/web/tools/lighthouse) - Automated auditing
- [Color Contrast Analyzer](https://www.tpgi.com/color-contrast-checker/) - Contrast checking tool

### Guidelines
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/)
- [WebAIM Resources](https://webaim.org/resources/)

### Screen Reader Testing
- [NVDA Download](https://www.nvaccess.org/download/)
- [VoiceOver User Guide](https://support.apple.com/guide/voiceover/)
- [Screen Reader Testing Guide](https://webaim.org/articles/screenreader_testing/)

## Reporting Issues

When reporting accessibility issues, include:

1. **Environment**
   - Operating system and version
   - Browser and version
   - Screen reader and version (if applicable)

2. **Steps to Reproduce**
   - Detailed steps to encounter the issue
   - Expected vs actual behavior

3. **Impact**
   - Severity level (critical, high, medium, low)
   - User groups affected
   - Workarounds available

4. **Evidence**
   - Screenshots or recordings
   - Console errors
   - Accessibility audit results

## Continuous Improvement

### Regular Audits
- Monthly automated accessibility scans
- Quarterly manual testing sessions
- Annual comprehensive accessibility review

### User Feedback
- Collect feedback from users with disabilities
- Monitor support tickets for accessibility issues
- Conduct user testing with assistive technology users

### Training
- Regular accessibility training for development team
- Stay updated with WCAG guidelines
- Participate in accessibility conferences and workshops