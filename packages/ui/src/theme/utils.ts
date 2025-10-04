/**
 * AutoBotZ PM Theme Utilities
 * Helper functions for theme management and color manipulation
 */

import { brandColors, roleThemes, documentColors, priorityColors, kanbanColors, type RoleType, type DocumentType, type PriorityType } from './colors';

// Color manipulation utilities
export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}

export function rgbToHex(r: number, g: number, b: number): string {
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

export function adjustBrightness(hex: string, percent: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  
  const adjust = (value: number) => Math.max(0, Math.min(255, Math.round(value * (1 + percent / 100))));
  
  return rgbToHex(adjust(rgb.r), adjust(rgb.g), adjust(rgb.b));
}

export function addAlpha(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

// Theme detection utilities
export function detectSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function detectReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function detectHighContrast(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-contrast: high)').matches;
}

// Role-based theme utilities
export function getRoleTheme(role: RoleType) {
  return roleThemes[role];
}

export function getDocumentTheme(type: DocumentType) {
  return documentColors[type];
}

export function getPriorityColor(priority: PriorityType) {
  return priorityColors[priority];
}

export function getKanbanColumnColor(column: keyof typeof kanbanColors) {
  return kanbanColors[column];
}

// CSS custom property generators
export function generateRoleCSS(role: RoleType): Record<string, string> {
  const theme = roleThemes[role];
  return {
    '--theme-primary': theme.primary,
    '--theme-accent': theme.accent,
    '--theme-secondary': theme.secondary,
    '--theme-highlight': theme.highlight,
    '--theme-gradient': `linear-gradient(135deg, ${theme.gradient[0]} 0%, ${theme.gradient[1]} 100%)`,
    '--theme-card-gradient': `linear-gradient(135deg, ${theme.cardGradient[0]} 0%, ${theme.cardGradient[1]} 100%)`,
  };
}

export function generateDocumentCSS(type: DocumentType): Record<string, string> {
  const theme = documentColors[type];
  return {
    '--doc-primary': theme.primary,
    '--doc-secondary': theme.secondary,
    '--doc-accent': theme.accent,
    '--doc-background': theme.background,
    '--doc-gradient': `linear-gradient(135deg, ${theme.gradient[0]} 0%, ${theme.gradient[1]} 100%)`,
  };
}

// Accessibility utilities
export function getContrastRatio(color1: string, color2: string): number {
  const getLuminance = (hex: string): number => {
    const rgb = hexToRgb(hex);
    if (!rgb) return 0;
    
    const [r, g, b] = [rgb.r, rgb.g, rgb.b].map(c => {
      c = c / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  
  const lum1 = getLuminance(color1);
  const lum2 = getLuminance(color2);
  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);
  
  return (brightest + 0.05) / (darkest + 0.05);
}

export function isAccessible(foreground: string, background: string, level: 'AA' | 'AAA' = 'AA'): boolean {
  const ratio = getContrastRatio(foreground, background);
  return level === 'AA' ? ratio >= 4.5 : ratio >= 7;
}

export function findAccessibleColor(baseColor: string, background: string, level: 'AA' | 'AAA' = 'AA'): string {
  let adjustedColor = baseColor;
  let adjustment = 0;
  const step = 5;
  
  while (!isAccessible(adjustedColor, background, level) && Math.abs(adjustment) < 100) {
    adjustment = adjustment <= 0 ? Math.abs(adjustment) + step : -adjustment;
    adjustedColor = adjustBrightness(baseColor, adjustment);
  }
  
  return adjustedColor;
}

// Animation utilities
export function getThemeAnimationClass(
  baseClass: string,
  respectsReducedMotion = true,
  reducedMotionFallback = 'transition-colors'
): string {
  if (!respectsReducedMotion) return baseClass;
  return `${baseClass} motion-reduce:${reducedMotionFallback}`;
}

export function createGradient(colors: string[], direction = '135deg'): string {
  const colorStops = colors.map((color, index) => 
    `${color} ${(index / (colors.length - 1)) * 100}%`
  ).join(', ');
  
  return `linear-gradient(${direction}, ${colorStops})`;
}

// Theme validation utilities
export function validateThemeConfig(config: any): boolean {
  const requiredFields = ['role', 'darkMode', 'highContrast', 'colorBlindMode', 'reducedMotion'];
  return requiredFields.every(field => field in config);
}

export function sanitizeThemeConfig(config: any): any {
  const validRoles: RoleType[] = ['PM', 'BA', 'PA', 'SA'];
  const validDocumentTypes: DocumentType[] = ['PDD', 'BRD', 'PRD'];
  
  return {
    role: validRoles.includes(config.role) ? config.role : 'PM',
    documentType: config.documentType && validDocumentTypes.includes(config.documentType) 
      ? config.documentType 
      : undefined,
    darkMode: Boolean(config.darkMode),
    highContrast: Boolean(config.highContrast),
    colorBlindMode: Boolean(config.colorBlindMode),
    reducedMotion: Boolean(config.reducedMotion),
  };
}

// Color palette generators
export function generateColorPalette(baseColor: string, count = 9): string[] {
  const palette: string[] = [];
  const step = 100 / (count - 1);
  
  for (let i = 0; i < count; i++) {
    const brightness = -50 + (step * i);
    palette.push(adjustBrightness(baseColor, brightness));
  }
  
  return palette;
}

export function generateComplementaryColors(baseColor: string): {
  complementary: string;
  triadic: [string, string];
  analogous: [string, string];
  splitComplementary: [string, string];
} {
  const rgb = hexToRgb(baseColor);
  if (!rgb) {
    return {
      complementary: baseColor,
      triadic: [baseColor, baseColor],
      analogous: [baseColor, baseColor],
      splitComplementary: [baseColor, baseColor],
    };
  }
  
  // Convert to HSL for easier manipulation
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  
  return {
    complementary: hslToHex((hsl.h + 180) % 360, hsl.s, hsl.l),
    triadic: [
      hslToHex((hsl.h + 120) % 360, hsl.s, hsl.l),
      hslToHex((hsl.h + 240) % 360, hsl.s, hsl.l),
    ],
    analogous: [
      hslToHex((hsl.h + 30) % 360, hsl.s, hsl.l),
      hslToHex((hsl.h - 30 + 360) % 360, hsl.s, hsl.l),
    ],
    splitComplementary: [
      hslToHex((hsl.h + 150) % 360, hsl.s, hsl.l),
      hslToHex((hsl.h + 210) % 360, hsl.s, hsl.l),
    ],
  };
}

// Helper functions for color space conversion
function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  
  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToHex(h: number, s: number, l: number): string {
  h /= 360;
  s /= 100;
  l /= 100;
  
  const hue2rgb = (p: number, q: number, t: number): number => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1/6) return p + (q - p) * 6 * t;
    if (t < 1/2) return q;
    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
    return p;
  };
  
  let r: number, g: number, b: number;
  
  if (s === 0) {
    r = g = b = l; // achromatic
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1/3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1/3);
  }
  
  return rgbToHex(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255));
}

// Export commonly used color combinations
export const commonColorCombinations = {
  primary: {
    background: brandColors.autobotNavy,
    text: '#FFFFFF',
    accent: brandColors.robotOrange,
  },
  secondary: {
    background: brandColors.electricBlue,
    text: '#FFFFFF',
    accent: brandColors.goldenSpark,
  },
  success: {
    background: brandColors.processGreen,
    text: '#FFFFFF',
    accent: brandColors.goldenSpark,
  },
  warning: {
    background: brandColors.warningAmber,
    text: '#FFFFFF',
    accent: brandColors.autobotNavy,
  },
  danger: {
    background: brandColors.dangerRed,
    text: '#FFFFFF',
    accent: brandColors.goldenSpark,
  },
} as const;