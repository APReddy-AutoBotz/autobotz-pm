/**
 * Tests for AutoBotZ PM Theme Accessibility
 */

import { describe, it, expect } from 'vitest';
import {
  brandColors,
  documentColors,
  roleThemes,
  priorityColors,
  kanbanColors,
  darkModeColors,
  accessibilityColors,
} from '../colors';
import {
  getContrastRatio,
  isAccessible,
  findAccessibleColor,
} from '../utils';

describe('Color Accessibility', () => {
  describe('Brand Colors Contrast', () => {
    it('should have accessible contrast for primary brand colors on white', () => {
      expect(isAccessible(brandColors.autobotNavy, '#FFFFFF')).toBe(true);
      expect(isAccessible(brandColors.robotOrange, '#FFFFFF')).toBe(true);
      expect(isAccessible(brandColors.electricBlue, '#FFFFFF')).toBe(true);
    });

    it('should have accessible contrast for status colors on white', () => {
      expect(isAccessible(brandColors.successGreen, '#FFFFFF')).toBe(true);
      expect(isAccessible(brandColors.dangerRed, '#FFFFFF')).toBe(true);
      expect(isAccessible(brandColors.warningAmber, '#FFFFFF')).toBe(true);
    });

    it('should have accessible contrast for text on dark backgrounds', () => {
      expect(isAccessible('#FFFFFF', brandColors.autobotNavy)).toBe(true);
      expect(isAccessible('#FFFFFF', brandColors.robotOrange)).toBe(true);
      expect(isAccessible('#FFFFFF', brandColors.electricBlue)).toBe(true);
    });
  });

  describe('Document Type Colors Accessibility', () => {
    it('should have accessible PDD colors', () => {
      const pdd = documentColors.PDD;
      expect(isAccessible(pdd.primary, pdd.background)).toBe(true);
      expect(isAccessible(pdd.secondary, pdd.background)).toBe(true);
      expect(isAccessible(pdd.accent, pdd.background)).toBe(true);
    });

    it('should have accessible BRD colors', () => {
      const brd = documentColors.BRD;
      expect(isAccessible(brd.primary, brd.background)).toBe(true);
      expect(isAccessible(brd.secondary, brd.background)).toBe(true);
      expect(isAccessible(brd.accent, brd.background)).toBe(true);
    });

    it('should have accessible PRD colors', () => {
      const prd = documentColors.PRD;
      expect(isAccessible(prd.primary, prd.background)).toBe(true);
      expect(isAccessible(prd.secondary, prd.background)).toBe(true);
      expect(isAccessible(prd.accent, prd.background)).toBe(true);
    });
  });

  describe('Role Theme Accessibility', () => {
    it('should have accessible PM theme colors', () => {
      const pm = roleThemes.PM;
      expect(isAccessible(pm.primary, '#FFFFFF')).toBe(true);
      expect(isAccessible('#FFFFFF', pm.primary)).toBe(true);
      expect(isAccessible(pm.accent, '#FFFFFF')).toBe(true);
    });

    it('should have accessible BA theme colors', () => {
      const ba = roleThemes.BA;
      expect(isAccessible(ba.primary, '#FFFFFF')).toBe(true);
      expect(isAccessible('#FFFFFF', ba.primary)).toBe(true);
      expect(isAccessible(ba.accent, '#000000')).toBe(true); // Golden spark on dark
    });

    it('should have accessible PA theme colors', () => {
      const pa = roleThemes.PA;
      expect(isAccessible(pa.primary, '#FFFFFF')).toBe(true);
      expect(isAccessible('#FFFFFF', pa.primary)).toBe(true);
      expect(isAccessible(pa.accent, '#FFFFFF')).toBe(true);
    });

    it('should have accessible SA theme colors', () => {
      const sa = roleThemes.SA;
      expect(isAccessible(sa.primary, '#FFFFFF')).toBe(true);
      expect(isAccessible('#FFFFFF', sa.primary)).toBe(true);
    });
  });

  describe('Priority Colors Accessibility', () => {
    it('should have accessible priority colors on white background', () => {
      expect(isAccessible(priorityColors.LOW.color, '#FFFFFF')).toBe(true);
      expect(isAccessible(priorityColors.MEDIUM.color, '#FFFFFF')).toBe(true);
      expect(isAccessible(priorityColors.HIGH.color, '#FFFFFF')).toBe(true);
      expect(isAccessible(priorityColors.URGENT.color, '#FFFFFF')).toBe(true);
    });

    it('should have accessible priority colors on dark background', () => {
      const darkBg = '#1A1F2E';
      expect(isAccessible('#FFFFFF', priorityColors.LOW.color)).toBe(true);
      expect(isAccessible('#FFFFFF', priorityColors.MEDIUM.color)).toBe(true);
      expect(isAccessible('#FFFFFF', priorityColors.HIGH.color)).toBe(true);
      expect(isAccessible('#FFFFFF', priorityColors.URGENT.color)).toBe(true);
    });
  });

  describe('Kanban Colors Accessibility', () => {
    it('should have accessible text colors on kanban columns', () => {
      // Test columns with white text
      const whiteTextColumns = ['todo', 'inProgress', 'review', 'testing', 'done', 'blocked'] as const;
      
      whiteTextColumns.forEach(column => {
        const columnColor = kanbanColors[column];
        if (columnColor.text === '#FFFFFF') {
          // For gradient backgrounds, test with the primary color
          const bgColor = column === 'todo' ? brandColors.robotOrange : 
                         column === 'inProgress' ? brandColors.electricBlue :
                         column === 'review' ? brandColors.innovationPurple :
                         column === 'testing' ? brandColors.warningAmber :
                         column === 'done' ? brandColors.processGreen :
                         brandColors.dangerRed;
          
          expect(isAccessible('#FFFFFF', bgColor)).toBe(true);
        }
      });
    });

    it('should have accessible backlog column', () => {
      const backlog = kanbanColors.backlog;
      expect(isAccessible(backlog.text, brandColors.softGray)).toBe(true);
    });
  });

  describe('Dark Mode Accessibility', () => {
    it('should have accessible dark mode text colors', () => {
      expect(isAccessible(darkModeColors.text, darkModeColors.background)).toBe(true);
      expect(isAccessible(darkModeColors.textSecondary, darkModeColors.background)).toBe(true);
    });

    it('should have accessible dark mode surface colors', () => {
      expect(isAccessible(darkModeColors.text, darkModeColors.surface)).toBe(true);
      expect(isAccessible(darkModeColors.text, darkModeColors.surfaceHover)).toBe(true);
    });

    it('should maintain brand color accessibility in dark mode', () => {
      expect(isAccessible(darkModeColors.accent, darkModeColors.background)).toBe(true);
      expect(isAccessible(darkModeColors.primary, darkModeColors.background)).toBe(true);
    });
  });

  describe('High Contrast Mode', () => {
    it('should have maximum contrast for high contrast mode', () => {
      const highContrast = accessibilityColors.highContrast;
      
      // Test perfect contrast
      expect(getContrastRatio(highContrast.text, highContrast.background)).toBeCloseTo(21, 0);
      
      // Test other colors meet AAA standards
      expect(isAccessible(highContrast.primary, highContrast.background, 'AAA')).toBe(true);
      expect(isAccessible(highContrast.secondary, highContrast.background, 'AAA')).toBe(true);
      expect(isAccessible(highContrast.accent, highContrast.background, 'AAA')).toBe(true);
    });

    it('should have accessible status colors in high contrast mode', () => {
      const highContrast = accessibilityColors.highContrast;
      
      expect(isAccessible(highContrast.success, highContrast.background, 'AAA')).toBe(true);
      expect(isAccessible(highContrast.warning, highContrast.background, 'AAA')).toBe(true);
      expect(isAccessible(highContrast.error, highContrast.background, 'AAA')).toBe(true);
    });
  });

  describe('Color Blind Accessibility', () => {
    it('should have distinct colors for color blind users', () => {
      const colorBlind = accessibilityColors.colorBlind;
      
      // Test that colors are sufficiently different
      const colors = Object.values(colorBlind);
      
      for (let i = 0; i < colors.length; i++) {
        for (let j = i + 1; j < colors.length; j++) {
          const ratio = getContrastRatio(colors[i], colors[j]);
          expect(ratio).toBeGreaterThan(1.5); // Minimum distinguishable difference
        }
      }
    });

    it('should provide alternative color schemes', () => {
      const colorBlind = accessibilityColors.colorBlind;
      
      // Ensure all required colors are present
      expect(colorBlind.blue).toBeDefined();
      expect(colorBlind.orange).toBeDefined();
      expect(colorBlind.green).toBeDefined();
      expect(colorBlind.red).toBeDefined();
      expect(colorBlind.purple).toBeDefined();
      expect(colorBlind.brown).toBeDefined();
    });
  });

  describe('Accessibility Utility Functions', () => {
    it('should find accessible alternatives for problematic colors', () => {
      // Test with a color that might not be accessible
      const problematicColor = '#CCCCCC';
      const accessibleColor = findAccessibleColor(problematicColor, '#FFFFFF');
      
      expect(isAccessible(accessibleColor, '#FFFFFF')).toBe(true);
    });

    it('should maintain color identity when finding accessible alternatives', () => {
      // Test that the accessible color is still recognizably similar
      const originalColor = brandColors.electricBlue;
      const accessibleColor = findAccessibleColor(originalColor, '#FFFFFF');
      
      // Should be accessible
      expect(isAccessible(accessibleColor, '#FFFFFF')).toBe(true);
      
      // Should be the same color if already accessible
      expect(accessibleColor).toBe(originalColor);
    });
  });

  describe('WCAG Compliance', () => {
    it('should meet WCAG AA standards for normal text', () => {
      const testCombinations = [
        { fg: brandColors.autobotNavy, bg: '#FFFFFF' },
        { fg: brandColors.robotOrange, bg: '#FFFFFF' },
        { fg: brandColors.electricBlue, bg: '#FFFFFF' },
        { fg: '#FFFFFF', bg: brandColors.autobotNavy },
        { fg: '#FFFFFF', bg: brandColors.robotOrange },
        { fg: '#FFFFFF', bg: brandColors.electricBlue },
      ];

      testCombinations.forEach(({ fg, bg }) => {
        expect(isAccessible(fg, bg, 'AA')).toBe(true);
      });
    });

    it('should meet WCAG AAA standards for important text', () => {
      const testCombinations = [
        { fg: brandColors.autobotNavy, bg: '#FFFFFF' },
        { fg: '#FFFFFF', bg: brandColors.autobotNavy },
        { fg: '#000000', bg: '#FFFFFF' },
      ];

      testCombinations.forEach(({ fg, bg }) => {
        expect(isAccessible(fg, bg, 'AAA')).toBe(true);
      });
    });
  });

  describe('Focus Indicators', () => {
    it('should have sufficient contrast for focus indicators', () => {
      // Test focus ring colors against various backgrounds
      const focusColor = brandColors.electricBlue;
      
      expect(isAccessible(focusColor, '#FFFFFF')).toBe(true);
      expect(isAccessible(focusColor, brandColors.softGray)).toBe(true);
      expect(isAccessible('#FFFFFF', focusColor)).toBe(true);
    });
  });

  describe('Error and Success States', () => {
    it('should have accessible error colors', () => {
      expect(isAccessible(brandColors.dangerRed, '#FFFFFF')).toBe(true);
      expect(isAccessible('#FFFFFF', brandColors.dangerRed)).toBe(true);
    });

    it('should have accessible success colors', () => {
      expect(isAccessible(brandColors.successGreen, '#FFFFFF')).toBe(true);
      expect(isAccessible('#FFFFFF', brandColors.successGreen)).toBe(true);
    });

    it('should have accessible warning colors', () => {
      expect(isAccessible(brandColors.warningAmber, '#FFFFFF')).toBe(true);
      expect(isAccessible('#FFFFFF', brandColors.warningAmber)).toBe(true);
    });
  });
});