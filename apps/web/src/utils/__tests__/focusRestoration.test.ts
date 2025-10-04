/**
 * Tests for Focus Restoration Utility
 */

import { vi, beforeEach, afterEach, describe, it, expect } from 'vitest';
import { focusRestorationManager } from '../focusRestoration';

// Mock DOM methods
const mockFocus = vi.fn();
const mockSetSelectionRange = vi.fn();
const mockAddEventListener = vi.fn();
const mockRemoveEventListener = vi.fn();

// Mock HTMLElement
Object.defineProperty(HTMLElement.prototype, 'focus', {
  value: mockFocus,
  writable: true
});

Object.defineProperty(HTMLInputElement.prototype, 'setSelectionRange', {
  value: mockSetSelectionRange,
  writable: true
});

// Mock document methods
Object.defineProperty(document, 'addEventListener', {
  value: mockAddEventListener,
  writable: true
});

Object.defineProperty(document, 'removeEventListener', {
  value: mockRemoveEventListener,
  writable: true
});

// Mock MutationObserver
const mockObserve = vi.fn();
const mockDisconnect = vi.fn();
global.MutationObserver = vi.fn().mockImplementation(() => ({
  observe: mockObserve,
  disconnect: mockDisconnect
}));

describe('FocusRestorationManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    focusRestorationManager.stop(); // Ensure clean state
  });

  afterEach(() => {
    focusRestorationManager.stop();
  });

  describe('Configuration', () => {
    it('should configure with default options', () => {
      focusRestorationManager.configure({});
      expect(focusRestorationManager).toBeDefined();
    });

    it('should configure with custom options', () => {
      focusRestorationManager.configure({
        enabled: false,
        restoreDelay: 50,
        maxRestoreAttempts: 5,
        debugMode: true,
        excludeSelectors: ['.no-restore']
      });
      expect(focusRestorationManager).toBeDefined();
    });
  });

  describe('Start and Stop', () => {
    it('should start monitoring when enabled', () => {
      focusRestorationManager.configure({ enabled: true });
      focusRestorationManager.start();

      expect(mockAddEventListener).toHaveBeenCalledWith('focusin', expect.any(Function), true);
      expect(mockAddEventListener).toHaveBeenCalledWith('focusout', expect.any(Function), true);
      expect(mockAddEventListener).toHaveBeenCalledWith('input', expect.any(Function), true);
      expect(mockAddEventListener).toHaveBeenCalledWith('keydown', expect.any(Function), true);
      expect(mockObserve).toHaveBeenCalled();
    });

    it('should not start monitoring when disabled', () => {
      focusRestorationManager.configure({ enabled: false });
      focusRestorationManager.start();

      // Should not add event listeners when disabled
      expect(mockAddEventListener).not.toHaveBeenCalled();
    });

    it('should stop monitoring and clean up', () => {
      focusRestorationManager.configure({ enabled: true });
      focusRestorationManager.start();
      focusRestorationManager.stop();

      expect(mockRemoveEventListener).toHaveBeenCalled();
      expect(mockDisconnect).toHaveBeenCalled();
    });
  });

  describe('Focus State Management', () => {
    it('should return null focus state initially', () => {
      const focusState = focusRestorationManager.getFocusState();
      expect(focusState).toBeNull();
    });

    it('should trigger restore when possible', () => {
      // Create a mock element
      const mockElement = document.createElement('input');
      mockElement.focus = mockFocus;
      document.body.appendChild(mockElement);

      // Simulate having a last focused element
      (focusRestorationManager as any).lastFocusedElement = mockElement;

      const result = focusRestorationManager.triggerRestore();
      expect(result).toBe(true);
      expect(mockFocus).toHaveBeenCalled();

      document.body.removeChild(mockElement);
    });

    it('should not trigger restore when no element available', () => {
      const result = focusRestorationManager.triggerRestore();
      expect(result).toBe(false);
    });
  });

  describe('Element Tracking', () => {
    it('should track focusable input elements', () => {
      const input = document.createElement('input');
      input.type = 'text';
      
      const shouldTrack = (focusRestorationManager as any).shouldTrackElement(input);
      expect(shouldTrack).toBe(true);
    });

    it('should track focusable textarea elements', () => {
      const textarea = document.createElement('textarea');
      
      const shouldTrack = (focusRestorationManager as any).shouldTrackElement(textarea);
      expect(shouldTrack).toBe(true);
    });

    it('should not track disabled elements', () => {
      const input = document.createElement('input');
      input.disabled = true;
      
      const shouldTrack = (focusRestorationManager as any).shouldTrackElement(input);
      expect(shouldTrack).toBe(false);
    });

    it('should not track excluded elements', () => {
      focusRestorationManager.configure({
        excludeSelectors: ['.no-restore']
      });

      const input = document.createElement('input');
      input.className = 'no-restore';
      
      const shouldTrack = (focusRestorationManager as any).shouldTrackElement(input);
      expect(shouldTrack).toBe(false);
    });

    it('should not track non-focusable elements', () => {
      const div = document.createElement('div');
      
      const shouldTrack = (focusRestorationManager as any).shouldTrackElement(div);
      expect(shouldTrack).toBe(false);
    });
  });

  describe('Element Description', () => {
    it('should generate element description with id', () => {
      const input = document.createElement('input');
      input.id = 'test-input';
      input.type = 'text';
      
      const description = (focusRestorationManager as any).getElementDescription(input);
      expect(description).toBe('input[type="text"]#test-input');
    });

    it('should generate element description with classes', () => {
      const input = document.createElement('input');
      input.className = 'form-control input-field';
      input.type = 'email';
      
      const description = (focusRestorationManager as any).getElementDescription(input);
      expect(description).toBe('input[type="email"].form-control.input-field');
    });

    it('should generate element description for textarea', () => {
      const textarea = document.createElement('textarea');
      textarea.id = 'comment';
      
      const description = (focusRestorationManager as any).getElementDescription(textarea);
      expect(description).toBe('textarea#comment');
    });
  });

  describe('Similar Element Finding', () => {
    it('should find element by id', () => {
      const originalInput = document.createElement('input');
      originalInput.id = 'test-input';
      
      const newInput = document.createElement('input');
      newInput.id = 'test-input';
      document.body.appendChild(newInput);

      const focusState = {
        element: originalInput,
        timestamp: Date.now()
      };

      const similar = (focusRestorationManager as any).findSimilarElement(focusState);
      expect(similar).toBe(newInput);

      document.body.removeChild(newInput);
    });

    it('should find element by name', () => {
      const originalInput = document.createElement('input');
      originalInput.name = 'email';
      
      const newInput = document.createElement('input');
      newInput.name = 'email';
      document.body.appendChild(newInput);

      const focusState = {
        element: originalInput,
        timestamp: Date.now()
      };

      const similar = (focusRestorationManager as any).findSimilarElement(focusState);
      expect(similar).toBe(newInput);

      document.body.removeChild(newInput);
    });

    it('should return null when no similar element found', () => {
      const originalInput = document.createElement('input');
      originalInput.id = 'unique-input';

      const focusState = {
        element: originalInput,
        timestamp: Date.now()
      };

      const similar = (focusRestorationManager as any).findSimilarElement(focusState);
      expect(similar).toBeNull();
    });
  });
});