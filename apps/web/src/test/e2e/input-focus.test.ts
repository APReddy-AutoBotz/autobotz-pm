/**
 * E2E Test for Input Focus Fix
 * 
 * This test verifies that users can type continuously in input fields
 * without having to click for each character.
 */

import { test, expect } from '@playwright/test';

test.describe('Input Focus Behavior', () => {
  test('should allow continuous typing in login form', async ({ page }) => {
    // Navigate to login page
    await page.goto('/login');
    
    // Click on email input once
    const emailInput = page.locator('input[type="email"]');
    await emailInput.click();
    
    // Type full email without additional clicks
    const testEmail = 'test@example.com';
    await emailInput.type(testEmail);
    
    // Verify the full email was entered
    await expect(emailInput).toHaveValue(testEmail);
    
    // Move to password field
    const passwordInput = page.locator('input[type="password"]');
    await passwordInput.click();
    
    // Type full password without additional clicks
    const testPassword = 'mySecurePassword123';
    await passwordInput.type(testPassword);
    
    // Verify the full password was entered
    await expect(passwordInput).toHaveValue(testPassword);
  });

  test('should allow continuous typing in text areas', async ({ page }) => {
    // Navigate to a page with textarea (assuming there's a form page)
    await page.goto('/');
    
    // Find a textarea element
    const textarea = page.locator('textarea').first();
    
    if (await textarea.count() > 0) {
      await textarea.click();
      
      // Type multiple lines without additional clicks
      const testText = 'This is line 1\\nThis is line 2\\nThis is line 3 with more text';
      await textarea.type(testText);
      
      // Verify the full text was entered
      await expect(textarea).toHaveValue(testText.replace(/\\\\n/g, '\\n'));
    }
  });

  test('should maintain focus during rapid typing', async ({ page }) => {
    await page.goto('/login');
    
    const emailInput = page.locator('input[type="email"]');
    await emailInput.click();
    
    // Type rapidly to test focus stability
    const rapidText = 'rapid.typing.test@example.com';
    
    // Type character by character with minimal delay
    for (const char of rapidText) {
      await emailInput.type(char, { delay: 10 });
    }
    
    // Verify all characters were entered
    await expect(emailInput).toHaveValue(rapidText);
  });

  test('should handle keyboard navigation between fields', async ({ page }) => {
    await page.goto('/login');
    
    const emailInput = page.locator('input[type="email"]');
    const passwordInput = page.locator('input[type="password"]');
    
    // Start with email field
    await emailInput.click();
    await emailInput.type('test@example.com');
    
    // Tab to password field
    await page.keyboard.press('Tab');
    
    // Verify focus moved to password field and type there
    await passwordInput.type('password123');
    
    // Verify both fields have correct values
    await expect(emailInput).toHaveValue('test@example.com');
    await expect(passwordInput).toHaveValue('password123');
  });

  test('should not lose focus during component re-renders', async ({ page }) => {
    await page.goto('/login');
    
    const emailInput = page.locator('input[type="email"]');
    await emailInput.click();
    
    // Start typing
    await emailInput.type('test');
    
    // Trigger potential re-render by interacting with other elements
    const submitButton = page.locator('button[type="submit"]');
    await submitButton.hover();
    
    // Continue typing in the same field without clicking again
    await emailInput.type('@example.com');
    
    // Verify the complete text was entered
    await expect(emailInput).toHaveValue('test@example.com');
  });

  test('should handle special keys without losing focus', async ({ page }) => {
    await page.goto('/login');
    
    const emailInput = page.locator('input[type="email"]');
    await emailInput.click();
    
    // Type some text
    await emailInput.type('test@example.com');
    
    // Use special keys
    await page.keyboard.press('Home'); // Go to beginning
    await emailInput.type('prefix.'); // Add prefix
    
    await page.keyboard.press('End'); // Go to end
    await emailInput.type('.suffix'); // Add suffix
    
    // Verify the text includes both prefix and suffix
    await expect(emailInput).toHaveValue('prefix.test@example.com.suffix');
  });

  test('should work with form validation', async ({ page }) => {
    await page.goto('/login');
    
    const emailInput = page.locator('input[type="email"]');
    const passwordInput = page.locator('input[type="password"]');
    const submitButton = page.locator('button[type="submit"]');
    
    // Try to submit empty form (should trigger validation)
    await submitButton.click();
    
    // Now fill in the form
    await emailInput.click();
    await emailInput.type('valid@example.com');
    
    await passwordInput.click();
    await passwordInput.type('validPassword123');
    
    // Verify values are still there after validation
    await expect(emailInput).toHaveValue('valid@example.com');
    await expect(passwordInput).toHaveValue('validPassword123');
  });
});

test.describe('Global Keyboard Shortcuts', () => {
  test('should not trigger shortcuts while typing in inputs', async ({ page }) => {
    await page.goto('/login');
    
    const emailInput = page.locator('input[type="email"]');
    await emailInput.click();
    
    // Type text that might trigger shortcuts (like Ctrl+K for command palette)
    await emailInput.type('user@company.com');
    
    // Press keys that might be shortcuts
    await page.keyboard.press('k'); // Should just type 'k', not open command palette
    
    // Verify the character was typed normally
    await expect(emailInput).toHaveValue('user@company.comk');
  });
});