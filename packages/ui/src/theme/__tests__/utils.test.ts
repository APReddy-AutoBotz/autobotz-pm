/**
 * Tests for AutoBotZ PM Theme Utilities
 */

import { describe, it, expect, vi } from 'vitest';
import {
  hexToRgb,
  rgbToHex,
  adjustBrightness,
  addAlpha,
  detectSystemTheme,
  detectReducedMotion,
  detectHighContrast,
  getRoleTheme,
  getDocumentTheme,
  getPriorityColor,
  generateRoleCSS,
  generateDocumentCSS,
  getContrastRatio,
  isAccessible,
  findAccessibleColor,
  getThemeAnimationClass,
  createGradient,
  validateThemeConfig,
  sanitizeThemeConfig,
  generateColorPalette,
  generateComplementaryColors,
} from '../utils';
import { roleThemes, documentColors, priorityColors } from '../colors';

// Mock window.matchMedia
const matchMediaMock = vi.fn().mockImplementation(query => ({
  matches: false,
  media: query,
}));

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: matchMediaMock,
});

describe('Color Manipulation Utilities', () => {
  describe('hexToRgb', () => {
    it('should convert hex to RGB', () => {
      expect(hexToRgb('#FF0000')).toEqual({ r: 255, g: 0, b: 0 });
      expect(hexToRgb('#00FF00')).toEqual({ r: 0, g: 255, b: 0 });
      expect(hexToRgb('#0000FF')).toEqual({ r: 0, g: 0, b: 255 });
    });

    it('should handle hex without hash', () => {
      expect(hexToRgb('FF0000')).toEqual({ r: 255, g: 0, b: 0 });
    });

    it('should return null for invalid hex', () => {
      expect(hexToRgb('invalid')).toBeNull();
      expect(hexToRgb('#GG0000')).toBeNull();
    });
  });

  describe('rgbToHex', () => {
    it('should convert RGB to hex', () => {
      expect(rgbToHex(255, 0, 0)).toBe('#ff0000');
      expect(rgbToHex(0, 255, 0)).toBe('#00ff00');
      expect(rgbToHex(0, 0, 255)).toBe('#0000ff');
    });
  });

  describe('adjustBrightness', () => {
    it('should brighten colors', () => {
      const result = adjustBrightness('#808080', 50);
      expect(result).not.toBe('#808080');
      // Should be brighter
      const original = hexToRgb('#808080')!;
      const adjusted = hexToRgb(result)!;
      expect(adjusted.r).toBeGreaterThan(original.r);
    });

    it('should darken colors', () => {
      const result = adjustBrightness('#808080', -50);
      expect(result).not.toBe('#808080');
      // Should be darker
      const original = hexToRgb('#808080')!;
      const adjusted = hexToRgb(result)!;
      expect(adjusted.r).toBeLessThan(original.r);
    });

    it('should handle invalid hex gracefully', () => {
      expect(adjustBrightness('invalid', 50)).toBe('invalid');
    });
  });

  describe('addAlpha', () => {
    it('should add alpha to hex color', () => {
      expect(addAlpha('#FF0000', 0.5)).toBe('rgba(255, 0, 0, 0.5)');
      expect(addAlpha('#00FF00', 0.8)).toBe('rgba(0, 255, 0, 0.8)');
    });

    it('should handle invalid hex gracefully', () => {
      expect(addAlpha('invalid', 0.5)).toBe('invalid');
    });
  });
});

