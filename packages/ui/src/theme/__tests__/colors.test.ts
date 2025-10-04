/**
 * Tests for AutoBotZ PM Color System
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

describe('Brand Colors', () => {
  it('should have all required brand colors', () => {
    expect(brandColors.autobotNavy).toBe('#1B365D');
    expect(brandColors.robotOrange).toBe('#FF8C42');
    expect(brandColors.electricBlue).toBe('#4A90E2');
    expect(brandColors.goldenSpark).toBe('#FFD700');
    expect(brandColors.silverChrome).toBe('#B8BCC8');
  });

  it('should have extended palette colors', () => {
    expect(brandColors.darkNavy).toBe('#0F1B2E');
    expect(brandColors.processGreen).toBe('#27AE60');
    expect(brandColors.innovationPurple).toBe('#8E44AD');
  });

  it('should have status colors', () => {
    expect(brandColors.successGreen).toBe('#28A745');
    expect(brandColors.warningAmber).toBe('#F39C12');
    expect(brandColors.dangerRed).toBe('#E74C3C');
  });
});

describe('Document Colors', () => {
  it('should have PDD color scheme', () => {
    const pdd = documentColors.PDD;
    expect(pdd.primary).toBe(brandColors.robotOrange);
    expect(pdd.secondary).toBe(brandColors.mechanicalGray);
    expect(pdd.accent).toBe(brandColors.processGreen);
    expect(pdd.theme).toBe('automation-orange');
  });

  it('should have BRD color scheme', () => {
    const brd = documentColors.BRD;
    expect(brd.primary).toBe(brandColors.electricBlue);
    expect(brd.secondary).toBe(brandColors.deepBlue);
    expect(brd.accent).toBe(brandColors.successGreen);
    expect(brd.theme).toBe('corporate-blue');
  });

  it('should have PRD color scheme', () => {
    const prd = documentColors.PRD;
    expect(prd.primary).toBe(brandColors.innovationPurple);
    expect(prd.secondary).toBe(brandColors.futureSilver);
    expect(prd.accent).toBe(brandColors.electricCyan);
    expect(prd.theme).toBe('innovation-purple');
  });

  it('should have gradients for each document type', () => {
    expect(documentColors.PDD.gradient).toHaveLength(2);
    expect(documentColors.BRD.gradient).toHaveLength(2);
    expect(documentColors.PRD.gradient).toHaveLength(2);
  });
});

describe('Role Themes', () => {
  it('should have PM theme', () => {
    const pm = roleThemes.PM;
    expect(pm.name).toBe('Product Manager');
    expect(pm.primary).toBe(brandColors.autobotNavy);
    expect(pm.accent).toBe(brandColors.robotOrange);
    expect(pm.className).toBe('theme-pm');
  });

  it('should have BA theme', () => {
    const ba = roleThemes.BA;
    expect(ba.name).toBe('Business Analyst');
    expect(ba.primary).toBe(brandColors.electricBlue);
    expect(ba.accent).toBe(brandColors.goldenSpark);
    expect(ba.className).toBe('theme-ba');
  });

  it('should have PA theme', () => {
    const pa = roleThemes.PA;
    expect(pa.name).toBe('Process Analyst');
    expect(pa.primary).toBe(brandColors.processGreen);
    expect(pa.accent).toBe(brandColors.robotOrange);
    expect(pa.className).toBe('theme-pa');
  });

  it('should have SA theme', () => {
    const sa = roleThemes.SA;
    expect(sa.name).toBe('Solution Architect');
    expect(sa.primary).toBe(brandColors.innovationPurple);
    expect(sa.accent).toBe(brandColors.futureSilver);
    expect(sa.className).toBe('theme-sa');
  });

  it('should have gradients for each role', () => {
    Object.values(roleThemes).forEach(theme => {
      expect(theme.gradient).toHaveLength(2);
      expect(theme.cardGradient).toHaveLength(2);
    });
  });
});

describe('Priority Colors', () => {
  it('should have all priority levels', () => {
    expect(priorityColors.LOW).toBeDefined();
    expect(priorityColors.MEDIUM).toBeDefined();
    expect(priorityColors.HIGH).toBeDefined();
    expect(priorityColors.URGENT).toBeDefined();
  });

  it('should have appropriate glow settings', () => {
    expect(priorityColors.LOW.glow).toBe(false);
    expect(priorityColors.MEDIUM.glow).toBe(true);
    expect(priorityColors.HIGH.glow).toBe(true);
    expect(priorityColors.URGENT.glow).toBe(true);
  });

  it('should have pulse for urgent priority', () => {
    expect(priorityColors.URGENT.pulse).toBe(true);
  });
});

describe('Kanban Colors', () => {
  it('should have all column types', () => {
    expect(kanbanColors.backlog).toBeDefined();
    expect(kanbanColors.todo).toBeDefined();
    expect(kanbanColors.inProgress).toBeDefined();
    expect(kanbanColors.review).toBeDefined();
    expect(kanbanColors.testing).toBeDefined();
    expect(kanbanColors.done).toBeDefined();
    expect(kanbanColors.blocked).toBeDefined();
  });

  it('should have special effects for appropriate columns', () => {
    expect(kanbanColors.inProgress.pulse).toBe(true);
    expect(kanbanColors.done.celebration).toBe(true);
    expect(kanbanColors.blocked.pattern).toBe('warning-stripes');
  });

  it('should have appropriate text colors', () => {
    expect(kanbanColors.todo.text).toBe('#FFFFFF');
    expect(kanbanColors.done.text).toBe('#FFFFFF');
    expect(kanbanColors.blocked.text).toBe('#FFFFFF');
  });
});

describe('Dark Mode Colors', () => {
  it('should have all required dark mode colors', () => {
    expect(darkModeColors.background).toBeDefined();
    expect(darkModeColors.surface).toBeDefined();
    expect(darkModeColors.text).toBeDefined();
    expect(darkModeColors.border).toBeDefined();
  });

  it('should maintain brand colors in dark mode', () => {
    expect(darkModeColors.accent).toBe(brandColors.robotOrange);
    expect(darkModeColors.primary).toBe(brandColors.electricBlue);
  });
});

describe('Accessibility Colors', () => {
  it('should have high contrast colors', () => {
    const highContrast = accessibilityColors.highContrast;
    expect(highContrast.background).toBe('#FFFFFF');
    expect(highContrast.text).toBe('#000000');
  });

  it('should have color blind friendly palette', () => {
    const colorBlind = accessibilityColors.colorBlind;
    expect(colorBlind.blue).toBeDefined();
    expect(colorBlind.orange).toBeDefined();
    expect(colorBlind.green).toBeDefined();
  });
});

describe('Color Validation', () => {
  it('should have valid hex colors', () => {
    const hexRegex = /^#[0-9A-F]{6}$/i;
    
    Object.values(brandColors).forEach(color => {
      expect(color).toMatch(hexRegex);
    });
  });

  it('should have consistent color naming', () => {
    // Check that all role themes have consistent structure
    Object.values(roleThemes).forEach(theme => {
      expect(theme).toHaveProperty('name');
      expect(theme).toHaveProperty('primary');
      expect(theme).toHaveProperty('accent');
      expect(theme).toHaveProperty('className');
    });
  });
});