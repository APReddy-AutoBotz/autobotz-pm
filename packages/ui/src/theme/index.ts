/**
 * AutoBotZ PM Theme System
 * Einstein-Level UI/UX Design System
 */

// Export all theme components
export * from './colors';
export * from './theme-provider';
export * from './animations';
export * from './utils';

// Export theme types
export type {
  DocumentType,
  RoleType,
  PriorityType,
  KanbanColumnType,
} from './colors';

export type {
  ThemeConfig,
  ThemeContextValue,
  ThemeProviderProps,
} from './theme-provider';

// Export commonly used theme constants
export {
  brandColors,
  documentColors,
  roleThemes,
  priorityColors,
  kanbanColors,
  darkModeColors,
  accessibilityColors,
} from './colors';

export {
  animationDurations,
  easingFunctions,
  animationClasses,
  microInteractions,
} from './animations';

export {
  commonColorCombinations,
} from './utils';