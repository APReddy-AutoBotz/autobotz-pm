/**
 * Example Usage of isTypingContext Utility
 * 
 * This file demonstrates how to use the isTypingContext utility
 * in global keyboard event handlers to prevent shortcuts from
 * interfering with user typing.
 */

import React from 'react';
import { isTypingContext } from './isTypingContext';

/**
 * Example: Command Palette Handler (Cmd/Ctrl + K)
 */
export function handleCommandPaletteShortcut(event: KeyboardEvent): void {
  // Check if user is typing - if so, don't trigger the command palette
  if (isTypingContext(event.target)) {
    return; // Early return - let the user continue typing
  }

  // Normalize key to lowercase for consistent handling
  const key = event.key.toLowerCase();

  // Check for Cmd+K or Ctrl+K
  const isCommandK = (event.metaKey || event.ctrlKey) && key === 'k';
  
  if (isCommandK) {
    event.preventDefault();
    // Open command palette logic here
    console.log('Opening command palette...');
  }
}

/**
 * Example: Quick Search Handler (/)
 */
export function handleQuickSearchShortcut(event: KeyboardEvent): void {
  // Don't trigger quick search if user is typing in an input
  if (isTypingContext(event.target)) {
    return; // Let the user type normally
  }

  // Normalize key to lowercase for consistent handling
  const key = event.key.toLowerCase();

  if (key === '/') {
    event.preventDefault();
    // Focus search input logic here
    console.log('Focusing search input...');
  }
}

/**
 * Example: Global Keyboard Handler Setup
 */
export function setupGlobalKeyboardHandlers(): void {
  document.addEventListener('keydown', (event) => {
    // Handle Command Palette
    handleCommandPaletteShortcut(event);
    
    // Handle Quick Search
    handleQuickSearchShortcut(event);
    
    // Add other global shortcuts here...
  });
}

/**
 * Example: React Hook for Global Shortcuts
 */
export function useGlobalShortcuts() {
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Always check typing context first
      if (isTypingContext(event.target)) {
        return; // Don't process any shortcuts while typing
      }

      // Normalize key to lowercase for consistent handling
      const key = event.key.toLowerCase();
      
      // Handle various shortcuts
      if ((event.metaKey || event.ctrlKey) && key === 'k') {
        event.preventDefault();
        // Open command palette
      } else if (key === '/' && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        // Focus search
      }
      // Add more shortcuts as needed
    };

    document.addEventListener('keydown', handleKeyDown);
    
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);
}