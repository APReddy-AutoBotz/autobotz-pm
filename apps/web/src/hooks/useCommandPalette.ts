/**
 * Command Palette Hook
 * Provides command palette state management and integration
 */

import { useState, useCallback } from 'react';
import { FLAGS } from '../config/flags';

export interface CommandPaletteState {
  isOpen: boolean;
  openPalette: () => void;
  closePalette: () => void;
  togglePalette: () => void;
}

/**
 * Hook for managing command palette state
 */
export function useCommandPalette(): CommandPaletteState {
  const [isOpen, setIsOpen] = useState(false);

  const openPalette = useCallback(() => {
    // Don't open if shortcuts are disabled
    if (FLAGS.DISABLE_SHORTCUTS) {
      return;
    }
    setIsOpen(true);
  }, []);

  const closePalette = useCallback(() => {
    setIsOpen(false);
  }, []);

  const togglePalette = useCallback(() => {
    if (FLAGS.DISABLE_SHORTCUTS) {
      return;
    }
    setIsOpen(prev => !prev);
  }, []);

  return {
    isOpen,
    openPalette,
    closePalette,
    togglePalette
  };
}

/**
 * Command palette context for sharing state across components
 */
export interface CommandPaletteContextValue extends CommandPaletteState {
  // Additional context methods can be added here
}