import { describe, it, expect, beforeEach } from 'vitest';
import {
  isTypingContext,
  isInputElement,
  isTextareaElement,
  isContentEditableElement,
  isWithinTypingContext,
  shouldBlockShortcuts
} from '../isTypingContext';

describe('isTypingContext', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  describe('isInputElement', () => {
    it('should return true for text input elements', () => {
      const input = document.createElement('input');
      input.type = 'text';
      expect(isInputElement(input)).toBe(true);
    });

    it('should return true for email input elements', () => {
      const input = document.createElement('input');
      input.type = 'email';
      expect(isInputElement(input)).toBe(true);
    });

    it('should return true for password input elements', () => {
      const input = document.createElement('input');
      input.type = 'password';
      expect(isInputElement(input)).toBe(true);
    });

    it('should return false for button input elements', () => {
      const input = document.createElement('input');
      input.type = 'button';
      expect(isInputElement(input)).toBe(false);
    });

    it('should return false for non-input elements', () => {
      const div = document.createElement('div');
      expect(isInputElement(div)).toBe(false);
    });
  });

  describe('isTextareaElement', () => {
    it('should return true for textarea elements', () => {
      const textarea = document.createElement('textarea');
      expect(isTextareaElement(textarea)).toBe(true);
    });

    it('should return false for non-textarea elements', () => {
      const div = document.createElement('div');
      expect(isTextareaElement(div)).toBe(false);
    });
  });

  describe('isContentEditableElement', () => {
    it('should return true for contenteditable="true" elements', () => {
      const div = document.createElement('div');
      div.contentEditable = 'true';
      expect(isContentEditableElement(div)).toBe(true);
    });

    it('should return true for elements with contenteditable attribute', () => {
      const div = document.createElement('div');
      div.setAttribute('contenteditable', 'true');
      expect(isContentEditableElement(div)).toBe(true);
    });

    it('should return false for non-contenteditable elements', () => {
      const div = document.createElement('div');
      expect(isContentEditableElement(div)).toBe(false);
    });
  });

  describe('isWithinTypingContext', () => {
    it('should return true when element is nested within an input', () => {
      const input = document.createElement('input');
      input.type = 'text';
      const span = document.createElement('span');
      input.appendChild(span);
      
      expect(isWithinTypingContext(span)).toBe(true);
    });

    it('should return false when element is not within typing context', () => {
      const div = document.createElement('div');
      const span = document.createElement('span');
      div.appendChild(span);
      
      expect(isWithinTypingContext(span)).toBe(false);
    });
  });

  describe('isTypingContext', () => {
    it('should return false for null target', () => {
      expect(isTypingContext(null)).toBe(false);
    });

    it('should return false for non-HTMLElement targets', () => {
      const textNode = document.createTextNode('text');
      expect(isTypingContext(textNode)).toBe(false);
    });

    it('should return true for text input elements', () => {
      const input = document.createElement('input');
      input.type = 'text';
      expect(isTypingContext(input)).toBe(true);
    });

    it('should return true for textarea elements', () => {
      const textarea = document.createElement('textarea');
      expect(isTypingContext(textarea)).toBe(true);
    });

    it('should return true for contenteditable elements', () => {
      const div = document.createElement('div');
      div.contentEditable = 'true';
      expect(isTypingContext(div)).toBe(true);
    });

    it('should return false for regular div elements', () => {
      const div = document.createElement('div');
      expect(isTypingContext(div)).toBe(false);
    });

    it('should return true for elements within typing context', () => {
      const input = document.createElement('input');
      input.type = 'text';
      const span = document.createElement('span');
      input.appendChild(span);
      
      expect(isTypingContext(span)).toBe(true);
    });
  });

  describe('shouldBlockShortcuts', () => {
    it('should return same result as isTypingContext', () => {
      const input = document.createElement('input');
      input.type = 'text';
      
      expect(shouldBlockShortcuts(input)).toBe(isTypingContext(input));
      expect(shouldBlockShortcuts(null)).toBe(isTypingContext(null));
    });
  });
});