describe('System Detection Utilities', () => {
  beforeEach(() => {
    matchMediaMock.mockClear();
  });

  describe('detectSystemTheme', () => {
    it('should detect dark theme', () => {
      matchMediaMock.mockReturnValue({ matches: true });
      expect(detectSystemTheme()).toBe('dark');
    });

    it('should detect light theme', () => {
      matchMediaMock.mockReturnValue({ matches: false });
      expect(detectSystemTheme()).toBe('light');
    });

    it('should return light theme when window is undefined', () => {
      const originalWindow = global.window;
      // @ts-ignore
      delete global.window;
      expect(detectSystemTheme()).toBe('light');
      global.window = originalWindow;
    });
  });

  describe('detectReducedMotion', () => {
    it('should detect reduced motion preference', () => {
      matchMediaMock.mockReturnValue({ matches: true });
      expect(detectReducedMotion()).toBe(true);
    });

    it('should detect normal motion preference', () => {
      matchMediaMock.mockReturnValue({ matches: false });
      expect(detectReducedMotion()).toBe(false);
    });
  });

  describe('detectHighContrast', () => {
    it('should detect high contrast preference', () => {
      matchMediaMock.mockReturnValue({ matches: true });
      expect(detectHighContrast()).toBe(true);
    });

    it('should detect normal contrast preference', () => {
      matchMediaMock.mockReturnValue({ matches: false });
      expect(detectHighContrast()).toBe(false);
    });
  });
});

describe('Theme Getter Utilities', () => {
  describe('getRoleTheme', () => {
    it('should return correct role theme', () => {
      expect(getRoleTheme('PM')).toBe(roleThemes.PM);
      expect(getRoleTheme('BA')).toBe(roleThemes.BA);
      expect(getRoleTheme('PA')).toBe(roleThemes.PA);
      expect(getRoleTheme('SA')).toBe(roleThemes.SA);
    });
  });

  describe('getDocumentTheme', () => {
    it('should return correct document theme', () => {
      expect(getDocumentTheme('PDD')).toBe(documentColors.PDD);
      expect(getDocumentTheme('BRD')).toBe(documentColors.BRD);
      expect(getDocumentTheme('PRD')).toBe(documentColors.PRD);
    });
  });

  describe('getPriorityColor', () => {
    it('should return correct priority color', () => {
      expect(getPriorityColor('LOW')).toBe(priorityColors.LOW);
      expect(getPriorityColor('MEDIUM')).toBe(priorityColors.MEDIUM);
      expect(getPriorityColor('HIGH')).toBe(priorityColors.HIGH);
      expect(getPriorityColor('URGENT')).toBe(priorityColors.URGENT);
    });
  });
});

describe('CSS Generation Utilities', () => {
  describe('generateRoleCSS', () => {
    it('should generate CSS custom properties for role', () => {
      const css = generateRoleCSS('PM');
      expect(css['--theme-primary']).toBe(roleThemes.PM.primary);
      expect(css['--theme-accent']).toBe(roleThemes.PM.accent);
      expect(css['--theme-gradient']).toContain('linear-gradient');
    });
  });

  describe('generateDocumentCSS', () => {
    it('should generate CSS custom properties for document type', () => {
      const css = generateDocumentCSS('PDD');
      expect(css['--doc-primary']).toBe(documentColors.PDD.primary);
      expect(css['--doc-secondary']).toBe(documentColors.PDD.secondary);
      expect(css['--doc-gradient']).toContain('linear-gradient');
    });
  });
});

describe('Accessibility Utilities', () => {
  describe('getContrastRatio', () => {
    it('should calculate contrast ratio', () => {
      const ratio = getContrastRatio('#FFFFFF', '#000000');
      expect(ratio).toBeCloseTo(21, 0); // Perfect contrast
    });

    it('should handle same colors', () => {
      const ratio = getContrastRatio('#FFFFFF', '#FFFFFF');
      expect(ratio).toBe(1); // No contrast
    });
  });

  describe('isAccessible', () => {
    it('should validate AA accessibility', () => {
      expect(isAccessible('#FFFFFF', '#000000', 'AA')).toBe(true);
      expect(isAccessible('#FFFFFF', '#FFFFFF', 'AA')).toBe(false);
    });

    it('should validate AAA accessibility', () => {
      expect(isAccessible('#FFFFFF', '#000000', 'AAA')).toBe(true);
      expect(isAccessible('#FFFFFF', '#808080', 'AAA')).toBe(false);
    });
  });

  describe('findAccessibleColor', () => {
    it('should find accessible color variant', () => {
      const accessibleColor = findAccessibleColor('#808080', '#FFFFFF');
      expect(isAccessible(accessibleColor, '#FFFFFF')).toBe(true);
    });

    it('should return original color if already accessible', () => {
      const accessibleColor = findAccessibleColor('#000000', '#FFFFFF');
      expect(accessibleColor).toBe('#000000');
    });
  });
});

