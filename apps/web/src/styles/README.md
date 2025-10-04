# CSS Input Focus Fixes

This directory contains CSS fixes to prevent input focus loss issues in the AutoBotZ PM application.

## Problem

The application was experiencing critical UX issues where input fields would lose focus after each keystroke, requiring users to click on the field for every letter they wanted to type.

## Solution

The `input-focus-fixes.css` file provides comprehensive CSS fixes that:

1. **Prevent Focus Loss**: Eliminates CSS properties that can cause focus interruption
2. **Cross-Browser Compatibility**: Handles browser-specific focus behaviors
3. **Mobile Optimization**: Prevents iOS zoom and handles touch input properly
4. **Performance Optimization**: Uses CSS containment and optimized rendering
5. **Accessibility Support**: Maintains proper focus indicators and keyboard navigation

## Key Features

### Core Fixes
- Removes transitions and animations that can cause re-renders during typing
- Prevents layout shifts that might interrupt focus
- Ensures proper cursor positioning and text selection
- Disables backdrop filters that can cause rendering issues

### Browser-Specific Fixes
- **Chrome/Webkit**: Handles `-webkit-appearance` and tap highlight colors
- **Firefox**: Manages `-moz-appearance` and outline styles
- **Safari**: Prevents zoom on focus and handles border radius
- **Edge**: Manages IME alignment and user selection

### Mobile Device Fixes
- **iOS**: Prevents zoom with minimum 16px font size
- **Android**: Ensures proper touch behavior and appearance
- Handles safe area insets and touch targets

### Accessibility Features
- High contrast mode support
- Reduced motion preferences
- Proper focus indicators
- Keyboard navigation support

## Usage

The CSS fixes are automatically imported in `index.css`:

```css
@import './styles/input-focus-fixes.css';
```

### Basic Input
```html
<input type="text" class="premium-input" placeholder="Type here..." />
```

### Stable Focus Input (React Component)
```tsx
<StableFocusInput
  value={value}
  onChange={setValue}
  className="premium-input"
  preventFocusLoss={true}
  debugMode={process.env.NODE_ENV === 'development'}
/>
```

## CSS Classes

### `.premium-input`
Enhanced input styling with focus stability:
- No transitions during typing
- Proper font size to prevent mobile zoom
- Optimized rendering performance
- Cross-browser compatibility

### `.stable-focus-input` / `.stable-focus-textarea`
Special classes for React components with focus restoration:
- CSS containment for performance
- Debug indicators in development
- Enhanced focus tracking

## Testing

### Manual Testing
1. Open `src/test/css-focus-test.html` in different browsers
2. Test continuous typing without clicking
3. Verify keyboard navigation works
4. Test on mobile devices

### Automated Testing
Run the CSS validation tests:
```bash
npm test -- src/test/css-focus-validation.test.ts
```

## Browser Support

| Browser | Version | Status |
|---------|---------|--------|
| Chrome  | 80+     | ✅ Full Support |
| Firefox | 75+     | ✅ Full Support |
| Safari  | 13+     | ✅ Full Support |
| Edge    | 80+     | ✅ Full Support |
| iOS Safari | 13+ | ✅ Full Support |
| Chrome Mobile | 80+ | ✅ Full Support |

## Performance Impact

The CSS fixes are designed to improve performance by:
- Using CSS containment to limit reflow/repaint
- Removing expensive transitions and animations
- Optimizing text rendering
- Preventing unnecessary GPU acceleration

## Debug Mode

In development, debug indicators show:
- Green dashed border around stable focus inputs
- Focus emoji (🎯) when input is focused
- Console logging for focus events

Enable debug indicators:
```css
:root {
  --show-debug-indicators: block;
}
```

## Common Issues and Solutions

### Issue: Input still loses focus
**Solution**: Ensure no JavaScript is interfering with focus events and that the input has the correct CSS classes.

### Issue: Mobile zoom on focus
**Solution**: Verify font-size is at least 16px and `-webkit-appearance: none` is applied.

### Issue: Focus ring not visible
**Solution**: Check that custom focus styles don't override the accessibility focus indicators.

### Issue: Performance problems
**Solution**: Ensure CSS containment is applied and no expensive animations are running.

## Contributing

When modifying focus fixes:
1. Test across all supported browsers
2. Verify mobile device behavior
3. Check accessibility with screen readers
4. Run performance tests
5. Update documentation

## Related Files

- `apps/web/src/components/StableFocusInput.tsx` - React component with focus restoration
- `apps/web/src/hooks/useFocusRestoration.ts` - Focus restoration hooks
- `apps/web/src/utils/focusDebugger.ts` - Focus debugging utilities
- `apps/web/src/test/css-focus-test.html` - Manual testing page