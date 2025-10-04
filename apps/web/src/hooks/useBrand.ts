import { useMemo } from 'react';
import brandConfig from '../content/brand.json';

export interface BrandConfig {
  APP_NAME: string;
  COMPANY_NAME: string;
  TAGLINE: string;
  DESCRIPTION: string;
  VERSION: string;
  BRAND_COLORS: {
    primary: string;
    elevated: string;
    surface: string;
    accent: string;
    paper: string;
    gray: string;
  };
  STATE_COLORS: {
    success: string;
    warn: string;
    danger: string;
  };
  TYPOGRAPHY: {
    fontFamily: string;
    weights: {
      normal: number;
      medium: number;
      semibold: number;
      bold: number;
      extrabold: number;
    };
  };
  CONTACT: {
    email: string;
    website: string;
    documentation: string;
  };
  FEATURES: {
    tagline: string;
    highlights: string[];
  };
}

/**
 * Hook for accessing brand configuration and assets
 * Provides consistent access to brand tokens throughout the application
 */
export const useBrand = (): BrandConfig => {
  return useMemo(() => brandConfig as BrandConfig, []);
};

/**
 * Brand assets configuration
 * Centralized location for all brand assets and logos
 */
export const BRAND_ASSETS = {
  // Logo variants
  LOGO_LOCKUP: '/brand/autobotz-logo-lockup-orbit-quad.svg',
  LOGO_MARK: '/brand/autobotz-mark-orbit-quad.svg',
  LOGO_WORDMARK: '/brand/autobotz-wordmark-light.svg',
  
  // Logo variants for different backgrounds
  LOGO_LOCKUP_LIGHT: '/brand/autobotz-wordmark-light.svg',
  LOGO_LOCKUP_DARK: '/brand/autobotz-wordmark-dark.svg',
  
  // Favicons and app icons
  FAVICON: '/favicon.ico',
  FAVICON_16: '/assets/brand/favicon-16x16.png',
  FAVICON_32: '/assets/brand/favicon-32x32.png',
  APPLE_TOUCH_ICON: '/assets/brand/apple-touch-icon.png',
  
  // Social media and sharing
  OG_IMAGE: '/assets/brand/og-image.png',
  TWITTER_IMAGE: '/assets/brand/twitter-image.png',
  
  // App screenshots and marketing
  HERO_IMAGE: '/assets/brand/hero-image.png',
  DASHBOARD_SCREENSHOT: '/assets/brand/dashboard-screenshot.png',
  
  // Placeholder for missing assets
  PLACEHOLDER: '/assets/brand/placeholder.svg'
} as const;

/**
 * Utility function to validate brand token usage
 * Helps ensure consistent token application across components
 */
export const validateBrandToken = (token: string): boolean => {
  const validTokens = [
    // Brand tokens
    'brand-primary', 'brand-elevated', 'brand-surface', 
    'brand-accent', 'brand-paper', 'brand-gray',
    // State tokens
    'state-success', 'state-warn', 'state-danger',
    // Shadow tokens
    'shadow-elev-1', 'shadow-elev-2', 'shadow-focus',
    // Transition tokens
    'duration-fast', 'duration-base'
  ];
  
  return validTokens.some(validToken => token.includes(validToken));
};

/**
 * Get brand color value by token name
 * Useful for programmatic color access
 */
export const getBrandColor = (token: keyof BrandConfig['BRAND_COLORS'] | keyof BrandConfig['STATE_COLORS']): string => {
  const brand = brandConfig as BrandConfig;
  
  if (token in brand.BRAND_COLORS) {
    return brand.BRAND_COLORS[token as keyof BrandConfig['BRAND_COLORS']];
  }
  
  if (token in brand.STATE_COLORS) {
    return brand.STATE_COLORS[token as keyof BrandConfig['STATE_COLORS']];
  }
  
  console.warn(`Invalid brand color token: ${token}`);
  return brand.BRAND_COLORS.primary; // Fallback
};

export default useBrand;