describe('Animation Utilities', () => {
  describe('getThemeAnimationClass', () => {
    it('should return base class when not respecting reduced motion', () => {
      const result = getThemeAnimationClass('animate-bounce', false);
      expect(result).toBe('animate-bounce');
    });

    it('should add reduced motion fallback', () => {
      const result = getThemeAnimationClass('animate-bounce', true, 'transition-opacity');
      expect(result).toBe('animate-bounce motion-reduce:transition-opacity');
    });

    it('should use default fallback', () => {
      const result = getThemeAnimationClass('animate-bounce');
      expect(result).toBe('animate-bounce motion-reduce:transition-colors');
    });
  });

  describe('createGradient', () => {
    it('should create gradient with default direction', () => {
      const gradient = createGradient(['#FF0000', '#00FF00', '#0000FF']);
      expect(gradient).toBe('linear-gradient(135deg, #FF0000 0%, #00FF00 50%, #0000FF 100%)');
    });

    it('should create gradient with custom direction', () => {
      const gradient = createGradient(['#FF0000', '#00FF00'], '90deg');
      expect(gradient).toBe('linear-gradient(90deg, #FF0000 0%, #00FF00 100%)');
    });
  });
});

describe('Theme Validation Utilities', () => {
  describe('validateThemeConfig', () => {
    it('should validate complete config', () => {
      const config = {
        role: 'PM',
        darkMode: false,
        highContrast: false,
        colorBlindMode: false,
        reducedMotion: false,
      };
      expect(validateThemeConfig(config)).toBe(true);
    });

    it('should reject incomplete config', () => {
      const config = { role: 'PM' };
      expect(validateThemeConfig(config)).toBe(false);
    });
  });

  describe('sanitizeThemeConfig', () => {
    it('should sanitize valid config', () => {
      const config = {
        role: 'PM',
        documentType: 'PDD',
        darkMode: true,
        highContrast: false,
        colorBlindMode: false,
        reducedMotion: false,
      };
      const sanitized = sanitizeThemeConfig(config);
      expect(sanitized.role).toBe('PM');
      expect(sanitized.documentType).toBe('PDD');
    });

    it('should fix invalid role', () => {
      const config = { role: 'INVALID' };
      const sanitized = sanitizeThemeConfig(config);
      expect(sanitized.role).toBe('PM');
    });

    it('should remove invalid document type', () => {
      const config = { documentType: 'INVALID' };
      const sanitized = sanitizeThemeConfig(config);
      expect(sanitized.documentType).toBeUndefined();
    });

    it('should convert values to booleans', () => {
      const config = {
        darkMode: 'true',
        highContrast: 1,
        colorBlindMode: null,
        reducedMotion: undefined,
      };
      const sanitized = sanitizeThemeConfig(config);
      expect(sanitized.darkMode).toBe(true);
      expect(sanitized.highContrast).toBe(true);
      expect(sanitized.colorBlindMode).toBe(false);
      expect(sanitized.reducedMotion).toBe(false);
    });
  });
});

describe('Color Palette Utilities', () => {
  describe('generateColorPalette', () => {
    it('should generate color palette', () => {
      const palette = generateColorPalette('#808080', 5);
      expect(palette).toHaveLength(5);
      expect(palette[0]).not.toBe(palette[4]); // Should be different shades
    });

    it('should use default count', () => {
      const palette = generateColorPalette('#808080');
      expect(palette).toHaveLength(9);
    });
  });

  describe('generateComplementaryColors', () => {
    it('should generate complementary colors', () => {
      const colors = generateComplementaryColors('#FF0000');
      expect(colors.complementary).toBeDefined();
      expect(colors.triadic).toHaveLength(2);
      expect(colors.analogous).toHaveLength(2);
      expect(colors.splitComplementary).toHaveLength(2);
    });

    it('should handle invalid hex gracefully', () => {
      const colors = generateComplementaryColors('invalid');
      expect(colors.complementary).toBe('invalid');
      expect(colors.triadic[0]).toBe('invalid');
    });
  });
});