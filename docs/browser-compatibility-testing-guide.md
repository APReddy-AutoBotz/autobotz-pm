# Cross-Browser Compatibility Testing Guide

This guide provides instructions for manually testing input focus behavior across different browsers to ensure the fixes work correctly.

## Automated Tests

Run the automated browser compatibility tests:

```bash
npm run test:browser-compatibility
```

This will run the vitest tests with jsdom environment to validate browser-specific fixes.

## Manual Testing Checklist

### Desktop Browsers

#### Chrome
- [ ] Open the application in Chrome
- [ ] Navigate to login page
- [ ] Click on username input field
- [ ] Type continuously without clicking - text should appear without interruption
- [ ] Press Tab to move to password field - focus should move correctly
- [ ] Type in password field - should work without focus loss
- [ ] Test search fields on other pages

#### Firefox
- [ ] Open the application in Firefox
- [ ] Navigate to login page
- [ ] Click on username input field
- [ ] Type continuously - should work without focus loss
- [ ] Test Tab navigation between fields
- [ ] Test paste functionality (Ctrl+V)
- [ ] Verify Enter key behavior in forms

#### Safari (macOS)
- [ ] Open the application in Safari
- [ ] Test input focus behavior on login page
- [ ] Verify touch events work if using trackpad
- [ ] Test form validation behavior
- [ ] Check cursor position after input events

#### Edge
- [ ] Open the application in Edge
- [ ] Test login form input behavior
- [ ] Verify Enter key doesn't cause focus loss
- [ ] Test form validation and focus retention
- [ ] Check Tab navigation works correctly

### Mobile Browsers

#### iOS Safari
- [ ] Open application on iPhone/iPad
- [ ] Test touch input on login form
- [ ] Verify virtual keyboard doesn't cause focus loss
- [ ] Test scrolling behavior when keyboard appears
- [ ] Check that zoom doesn't occur on input focus
- [ ] Test landscape/portrait orientation changes

#### Chrome Mobile (Android)
- [ ] Open application on Android device
- [ ] Test touch input behavior
- [ ] Verify virtual keyboard interactions
- [ ] Test form completion workflow
- [ ] Check focus behavior during orientation changes

## Test Scenarios

### Scenario 1: Continuous Typing
1. Click on any input field
2. Type a long sentence without pausing
3. **Expected**: Each character appears immediately without needing to click
4. **Failure**: Having to click after each character

### Scenario 2: Form Navigation
1. Click on first input field
2. Press Tab to move to next field
3. Continue tabbing through all form fields
4. **Expected**: Focus moves smoothly between fields
5. **Failure**: Focus gets stuck or moves incorrectly

### Scenario 3: Mobile Touch Input
1. Tap on input field on mobile device
2. Start typing using virtual keyboard
3. **Expected**: Text appears without interruption
4. **Failure**: Focus lost when virtual keyboard appears

### Scenario 4: Form Validation
1. Enter invalid data in a form field
2. Try to submit the form
3. **Expected**: Focus remains on invalid field with error message
4. **Failure**: Focus lost or moves to wrong element

## Browser-Specific Issues to Watch For

### Chrome
- Rapid focus changes during typing
- Input events causing re-renders
- Focus loss during form validation

### Firefox
- Different Tab key behavior
- Paste event handling
- Composition input handling

### Safari
- Touch event focus behavior
- Input zoom prevention
- Form validation focus handling

### Edge
- Focus restoration after blur events
- Enter key form submission behavior
- Compatibility with Chrome-based fixes

### Mobile Browsers
- Virtual keyboard appearance/disappearance
- Touch sequence handling
- Viewport changes during keyboard events
- Orientation change focus retention

## Reporting Issues

When reporting browser compatibility issues, include:

1. **Browser and version**: e.g., "Chrome 91.0.4472.124"
2. **Operating system**: e.g., "Windows 10", "iOS 14.7"
3. **Device type**: Desktop, mobile, tablet
4. **Specific scenario**: Which test scenario failed
5. **Expected behavior**: What should happen
6. **Actual behavior**: What actually happened
7. **Steps to reproduce**: Detailed steps to recreate the issue

## Browser Support Matrix

| Browser | Version | Desktop | Mobile | Status |
|---------|---------|---------|---------|---------|
| Chrome | 90+ | ✅ | ✅ | Fully Supported |
| Firefox | 88+ | ✅ | ✅ | Fully Supported |
| Safari | 14+ | ✅ | ✅ | Fully Supported |
| Edge | 90+ | ✅ | ❌ | Desktop Only |
| IE | Any | ❌ | ❌ | Not Supported |

## Automated Testing Commands

```bash
# Run all browser compatibility tests
npm run test:browser-compatibility

# Run specific browser tests
npm run test -- tests/integration/cross-browser-focus.test.ts

# Run browser fixes validation
npm run test -- tests/integration/browser-fixes-validation.test.ts

# Run with coverage
npm run test:browser-compatibility -- --coverage
```

## Performance Considerations

Monitor these metrics during testing:

- **Input lag**: Time between keypress and character appearance
- **Memory usage**: Check for memory leaks during extended typing
- **CPU usage**: Ensure focus fixes don't cause performance issues
- **Battery impact**: On mobile devices, monitor battery drain

## Troubleshooting

### Common Issues

1. **Tests fail in Node.js environment**
   - Ensure jsdom is properly configured
   - Check that DOM APIs are mocked correctly

2. **Focus fixes not applying**
   - Verify browser detection is working
   - Check console for error messages
   - Ensure fixes are loaded before user interaction

3. **Mobile tests not working**
   - Verify touch event mocking
   - Check viewport meta tag configuration
   - Test on actual devices, not just simulators

### Debug Mode

Enable debug logging by setting:
```javascript
localStorage.setItem('focus-debug', 'true');
```

This will log focus events and fix applications to the console.