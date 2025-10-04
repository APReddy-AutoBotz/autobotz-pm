/**
 * AutoBotZ PM Einstein-Level Color System
 * Advanced color psychology system with role-based theming
 */

// Core AutoBotZ Brand Colors
export const brandColors = {
  // Primary brand colors
  autobotNavy: 'rgb(var(--brand-primary))',
  robotOrange: 'rgb(var(--brand-accent))',
  electricBlue: 'rgb(var(--brand-secondary))',
  goldenSpark: '#FFD700',
  silverChrome: '#B8BCC8',
  
  // Extended palette
  darkNavy: '#0F1B2E',
  lightOrange: '#FFB366',
  deepBlue: '#2C3E50',
  processGreen: '#27AE60',
  mechanicalGray: '#5D6D7E',
  innovationPurple: '#8E44AD',
  futureSilver: '#95A5A6',
  electricCyan: '#00D4FF',
  
  // Status colors
  successGreen: 'rgb(var(--state-success))',
  warningAmber: 'rgb(var(--state-warn))',
  dangerRed: 'rgb(var(--state-danger))',
  infoBlue: 'rgb(var(--brand-secondary))',
  
  // Neutral colors
  warmWhite: '#FEFEFE',
  coolWhite: '#F8F9FA',
  techWhite: '#FDFDFD',
  softGray: '#ECF0F1',
} as const;

// Document Type Color Schemes
export const documentColors = {
  PDD: {
    primary: brandColors.robotOrange,
    secondary: brandColors.mechanicalGray,
    accent: brandColors.processGreen,
    background: brandColors.warmWhite,
    gradient: ['rgb(var(--brand-accent))', '#FFB366'],
    theme: 'automation-orange',
  },
  BRD: {
    primary: brandColors.electricBlue,
    secondary: brandColors.deepBlue,
    accent: brandColors.successGreen,
    background: brandColors.coolWhite,
    gradient: ['rgb(var(--brand-secondary))', 'rgb(var(--brand-secondary))'],
    theme: 'corporate-blue',
  },
  PRD: {
    primary: brandColors.innovationPurple,
    secondary: brandColors.futureSilver,
    accent: brandColors.electricCyan,
    background: brandColors.techWhite,
    gradient: ['#8E44AD', '#00D4FF'],
    theme: 'innovation-purple',
  },
} as const;

// Role-Based Interface Themes
export const roleThemes = {
  PM: {
    name: 'Product Manager',
    primary: brandColors.autobotNavy,
    accent: brandColors.robotOrange,
    secondary: brandColors.electricBlue,
    highlight: brandColors.goldenSpark,
    gradient: ['rgb(var(--brand-primary))', 'rgb(var(--brand-accent))'],
    cardGradient: ['rgb(var(--brand-secondary))', 'rgb(var(--brand-primary))'],
    className: 'theme-pm',
  },
  BA: {
    name: 'Business Analyst',
    primary: brandColors.electricBlue,
    accent: brandColors.goldenSpark,
    secondary: brandColors.autobotNavy,
    highlight: brandColors.silverChrome,
    gradient: ['rgb(var(--brand-secondary))', '#FFD700'],
    cardGradient: ['rgb(var(--brand-secondary))', '#FFFFFF'],
    className: 'theme-ba',
  },
  PA: {
    name: 'Process Analyst',
    primary: brandColors.processGreen,
    accent: brandColors.robotOrange,
    secondary: brandColors.electricBlue,
    highlight: brandColors.goldenSpark,
    gradient: ['#27AE60', 'rgb(var(--brand-accent))'],
    cardGradient: ['#27AE60', 'rgb(var(--brand-secondary))'],
    className: 'theme-pa',
  },
  SA: {
    name: 'Solution Architect',
    primary: brandColors.innovationPurple,
    accent: brandColors.futureSilver,
    secondary: brandColors.electricCyan,
    highlight: brandColors.goldenSpark,
    gradient: ['#8E44AD', '#95A5A6'],
    cardGradient: ['#8E44AD', 'rgb(var(--brand-secondary))'],
    className: 'theme-sa',
  },
} as const;

// Kanban Column Colors
export const kanbanColors = {
  backlog: {
    background: brandColors.softGray,
    border: brandColors.electricBlue,
    text: 'rgb(var(--brand-gray))',
  },
  todo: {
    background: 'linear-gradient(135deg, rgb(var(--brand-accent)) 0%, #FFB366 100%)',
    border: brandColors.robotOrange,
    text: '#FFFFFF',
  },
  inProgress: {
    background: brandColors.electricBlue,
    border: brandColors.electricBlue,
    text: '#FFFFFF',
    pulse: true,
  },
  review: {
    background: brandColors.innovationPurple,
    border: brandColors.innovationPurple,
    text: '#FFFFFF',
  },
  testing: {
    background: brandColors.warningAmber,
    border: brandColors.warningAmber,
    text: '#FFFFFF',
  },
  done: {
    background: brandColors.processGreen,
    border: brandColors.processGreen,
    text: '#FFFFFF',
    celebration: true,
  },
  blocked: {
    background: brandColors.dangerRed,
    border: brandColors.dangerRed,
    text: '#FFFFFF',
    pattern: 'warning-stripes',
  },
} as const;

// Priority Colors
export const priorityColors = {
  LOW: {
    color: '#6C757D',
    gradient: ['#6C757D', 'rgb(var(--brand-secondary))'],
    glow: false,
  },
  MEDIUM: {
    color: brandColors.electricBlue,
    gradient: ['rgb(var(--brand-secondary))', 'rgb(var(--brand-secondary))'],
    glow: true,
  },
  HIGH: {
    color: brandColors.robotOrange,
    gradient: ['rgb(var(--brand-accent))', '#FF6B35'],
    glow: true,
  },
  URGENT: {
    color: brandColors.dangerRed,
    gradient: ['rgb(var(--state-danger))', '#C0392B'],
    glow: true,
    pulse: true,
  },
} as const;

// Dark Mode Colors
export const darkModeColors = {
  background: 'rgb(var(--brand-surface))',
  surface: 'rgb(var(--brand-elevated))',
  surfaceHover: 'rgb(var(--brand-elevated))',
  text: 'rgb(var(--brand-paper))',
  textSecondary: 'rgb(var(--brand-gray))',
  border: 'rgb(var(--brand-gray))',
  accent: brandColors.robotOrange,
  primary: brandColors.electricBlue,
  success: 'rgb(var(--state-success))',
  warning: 'rgb(var(--state-warn))',
  error: 'rgb(var(--state-danger))',
} as const;

// Accessibility Colors (WCAG AAA compliant)
export const accessibilityColors = {
  highContrast: {
    background: '#FFFFFF',
    text: '#000000',
    primary: '#0066CC',
    secondary: '#666666',
    accent: '#FF6600',
    success: '#006600',
    warning: '#CC6600',
    error: '#CC0000',
  },
  colorBlind: {
    // Deuteranopia-friendly palette
    blue: '#0173B2',
    orange: '#DE8F05',
    green: '#029E73',
    red: '#CC78BC',
    purple: '#CA9161',
    brown: '#FBAFE4',
  },
} as const;

export type DocumentType = keyof typeof documentColors;
export type RoleType = keyof typeof roleThemes;
export type PriorityType = keyof typeof priorityColors;
export type KanbanColumnType = keyof typeof kanbanColors;