# AutoBotZ PM Web Application

## Overview

The web application for AutoBotZ PM - a project management platform that speaks BA, ships like Dev, and scales like IT.

## Brand Assets

### Asset Locations

All brand assets are located in `public/brand/`:

- `autobotz-logo-lockup-orbit-quad.svg` - Full logo with text (primary brand asset)
- `autobotz-wordmark-dark.svg` - Text-only logo for dark backgrounds
- `autobotz-wordmark-light.svg` - Text-only logo for light backgrounds  
- `autobotz-mark-orbit-quad.svg` - Icon/mark only (for favicons and small spaces)
- `app-icon-512.png` - 512x512 PNG app icon for PWA and mobile
- `og-image.png` - 1200x630 social media preview image

### Regenerating Raster Assets

To regenerate the PNG assets from SVG sources:

1. **Automatic Generation** (requires canvas package):
   ```bash
   npm install canvas  # Install canvas dependency
   npm run brand:generate
   ```

2. **Manual Generation**:
   - Convert `autobotz-mark-orbit-quad.svg` to `app-icon-512.png` (512x512)
   - Create `og-image.png` (1200x630) with `autobotz-logo-lockup-orbit-quad.svg` centered on #F8FAFC background
   - Add gold underline (#F59E0B, 8px height) at y=540

### Brand Configuration

Brand settings are managed in `src/content/brand.json`:

```json
{
  "APP_NAME": "AutoBotZ PM",
  "APP_SHORT_NAME": "AutoBotZ", 
  "COMPANY_NAME": "AutoBotZ",
  "TAGLINE": "Project management that speaks BA, ships like Dev, and scales like IT.",
  "THEME_COLOR": "#0B2447",
  "BACKGROUND_COLOR": "#0B2447"
}
```

### Usage in Components

Import and use the brand utilities:

```typescript
import { useBrand, BRAND_ASSETS } from '../hooks/useBrand';

function MyComponent() {
  const brand = useBrand();
  
  return (
    <img 
      src={BRAND_ASSETS.LOGO_LOCKUP}
      alt={`${brand.APP_NAME} logo`}
      className="h-8 w-auto min-w-[180px]"
    />
  );
}
```

### Brand Guidelines

- **Minimum Logo Width**: 180px (to keep "PM" readable)
- **Header Logo**: Use `LOGO_LOCKUP` for main navigation
- **Footer Logo**: Use `WORDMARK_DARK` with white filter for dark backgrounds
- **Favicon**: Use `MARK_ORBIT_QUAD` SVG with PNG fallback
- **Social Sharing**: Use `og-image.png` for Open Graph previews

### Accessibility

- All images include proper `alt` attributes using brand configuration
- Focus rings remain visible on interactive elements
- Minimum contrast ratios maintained for brand colors

## Development

### Getting Started

```bash
npm install
npm run dev
```

### Building

```bash
npm run build
```

### Testing

```bash
npm run test
```

## PWA Features

The application includes Progressive Web App capabilities:

- Offline functionality
- Install prompts
- Push notifications
- Service worker caching
- Responsive design for mobile devices

## Architecture

Built with:
- React 18 with TypeScript
- Vite for build tooling
- Tailwind CSS for styling
- React Router for navigation
- Custom focus management system