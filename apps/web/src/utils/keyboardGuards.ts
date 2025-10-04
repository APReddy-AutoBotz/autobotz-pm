/**
 * Keyboard shortcut guards to prevent interference with text input
 * Ensures global shortcuts don't interfere with typing in input fields
 */

import { FLAGS } from '../config/flags';

/**
 * Check if the current target is a text input element
 */
export function isTypingContext(target: EventTarget | null): boolean {
  if (!target || !(target instanceof Element)) {
    return false;
  }

  const element = target as Element;
  const tagName = element.tagName.toLowerCase();
  
  // Check for input elements
  if (tagName === 'input') {
    const inputType = (element as HTMLInputElement).type.toLowerCase();
    // Allow shortcuts for non-text input types
    const nonTextTypes = ['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'image'];
    return !nonTextTypes.includes(inputType);
  }
  
  // Check for other text input elements
  if (tagName === 'textarea') {
    return true;
  }
  
  // Check for contenteditable elements
  if (element.hasAttribute('contenteditable')) {
    const contentEditable = element.getAttribute('contenteditable');
    return contentEditable === 'true' || contentEditable === '';
  }
  
  // Check for elements with role="textbox"
  if (element.getAttribute('role') === 'textbox') {
    return true;
  }
  
  return false;
}

/**
 * Check if shortcuts should be disabled globally
 */
export function shouldDisableShortcuts(): boolean {
  return FLAGS.DISABLE_SHORTCUTS;
}

/**
 * Safe event handler wrapper that respects typing context
 */
export function createSafeKeyboardHandler(
  handler: (event: KeyboardEvent) => void,
  options: {
    allowInTypingContext?: boolean;
    preventDefault?: boolean;
  } = {}
): (event: KeyboardEvent) => void {
  return (event: KeyboardEvent) => {
    // Check if shortcuts are globally disabled
    if (shouldDisableShortcuts()) {
      return;
    }
    
    // Check if we're in a typing context and it's not allowed
    if (!options.allowInTypingContext && isTypingContext(event.target)) {
      return;
    }
    
    // Prevent default if specified and not in typing context
    if (options.preventDefault && !isTypingContext(event.target)) {
      event.preventDefault();
    }
    
    // Execute the handler
    handler(event);
  };
}

/**
 * Global keyboard event listener with typing context guards
 */
export class SafeKeyboardManager {
  private handlers: Map<string, (event: KeyboardEvent) => void> = new Map();
  private isListening = false;

  /**
   * Add a keyboard shortcut handler
   */
  addHandler(
    key: string, 
    handler: (event: KeyboardEvent) => void,
    options: {
      allowInTypingContext?: boolean;
      preventDefault?: boolean;
      ctrlKey?: boolean;
      altKey?: boolean;
      shiftKey?: boolean;
      metaKey?: boolean;
    } = {}
  ): void {
    const safeHandler = createSafeKeyboardHandler(handler, options);
    const handlerKey = this.createHandlerKey(key, options);
    
    this.handlers.set(handlerKey, (event: KeyboardEvent) => {
      // Check modifier keys
      if (options.ctrlKey && !event.ctrlKey) return;
      if (options.altKey && !event.altKey) return;
      if (options.shiftKey && !event.shiftKey) return;
      if (options.metaKey && !event.metaKey) return;
      
      // Check if the key matches
      if (event.key.toLowerCase() === key.toLowerCase() || event.code === key) {
        safeHandler(event);
      }
    });
    
    this.startListening();
  }

  /**
   * Remove a keyboard shortcut handler
   */
  removeHandler(
    key: string,
    options: {
      ctrlKey?: boolean;
      altKey?: boolean;
      shiftKey?: boolean;
      metaKey?: boolean;
    } = {}
  ): void {
    const handlerKey = this.createHandlerKey(key, options);
    this.handlers.delete(handlerKey);
    
    if (this.handlers.size === 0) {
      this.stopListening();
    }
  }

  /**
   * Clear all handlers
   */
  clearHandlers(): void {
    this.handlers.clear();
    this.stopListening();
  }

  private createHandlerKey(key: string, options: any): string {
    const modifiers = [];
    if (options.ctrlKey) modifiers.push('ctrl');
    if (options.altKey) modifiers.push('alt');
    if (options.shiftKey) modifiers.push('shift');
    if (options.metaKey) modifiers.push('meta');
    
    return `${modifiers.join('+')}+${key.toLowerCase()}`;
  }

  private globalKeyHandler = (event: KeyboardEvent) => {
    // Don't process if shortcuts are disabled
    if (shouldDisableShortcuts()) {
      return;
    }
    
    // Execute all matching handlers
    this.handlers.forEach(handler => {
      handler(event);
    });
  };

  private startListening(): void {
    if (!this.isListening) {
      document.addEventListener('keydown', this.globalKeyHandler, true);
      this.isListening = true;
    }
  }

  private stopListening(): void {
    if (this.isListening) {
      document.removeEventListener('keydown', this.globalKeyHandler, true);
      this.isListening = false;
    }
  }

  /**
   * Cleanup method for component unmounting
   */
  destroy(): void {
    this.clearHandlers();
  }
}

// Global instance for the application
export const globalKeyboardManager = new SafeKeyboardManager();

/**
 * React hook for safe keyboard shortcuts
 */
export function useSafeKeyboard() {
  return {
    addHandler: globalKeyboardManager.addHandler.bind(globalKeyboardManager),
    removeHandler: globalKeyboardManager.removeHandler.bind(globalKeyboardManager),
    isTypingContext,
    shouldDisableShortcuts
  };
}

/**
 * Utility to check if an event should be prevented
 */
export function shouldPreventDefault(event: KeyboardEvent): boolean {
  // Never prevent default in typing contexts
  if (isTypingContext(event.target)) {
    return false;
  }
  
  // Don't prevent if shortcuts are disabled
  if (shouldDisableShortcuts()) {
    return false;
  }
  
  return true;
}