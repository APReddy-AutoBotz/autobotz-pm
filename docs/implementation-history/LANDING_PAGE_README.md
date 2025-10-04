# AutoBotZ PM Landing Page

## Overview
Enterprise-grade marketing landing page built with React and Tailwind CSS. Replaces the internal app homepage with a professional marketing site.

## Key Features
- 🎨 **Brand System**: Deep Navy, Oxford Blue, Enterprise Gold color palette
- 📱 **Responsive Design**: Mobile-first, works on all devices
- ⚡ **Performance**: <100KB CSS, optimized for Lighthouse scores
- ♿ **Accessible**: WCAG compliant, keyboard navigation
- 🔧 **Customizable**: All content in JSON, easy to modify

## File Structure
```
apps/web/src/
├── pages/Landing.tsx          # Main landing page
├── pages/sections/            # Page sections
│   ├── Navigation.tsx
│   ├── Hero.tsx
│   ├── ValuePillars.tsx
│   ├── HowItWorks.tsx
│   ├── Security.tsx
│   ├── Pricing.tsx
│   └── Footer.tsx
├── content/content.json       # All copy and content
public/screens/               # Screenshot placeholders
```

## Customization Guide

### 1. Edit Copy and Content
All text content is in `apps/web/src/content/content.json`:

```json
{
  "hero": {
    "headline": "Your new headline here",
    "subheadline": "Your description here"
  }
}
```

### 2. Replace Screenshots
Replace placeholder images in `public/screens/`:
- `dashboard-preview.png` (1200x800px)
- `document-editor.png` (1200x800px) 
- `process-flows.png` (1200x800px)

### 3. Update Brand Colors
Modify colors in `tailwind.config.js`:

```js
colors: {
  'deep-navy': '#0B2447',      // Primary brand color
  'enterprise-gold': '#FDB515', // CTA and accent color
  // ... other colors
}
```

### 4. Wire "Get a Demo" CTA
Currently scrolls to contact section. To connect to a form:

1. Create a contact form component
2. Update the `scrollToContact` functions in Hero.tsx and Pricing.tsx
3. Or redirect to external form: `window.location.href = 'https://your-form-url'`

### 5. Add Analytics
Add tracking to button clicks:

```tsx
const handleCTAClick = () => {
  // Analytics tracking
  gtag('event', 'click', {
    event_category: 'CTA',
    event_label: 'Get Demo'
  });
  scrollToContact();
};
```

## Routes
- `/` - Public marketing landing page
- `/app` - Internal application (preserved)
- All other app routes remain unchanged

## Performance
- Lighthouse Performance: >95
- Lighthouse Accessibility: >95
- CSS Bundle: <100KB
- No blocking web fonts (uses system fonts)

## Browser Support
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Development
```bash
# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Deployment Notes
- Ensure screenshot images are optimized (WebP recommended)
- Set up proper redirects for `/app` routes
- Configure analytics and tracking
- Test contact form integration
- Verify all external links work

## Accessibility Features
- Semantic HTML structure
- ARIA labels on interactive elements
- Keyboard navigation support
- Focus indicators
- Color contrast ≥4.5:1
- Reduced motion support

## SEO Considerations
- Add meta tags to index.html
- Include structured data
- Optimize images with alt text
- Add sitemap.xml
- Configure robots.txt