/**
 * Simple Focus Manager - Non-intrusive focus handling
 * 
 * This replaces the aggressive focus restoration system with a simple,
 * non-intrusive approach that doesn't interfere with normal typing.
 */

interface SimpleFocusOptions {
  enabled?: boolean;
  debugMode?: boolean;
}

class SimpleFocusManager {
  private enabled = true;
  private debugMode = false;

  configure(options: SimpleFocusOptions) {
    this.enabled = options.enabled ?? true;
    this.debugMode = options.debugMode ?? false;
  }

  start() {
    if (this.debugMode) {
      console.log('[SimpleFocus] Started (non-intrusive mode)');
    }
  }

  stop() {
    if (this.debugMode) {
      console.log('[SimpleFocus] Stopped');
    }
  }

  // Minimal interface for compatibility
  getFocusState() {
    return null;
  }

  triggerRestore() {
    return false;
  }
}

export const simpleFocusManager = new SimpleFocusManager();

// Export for compatibility with existing code
export const focusRestorationManager = simpleFocusManager;

export default simpleFocusManager;