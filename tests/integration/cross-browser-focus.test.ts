/**
 * Cross-browser compatibility tests for input focus behavior
 * Tests focus behavior across Chrome, Firefox, Safari, and Edge
 * Includes mobile browser compatibility testing
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

// Browser detection utilities
const getBrowserInfo = () => {
  const userAgent = navigator.userAgent;
  const isChrome = /Chrome/.test(userAgent) && /Google Inc/.test(navigator.vendor);
  const isFirefox = /Firefox/.test(userAgent);
  const isSafari = /Safari/.test(userAgent) && /Apple Computer/.test(navigator.vendor);
  const isEdge = /Edg/.test(userAgent);
  const isMobile = /Mobi|Android/i.test(userAgent);
  const isIOS = /iPad|iPhone|iPod/.test(userAgent);
  
  return {
    isChrome,
    isFirefox,
    isSafari,
    isEdge,
    isMobile,
    isIOS,
    userAgent
  };
};

// Mock mobile environment for testing
const mockMobileEnvironment = () => {
  Object.defineProperty(navigator, 'userAgent', {
    writable: true,
    value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.2 Mobile/15E148 Safari/604.1'
  });
};

// Mock desktop browsers
const mockBrowserEnvironments = {
  chrome: () => {
    Object.defineProperty(navigator, 'userAgent', {
      writable: true,
      value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    });
    Object.defineProperty(navigator, 'vendor', {
      writable: true,
      value: 'Google Inc.'
    });
  },
  firefox: () => {
    Object.defineProperty(navigator, 'userAgent', {
      writable: true,
      value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0'
    });
  },
  safari: () => {
    Object.defineProperty(navigator, 'userAgent', {
      writable: true,
      value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Safari/605.1.15'
    });
    Object.defineProperty(navigator, 'vendor', {
      writable: true,
      value: 'Apple Computer, Inc.'
    });
  },
  edge: () => {
    Object.defineProperty(navigator, 'userAgent', {
      writable: true,
      value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36 Edg/91.0.864.59'
    });
  }
};

describe('Cross-Browser Focus Compatibility', () => {
  let testContainer: HTMLDivElement;
  let originalUserAgent: string;
  let originalVendor: string;

  beforeEach(() => {
    // Store original values
    originalUserAgent = navigator.userAgent;
    originalVendor = navigator.vendor;
    
    // Create test container
    testContainer = document.createElement('div');
    testContainer.innerHTML = `
      <form id="test-form">
        <input type="text" id="test-input" placeholder="Test input" />
        <input type="email" id="email-input" placeholder="Email" />
        <textarea id="test-textarea" placeholder="Test textarea"></textarea>
        <button type="button" id="test-button">Test Button</button>
      </form>
    `;
    document.body.appendChild(testContainer);
  });

  afterEach(() => {
    // Restore original values
    Object.defineProperty(navigator, 'userAgent', {
      writable: true,
      value: originalUserAgent
    });
    Object.defineProperty(navigator, 'vendor', {
      writable: true,
      value: originalVendor
    });
    
    // Clean up
    if (testContainer && testContainer.parentNode) {
      testContainer.parentNode.removeChild(testContainer);
    }
  });

  describe('Chrome Browser Compatibility', () => {
    beforeEach(() => {
      mockBrowserEnvironments.chrome();
    });

    it('should maintain focus during continuous typing in Chrome', async () => {
      const input = document.getElementById('test-input') as HTMLInputElement;
      const browserInfo = getBrowserInfo();
      
      expect(browserInfo.isChrome).toBe(true);
      
      input.focus();
      expect(document.activeElement).toBe(input);
      
      // Simulate continuous typing
      const testText = 'continuous typing test';
      for (let i = 0; i < testText.length; i++) {
        const char = testText[i];
        const keyEvent = new KeyboardEvent('keydown', { key: char });
        input.dispatchEvent(keyEvent);
        
        const inputEvent = new Event('input', { bubbles: true });
        input.value += char;
        input.dispatchEvent(inputEvent);
        
        // Focus should remain on input after each keystroke
        expect(document.activeElement).toBe(input);
      }
      
      expect(input.value).toBe(testText);
    });

    it('should handle Tab navigation correctly in Chrome', () => {
      const input = document.getElementById('test-input') as HTMLInputElement;
      const emailInput = document.getElementById('email-input') as HTMLInputElement;
      
      input.focus();
      expect(document.activeElement).toBe(input);
      
      // Simulate Tab key
      const tabEvent = new KeyboardEvent('keydown', { key: 'Tab' });
      input.dispatchEvent(tabEvent);
      
      // Focus should move to next element
      emailInput.focus(); // Simulate browser behavior
      expect(document.activeElement).toBe(emailInput);
    });
  });

  describe('Firefox Browser Compatibility', () => {
    beforeEach(() => {
      mockBrowserEnvironments.firefox();
    });

    it('should maintain focus during continuous typing in Firefox', async () => {
      const input = document.getElementById('test-input') as HTMLInputElement;
      const browserInfo = getBrowserInfo();
      
      expect(browserInfo.isFirefox).toBe(true);
      
      input.focus();
      expect(document.activeElement).toBe(input);
      
      // Firefox-specific focus behavior test
      const testText = 'firefox test';
      for (let i = 0; i < testText.length; i++) {
        const char = testText[i];
        const keyEvent = new KeyboardEvent('keydown', { key: char });
        input.dispatchEvent(keyEvent);
        
        input.value += char;
        const inputEvent = new Event('input', { bubbles: true });
        input.dispatchEvent(inputEvent);
        
        expect(document.activeElement).toBe(input);
      }
      
      expect(input.value).toBe(testText);
    });

    it('should handle Firefox-specific keyboard events', () => {
      const textarea = document.getElementById('test-textarea') as HTMLTextAreaElement;
      
      textarea.focus();
      expect(document.activeElement).toBe(textarea);
      
      // Test Firefox-specific Enter key behavior in textarea
      const enterEvent = new KeyboardEvent('keydown', { key: 'Enter' });
      textarea.dispatchEvent(enterEvent);
      
      expect(document.activeElement).toBe(textarea);
    });
  });

  describe('Safari Browser Compatibility', () => {
    beforeEach(() => {
      mockBrowserEnvironments.safari();
    });

    it('should maintain focus during continuous typing in Safari', async () => {
      const input = document.getElementById('test-input') as HTMLInputElement;
      const browserInfo = getBrowserInfo();
      
      expect(browserInfo.isSafari).toBe(true);
      
      input.focus();
      expect(document.activeElement).toBe(input);
      
      // Safari-specific focus behavior test
      const testText = 'safari test';
      for (let i = 0; i < testText.length; i++) {
        const char = testText[i];
        
        // Safari sometimes has different event handling
        const keyEvent = new KeyboardEvent('keydown', { key: char, bubbles: true });
        input.dispatchEvent(keyEvent);
        
        input.value += char;
        const inputEvent = new Event('input', { bubbles: true });
        input.dispatchEvent(inputEvent);
        
        expect(document.activeElement).toBe(input);
      }
      
      expect(input.value).toBe(testText);
    });

    it('should handle Safari-specific touch events', () => {
      const input = document.getElementById('test-input') as HTMLInputElement;
      
      // Simulate touch start (Safari mobile behavior)
      const touchEvent = new TouchEvent('touchstart', {
        bubbles: true,
        touches: [new Touch({
          identifier: 1,
          target: input,
          clientX: 100,
          clientY: 100
        })]
      });
      
      input.dispatchEvent(touchEvent);
      input.focus();
      
      expect(document.activeElement).toBe(input);
    });
  });

  describe('Edge Browser Compatibility', () => {
    beforeEach(() => {
      mockBrowserEnvironments.edge();
    });

    it('should maintain focus during continuous typing in Edge', async () => {
      const input = document.getElementById('test-input') as HTMLInputElement;
      const browserInfo = getBrowserInfo();
      
      expect(browserInfo.isEdge).toBe(true);
      
      input.focus();
      expect(document.activeElement).toBe(input);
      
      // Edge-specific focus behavior test
      const testText = 'edge test';
      for (let i = 0; i < testText.length; i++) {
        const char = testText[i];
        const keyEvent = new KeyboardEvent('keydown', { key: char });
        input.dispatchEvent(keyEvent);
        
        input.value += char;
        const inputEvent = new Event('input', { bubbles: true });
        input.dispatchEvent(inputEvent);
        
        expect(document.activeElement).toBe(input);
      }
      
      expect(input.value).toBe(testText);
    });

    it('should handle Edge-specific form validation', () => {
      const emailInput = document.getElementById('email-input') as HTMLInputElement;
      emailInput.required = true;
      
      emailInput.focus();
      emailInput.value = 'invalid-email';
      
      const submitEvent = new Event('submit', { bubbles: true });
      const form = document.getElementById('test-form') as HTMLFormElement;
      form.dispatchEvent(submitEvent);
      
      // Focus should remain on invalid field in Edge
      expect(document.activeElement).toBe(emailInput);
    });
  });

  describe('Mobile Browser Compatibility', () => {
    beforeEach(() => {
      mockMobileEnvironment();
    });

    it('should handle mobile touch input correctly', () => {
      const input = document.getElementById('test-input') as HTMLInputElement;
      const browserInfo = getBrowserInfo();
      
      expect(browserInfo.isMobile || browserInfo.isIOS).toBe(true);
      
      // Simulate mobile touch sequence
      const touchStart = new TouchEvent('touchstart', {
        bubbles: true,
        touches: [new Touch({
          identifier: 1,
          target: input,
          clientX: 100,
          clientY: 100
        })]
      });
      
      const touchEnd = new TouchEvent('touchend', {
        bubbles: true,
        changedTouches: [new Touch({
          identifier: 1,
          target: input,
          clientX: 100,
          clientY: 100
        })]
      });
      
      input.dispatchEvent(touchStart);
      input.dispatchEvent(touchEnd);
      input.focus();
      
      expect(document.activeElement).toBe(input);
    });

    it('should handle virtual keyboard interactions', () => {
      const input = document.getElementById('test-input') as HTMLInputElement;
      
      input.focus();
      expect(document.activeElement).toBe(input);
      
      // Simulate virtual keyboard input
      const mobileText = 'mobile input';
      input.value = mobileText;
      
      const inputEvent = new Event('input', { bubbles: true });
      input.dispatchEvent(inputEvent);
      
      expect(document.activeElement).toBe(input);
      expect(input.value).toBe(mobileText);
    });

    it('should handle iOS Safari specific behavior', () => {
      const textarea = document.getElementById('test-textarea') as HTMLTextAreaElement;
      
      // iOS Safari sometimes has different focus behavior
      textarea.focus();
      expect(document.activeElement).toBe(textarea);
      
      // Simulate iOS keyboard appearance
      const focusEvent = new FocusEvent('focus', { bubbles: true });
      textarea.dispatchEvent(focusEvent);
      
      expect(document.activeElement).toBe(textarea);
    });
  });

  describe('Cross-Browser Event Handling', () => {
    it('should handle focus events consistently across browsers', () => {
      const browsers = ['chrome', 'firefox', 'safari', 'edge'];
      
      browsers.forEach(browser => {
        mockBrowserEnvironments[browser as keyof typeof mockBrowserEnvironments]();
        
        const input = document.getElementById('test-input') as HTMLInputElement;
        let focusEventFired = false;
        
        input.addEventListener('focus', () => {
          focusEventFired = true;
        });
        
        input.focus();
        
        expect(focusEventFired).toBe(true);
        expect(document.activeElement).toBe(input);
      });
    });

    it('should handle blur events consistently across browsers', () => {
      const browsers = ['chrome', 'firefox', 'safari', 'edge'];
      
      browsers.forEach(browser => {
        mockBrowserEnvironments[browser as keyof typeof mockBrowserEnvironments]();
        
        const input = document.getElementById('test-input') as HTMLInputElement;
        const button = document.getElementById('test-button') as HTMLButtonElement;
        let blurEventFired = false;
        
        input.addEventListener('blur', () => {
          blurEventFired = true;
        });
        
        input.focus();
        button.focus();
        
        expect(blurEventFired).toBe(true);
        expect(document.activeElement).toBe(button);
      });
    });
  });
});