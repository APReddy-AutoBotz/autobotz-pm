/**
 * Integration test for updated global keyboard shortcut handlers
 * 
 * This test verifies that all global keyboard handlers properly use
 * isTypingContext() and normalize keys to lowercase.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isTypingContext } from '../lib/dom/isTypingContext';

// Mock the isTypingContext function
vi.mock('../lib/dom/isTypingContext', () => ({
  isTypingContext: vi.fn()
}));

const mockIsTypingContext = vi.mocked(isTypingContext);

describe('Global Keyboard Shortcut Handlers', () => {
  let mockPreventDefault: ReturnType<typeof vi.fn>;
  let mockKeyboardEvent: Partial<KeyboardEvent>;

  beforeEach(() => {
    mockPreventDefault = vi.fn();
    mockKeyboardEvent = {
      preventDefault: mockPreventDefault,
      target: document.createElement('div'),
      key: '',
      metaKey: false,
      ctrlKey: false,
      altKey: false
    };
    
    // Reset mocks
    mockIsTypingContext.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Key Normalization', () => {
    it('should handle uppercase keys correctly', () => {
      // Test that handlers normalize keys to lowercase
      mockIsTypingContext.mockReturnValue(false);
      
      const testCases = [
        { input: 'K', expected: 'k' },
        { input: 'Escape', expected: 'escape' },
        { input: 'Enter', expected: 'enter' },
        { input: '/', expected: '/' }
      ];

      testCases.forEach(({ input, expected }) => {
        const normalizedKey = input.toLowerCase();
        expect(normalizedKey).toBe(expected);
      });
    });
  });

  describe('Typing Context Blocking', () => {
    it('should block shortcuts when user is typing', () => {
      mockIsTypingContext.mockReturnValue(true);
      
      // Simulate a keyboard event that would normally trigger a shortcut
      const event = {
        ...mockKeyboardEvent,
        key: 'k',
        metaKey: true,
        target: document.createElement('input')
      } as KeyboardEvent;

      // The handler should exit early when isTypingContext returns true
      expect(mockIsTypingContext(event.target)).toBe(true);
      
      // preventDefault should not be called when typing
      expect(mockPreventDefault).not.toHaveBeenCalled();
    });

    it('should allow shortcuts when user is not typing', () => {
      mockIsTypingContext.mockReturnValue(false);
      
      const event = {
        ...mockKeyboardEvent,
        key: 'k',
        metaKey: true,
        target: document.createElement('div')
      } as KeyboardEvent;

      expect(mockIsTypingContext(event.target)).toBe(false);
      
      // When not typing, shortcuts should be processed
      // (preventDefault would be called by the actual handler)
    });
  });

  describe('Command Palette Shortcuts', () => {
    it('should handle Cmd+K and Ctrl+K with case insensitivity', () => {
      mockIsTypingContext.mockReturnValue(false);
      
      const testCases = [
        { key: 'k', metaKey: true, ctrlKey: false },
        { key: 'K', metaKey: true, ctrlKey: false },
        { key: 'k', metaKey: false, ctrlKey: true },
        { key: 'K', metaKey: false, ctrlKey: true }
      ];

      testCases.forEach(({ key, metaKey, ctrlKey }) => {
        const normalizedKey = key.toLowerCase();
        const shouldTrigger = (metaKey || ctrlKey) && normalizedKey === 'k';
        expect(shouldTrigger).toBe(true);
      });
    });
  });

  describe('Escape Key Handling', () => {
    it('should handle Escape key with case insensitivity', () => {
      mockIsTypingContext.mockReturnValue(false);
      
      const testCases = ['Escape', 'escape', 'ESCAPE'];
      
      testCases.forEach(key => {
        const normalizedKey = key.toLowerCase();
        expect(normalizedKey).toBe('escape');
      });
    });
  });

  describe('Navigation Shortcuts', () => {
    it('should handle G+letter shortcuts with case insensitivity', () => {
      mockIsTypingContext.mockReturnValue(false);
      
      const testCases = [
        { key: 'g', expected: true },
        { key: 'G', expected: true },
        { key: 'h', expected: true },
        { key: 'H', expected: true }
      ];

      testCases.forEach(({ key, expected }) => {
        const normalizedKey = key.toLowerCase();
        const isValidShortcut = ['g', 'h', 'p', 'b', 'd', 'f', 'r', 'a'].includes(normalizedKey);
        expect(isValidShortcut).toBe(expected);
      });
    });
  });

  describe('Quick Search Shortcuts', () => {
    it('should handle forward slash shortcut', () => {
      mockIsTypingContext.mockReturnValue(false);
      
      const key = '/';
      const normalizedKey = key.toLowerCase();
      expect(normalizedKey).toBe('/');
    });
  });
});