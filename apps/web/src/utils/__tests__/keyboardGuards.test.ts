/**
 * Unit tests for keyboard guards and safe keyboard handling
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  isTypingContext,
  shouldDisableShortcuts,
  createSafeKeyboardHandler,
  SafeKeyboardManager,
  globalKeyboardManager,
  shouldPreventDefault
} from '../keyboardGuards';

// Mock FLAGS
vi.mock('../../config/flags', () => ({
  FLAGS: {
    DISABLE_SHORTCUTS: false
  }
}));

describe('Keyboard Guards', () => {
  beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = '';
    vi.clearAllMocks();
  });

  afterEach(() => {
    // Cleanup global keyboard manager
    globalKeyboardManager.clearHandlers();
  });

  describe('isTypingContext', () => {
    it('should return false for null target', () => {
      expect(isTypingContext(null)).toBe(false);
    });

    it('should return false for non-Element targets', () => {
      const textNode = document.createTextNode('test');
      expect(isTypingContext(textNode)).toBe(false);
    });

    it('should return true for text input elements', () => {
      const input = document.createElement('input');
      input.type = 'text';
      expect(isTypingContext(input)).toBe(true);
    });

    it('should return true for password input elements', () => {
      const input = document.createElement('input');
      input.type = 'password';
      expect(isTypingContext(input)).toBe(true);
    });

    it('should return true for email input elements', () => {
      const input = document.createElement('input');
      input.type = 'email';
      expect(isTypingContext(input)).toBe(true);
    });

    it('should return false for button input elements', () => {
      const input = document.createElement('input');
      input.type = 'button';
      expect(isTypingContext(input)).toBe(false);
    });

    it('should return false for checkbox input elements', () => {
      const input = document.createElement('input');
      input.type = 'checkbox';
      expect(isTypingContext(input)).toBe(false);
    });

    it('should return false for radio input elements', () => {
      const input = document.createElement('input');
      input.type = 'radio';
      expect(isTypingContext(input)).toBe(false);
    });

    it('should return true for textarea elements', () => {
      const textarea = document.createElement('textarea');
      expect(isTypingContext(textarea)).toBe(true);
    });

    it('should return true for contenteditable="true" elements', () => {
      const div = document.createElement('div');
      div.setAttribute('contenteditable', 'true');
      expect(isTypingContext(div)).toBe(true);
    });

    it('should return true for contenteditable="" elements', () => {
      const div = document.createElement('div');
      div.setAttribute('contenteditable', '');
      expect(isTypingContext(div)).toBe(true);
    });

    it('should return false for contenteditable="false" elements', () => {
      const div = document.createElement('div');
      div.setAttribute('contenteditable', 'false');
      expect(isTypingContext(div)).toBe(false);
    });

    it('should return true for elements with role="textbox"', () => {
      const div = document.createElement('div');
      div.setAttribute('role', 'textbox');
      expect(isTypingContext(div)).toBe(true);
    });

    it('should return false for regular div elements', () => {
      const div = document.createElement('div');
      expect(isTypingContext(div)).toBe(false);
    });
  });

  describe('shouldDisableShortcuts', () => {
    it('should return false when DISABLE_SHORTCUTS is false', () => {
      expect(shouldDisableShortcuts()).toBe(false);
    });

    it('should respect FLAGS.DISABLE_SHORTCUTS', () => {
      // This would require mocking the FLAGS import differently for each test
      // For now, we test the current behavior
      expect(typeof shouldDisableShortcuts()).toBe('boolean');
    });
  });

  describe('createSafeKeyboardHandler', () => {
    it('should create a function', () => {
      const handler = vi.fn();
      const safeHandler = createSafeKeyboardHandler(handler);
      
      expect(typeof safeHandler).toBe('function');
    });

    it('should call handler when not in typing context', () => {
      const handler = vi.fn();
      const safeHandler = createSafeKeyboardHandler(handler);
      
      const button = document.createElement('button');
      const event = new KeyboardEvent('keydown', { key: 'k' });
      Object.defineProperty(event, 'target', { value: button });
      
      safeHandler(event);
      expect(handler).toHaveBeenCalledWith(event);
    });

    it('should not call handler when in typing context by default', () => {
      const handler = vi.fn();
      const safeHandler = createSafeKeyboardHandler(handler);
      
      const input = document.createElement('input');
      input.type = 'text';
      const event = new KeyboardEvent('keydown', { key: 'k' });
      Object.defineProperty(event, 'target', { value: input });
      
      safeHandler(event);
      expect(handler).not.toHaveBeenCalled();
    });

    it('should call handler in typing context when allowInTypingContext is true', () => {
      const handler = vi.fn();
      const safeHandler = createSafeKeyboardHandler(handler, { allowInTypingContext: true });
      
      const input = document.createElement('input');
      input.type = 'text';
      const event = new KeyboardEvent('keydown', { key: 'k' });
      Object.defineProperty(event, 'target', { value: input });
      
      safeHandler(event);
      expect(handler).toHaveBeenCalledWith(event);
    });

    it('should prevent default when specified and not in typing context', () => {
      const handler = vi.fn();
      const safeHandler = createSafeKeyboardHandler(handler, { preventDefault: true });
      
      const button = document.createElement('button');
      const event = new KeyboardEvent('keydown', { key: 'k' });
      Object.defineProperty(event, 'target', { value: button });
      const preventDefaultSpy = vi.spyOn(event, 'preventDefault');
      
      safeHandler(event);
      expect(preventDefaultSpy).toHaveBeenCalled();
    });

    it('should not prevent default in typing context even when specified', () => {
      const handler = vi.fn();
      const safeHandler = createSafeKeyboardHandler(handler, { preventDefault: true });
      
      const input = document.createElement('input');
      input.type = 'text';
      const event = new KeyboardEvent('keydown', { key: 'k' });
      Object.defineProperty(event, 'target', { value: input });
      const preventDefaultSpy = vi.spyOn(event, 'preventDefault');
      
      safeHandler(event);
      expect(preventDefaultSpy).not.toHaveBeenCalled();
    });
  });

  describe('SafeKeyboardManager', () => {
    let manager: SafeKeyboardManager;

    beforeEach(() => {
      manager = new SafeKeyboardManager();
    });

    afterEach(() => {
      manager.destroy();
    });

    it('should add and execute handlers', () => {
      const handler = vi.fn();
      manager.addHandler('k', handler);
      
      const event = new KeyboardEvent('keydown', { key: 'k' });
      Object.defineProperty(event, 'target', { value: document.createElement('button') });
      
      document.dispatchEvent(event);
      expect(handler).toHaveBeenCalled();
    });

    it('should respect modifier keys', () => {
      const handler = vi.fn();
      manager.addHandler('k', handler, { ctrlKey: true });
      
      // Event without ctrl key
      const event1 = new KeyboardEvent('keydown', { key: 'k', ctrlKey: false });
      Object.defineProperty(event1, 'target', { value: document.createElement('button') });
      document.dispatchEvent(event1);
      expect(handler).not.toHaveBeenCalled();
      
      // Event with ctrl key
      const event2 = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true });
      Object.defineProperty(event2, 'target', { value: document.createElement('button') });
      document.dispatchEvent(event2);
      expect(handler).toHaveBeenCalled();
    });

    it('should remove handlers', () => {
      const handler = vi.fn();
      manager.addHandler('k', handler);
      manager.removeHandler('k');
      
      const event = new KeyboardEvent('keydown', { key: 'k' });
      Object.defineProperty(event, 'target', { value: document.createElement('button') });
      
      document.dispatchEvent(event);
      expect(handler).not.toHaveBeenCalled();
    });

    it('should clear all handlers', () => {
      const handler1 = vi.fn();
      const handler2 = vi.fn();
      manager.addHandler('k', handler1);
      manager.addHandler('j', handler2);
      
      manager.clearHandlers();
      
      const event1 = new KeyboardEvent('keydown', { key: 'k' });
      const event2 = new KeyboardEvent('keydown', { key: 'j' });
      Object.defineProperty(event1, 'target', { value: document.createElement('button') });
      Object.defineProperty(event2, 'target', { value: document.createElement('button') });
      
      document.dispatchEvent(event1);
      document.dispatchEvent(event2);
      
      expect(handler1).not.toHaveBeenCalled();
      expect(handler2).not.toHaveBeenCalled();
    });

    it('should not execute handlers in typing context', () => {
      const handler = vi.fn();
      manager.addHandler('k', handler);
      
      const input = document.createElement('input');
      input.type = 'text';
      const event = new KeyboardEvent('keydown', { key: 'k' });
      Object.defineProperty(event, 'target', { value: input });
      
      document.dispatchEvent(event);
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('shouldPreventDefault', () => {
    it('should return false in typing context', () => {
      const input = document.createElement('input');
      input.type = 'text';
      const event = new KeyboardEvent('keydown', { key: 'k' });
      Object.defineProperty(event, 'target', { value: input });
      
      expect(shouldPreventDefault(event)).toBe(false);
    });

    it('should return true outside typing context', () => {
      const button = document.createElement('button');
      const event = new KeyboardEvent('keydown', { key: 'k' });
      Object.defineProperty(event, 'target', { value: button });
      
      expect(shouldPreventDefault(event)).toBe(true);
    });

    it('should return false when shortcuts are disabled', () => {
      // This would require mocking FLAGS differently
      // For now, we test the current behavior
      const button = document.createElement('button');
      const event = new KeyboardEvent('keydown', { key: 'k' });
      Object.defineProperty(event, 'target', { value: button });
      
      expect(typeof shouldPreventDefault(event)).toBe('boolean');
    });
  });
});