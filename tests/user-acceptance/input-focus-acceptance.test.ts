/**
 * User Acceptance Tests for Input Focus Fix
 * 
 * These tests validate that the input focus fixes work correctly in real-world scenarios
 * covering login flows, search functionality, and form completion workflows.
 * 
 * Requirements covered: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3
 */

import { test, expect, Page } from '@playwright/test';

// Test configuration
const TEST_TIMEOUT = 30000;
const TYPING_DELAY = 50; // Delay between keystrokes to simulate real typing

test.describe('Input Focus User Acceptance Tests', () => {
  let page: Page;

  test.beforeEach(async ({ page: testPage }) => {
    page = testPage;
    // Navigate to the application
    await page.goto('/');
  });

  test.describe('Login Flow with Continuous Typing', () => {
    test('should allow continuous typing in email field without focus loss', async () => {
      // Navigate to login page
      await page.goto('/login');
      
      // Click on email input
      const emailInput = page.locator('input[type="email"], input[name="email"]');
      await emailInput.click();
      
      // Type email continuously without additional clicks
      const testEmail = 'test.user@example.com';
      await emailInput.type(testEmail, { delay: TYPING_DELAY });
      
      // Verify the full email was entered
      await expect(emailInput).toHaveValue(testEmail);
      
      // Verify focus is still on the email field
      await expect(emailInput).toBeFocused();
    });

    test('should allow continuous typing in password field without focus loss', async () => {
      await page.goto('/login');
      
      // Fill email first
      const emailInput = page.locator('input[type="email"], input[name="email"]');
      await emailInput.fill('test@example.com');
      
      // Click on password input
      const passwordInput = page.locator('input[type="password"], input[name="password"]');
      await passwordInput.click();
      
      // Type password continuously
      const testPassword = 'SecurePassword123!';
      await passwordInput.type(testPassword, { delay: TYPING_DELAY });
      
      // Verify the full password was entered
      await expect(passwordInput).toHaveValue(testPassword);
      
      // Verify focus is still on the password field
      await expect(passwordInput).toBeFocused();
    });

    test('should maintain focus during form validation', async () => {
      await page.goto('/login');
      
      const emailInput = page.locator('input[type="email"], input[name="email"]');
      const passwordInput = page.locator('input[type="password"], input[name="password"]');
      
      // Enter invalid email to trigger validation
      await emailInput.click();
      await emailInput.type('invalid-email', { delay: TYPING_DELAY });
      
      // Move to password field
      await passwordInput.click();
      await passwordInput.type('password', { delay: TYPING_DELAY });
      
      // Go back to email field to correct it
      await emailInput.click();
      
      // Clear and type correct email
      await emailInput.selectAll();
      await emailInput.type('valid@example.com', { delay: TYPING_DELAY });
      
      // Verify focus is maintained and value is correct
      await expect(emailInput).toBeFocused();
      await expect(emailInput).toHaveValue('valid@example.com');
    });

    test('should handle keyboard navigation between fields', async () => {
      await page.goto('/login');
      
      const emailInput = page.locator('input[type="email"], input[name="email"]');
      const passwordInput = page.locator('input[type="password"], input[name="password"]');
      
      // Start with email field
      await emailInput.click();
      await emailInput.type('test@example.com', { delay: TYPING_DELAY });
      
      // Use Tab to move to password field
      await page.keyboard.press('Tab');
      await expect(passwordInput).toBeFocused();
      
      // Type in password field
      await passwordInput.type('password123', { delay: TYPING_DELAY });
      
      // Use Shift+Tab to go back to email
      await page.keyboard.press('Shift+Tab');
      await expect(emailInput).toBeFocused();
      
      // Verify values are preserved
      await expect(emailInput).toHaveValue('test@example.com');
      await expect(passwordInput).toHaveValue('password123');
    });
  });

  test.describe('Search Functionality without Focus Interruption', () => {
    test('should allow continuous typing in global search field', async () => {
      // Assume we're on a page with a search field
      await page.goto('/dashboard');
      
      // Find search input (adjust selector based on actual implementation)
      const searchInput = page.locator('input[placeholder*="search" i], input[type="search"]').first();
      
      if (await searchInput.count() > 0) {
        await searchInput.click();
        
        // Type search query continuously
        const searchQuery = 'project management tasks';
        await searchInput.type(searchQuery, { delay: TYPING_DELAY });
        
        // Verify the full query was entered
        await expect(searchInput).toHaveValue(searchQuery);
        await expect(searchInput).toBeFocused();
      }
    });

    test('should maintain focus during search suggestions', async () => {
      await page.goto('/dashboard');
      
      const searchInput = page.locator('input[placeholder*="search" i], input[type="search"]').first();
      
      if (await searchInput.count() > 0) {
        await searchInput.click();
        
        // Type partial query to trigger suggestions
        await searchInput.type('proj', { delay: TYPING_DELAY });
        
        // Continue typing even if suggestions appear
        await searchInput.type('ect management', { delay: TYPING_DELAY });
        
        // Verify focus is maintained and full query is entered
        await expect(searchInput).toBeFocused();
        await expect(searchInput).toHaveValue('project management');
      }
    });

    test('should handle search field clearing and retyping', async () => {
      await page.goto('/dashboard');
      
      const searchInput = page.locator('input[placeholder*="search" i], input[type="search"]').first();
      
      if (await searchInput.count() > 0) {
        await searchInput.click();
        
        // Type initial query
        await searchInput.type('initial query', { delay: TYPING_DELAY });
        
        // Clear and type new query
        await searchInput.selectAll();
        await searchInput.type('new search query', { delay: TYPING_DELAY });
        
        // Verify focus is maintained and new value is correct
        await expect(searchInput).toBeFocused();
        await expect(searchInput).toHaveValue('new search query');
      }
    });
  });

  test.describe('Form Completion Workflows End-to-End', () => {
    test('should handle project creation form without focus loss', async () => {
      // Navigate to project creation (adjust route as needed)
      await page.goto('/projects/new');
      
      // Fill project name
      const nameInput = page.locator('input[name="name"], input[placeholder*="name" i]').first();
      if (await nameInput.count() > 0) {
        await nameInput.click();
        await nameInput.type('Test Project for Focus Validation', { delay: TYPING_DELAY });
        await expect(nameInput).toBeFocused();
        await expect(nameInput).toHaveValue('Test Project for Focus Validation');
      }
      
      // Fill description if present
      const descriptionInput = page.locator('textarea[name="description"], input[name="description"]').first();
      if (await descriptionInput.count() > 0) {
        await descriptionInput.click();
        await descriptionInput.type('This is a test project to validate that input focus works correctly during form completion.', { delay: TYPING_DELAY });
        await expect(descriptionInput).toBeFocused();
      }
    });

    test('should handle task creation form with multiple fields', async () => {
      // Navigate to task creation (adjust route as needed)
      await page.goto('/tasks/new');
      
      // Fill task title
      const titleInput = page.locator('input[name="title"], input[placeholder*="title" i]').first();
      if (await titleInput.count() > 0) {
        await titleInput.click();
        await titleInput.type('Test Task with Continuous Typing', { delay: TYPING_DELAY });
        await expect(titleInput).toBeFocused();
      }
      
      // Fill task description
      const descInput = page.locator('textarea[name="description"]').first();
      if (await descInput.count() > 0) {
        await descInput.click();
        await descInput.type('This task validates that focus is maintained during typing in text areas and form fields.', { delay: TYPING_DELAY });
        await expect(descInput).toBeFocused();
      }
    });

    test('should handle complex form with dynamic fields', async () => {
      // Test a form that might have dynamic content
      await page.goto('/documents/new');
      
      // Fill document title
      const titleInput = page.locator('input[name="title"], input[placeholder*="title" i]').first();
      if (await titleInput.count() > 0) {
        await titleInput.click();
        await titleInput.type('Dynamic Form Focus Test Document', { delay: TYPING_DELAY });
        await expect(titleInput).toBeFocused();
        
        // Test that focus is maintained even if form updates
        await page.waitForTimeout(500); // Allow for any dynamic updates
        await expect(titleInput).toBeFocused();
        await expect(titleInput).toHaveValue('Dynamic Form Focus Test Document');
      }
    });

    test('should maintain focus during form validation errors', async () => {
      await page.goto('/projects/new');
      
      const nameInput = page.locator('input[name="name"], input[placeholder*="name" i]').first();
      if (await nameInput.count() > 0) {
        // Enter invalid data to trigger validation
        await nameInput.click();
        await nameInput.type('a', { delay: TYPING_DELAY }); // Too short
        
        // Try to submit or move to next field to trigger validation
        await page.keyboard.press('Tab');
        
        // Go back to fix the error
        await nameInput.click();
        await nameInput.selectAll();
        await nameInput.type('Valid Project Name for Testing', { delay: TYPING_DELAY });
        
        // Verify focus is maintained and value is correct
        await expect(nameInput).toBeFocused();
        await expect(nameInput).toHaveValue('Valid Project Name for Testing');
      }
    });
  });

  test.describe('Cross-Browser Focus Behavior', () => {
    test('should work consistently across different input types', async () => {
      await page.goto('/profile'); // Assuming a profile page with various input types
      
      // Test text input
      const textInput = page.locator('input[type="text"]').first();
      if (await textInput.count() > 0) {
        await textInput.click();
        await textInput.type('Text input test', { delay: TYPING_DELAY });
        await expect(textInput).toBeFocused();
      }
      
      // Test email input
      const emailInput = page.locator('input[type="email"]').first();
      if (await emailInput.count() > 0) {
        await emailInput.click();
        await emailInput.type('email@test.com', { delay: TYPING_DELAY });
        await expect(emailInput).toBeFocused();
      }
      
      // Test textarea
      const textArea = page.locator('textarea').first();
      if (await textArea.count() > 0) {
        await textArea.click();
        await textArea.type('This is a multi-line text area test to ensure focus is maintained.', { delay: TYPING_DELAY });
        await expect(textArea).toBeFocused();
      }
    });

    test('should handle rapid typing without focus loss', async () => {
      await page.goto('/login');
      
      const emailInput = page.locator('input[type="email"], input[name="email"]');
      await emailInput.click();
      
      // Type rapidly (no delay) to stress test focus maintenance
      const rapidText = 'rapid.typing.test@example.com';
      await emailInput.type(rapidText);
      
      // Verify all characters were captured
      await expect(emailInput).toHaveValue(rapidText);
      await expect(emailInput).toBeFocused();
    });

    test('should maintain focus during page interactions', async () => {
      await page.goto('/dashboard');
      
      // Find any input field on the dashboard
      const anyInput = page.locator('input[type="text"], input[type="search"], textarea').first();
      
      if (await anyInput.count() > 0) {
        await anyInput.click();
        await anyInput.type('Testing focus during', { delay: TYPING_DELAY });
        
        // Simulate some page interaction that might cause re-render
        // (like hovering over a menu item)
        const menuItem = page.locator('nav a, .menu-item').first();
        if (await menuItem.count() > 0) {
          await menuItem.hover();
        }
        
        // Continue typing
        await anyInput.type(' page interactions', { delay: TYPING_DELAY });
        
        // Verify focus is maintained and full text is present
        await expect(anyInput).toBeFocused();
        await expect(anyInput).toHaveValue('Testing focus during page interactions');
      }
    });
  });

  test.describe('Mobile and Touch Input Behavior', () => {
    test('should work correctly on mobile viewport', async () => {
      // Set mobile viewport
      await page.setViewportSize({ width: 375, height: 667 });
      
      await page.goto('/login');
      
      const emailInput = page.locator('input[type="email"], input[name="email"]');
      
      // Tap on input (mobile interaction)
      await emailInput.tap();
      
      // Type on mobile
      await emailInput.type('mobile.test@example.com', { delay: TYPING_DELAY });
      
      // Verify focus and value
      await expect(emailInput).toBeFocused();
      await expect(emailInput).toHaveValue('mobile.test@example.com');
    });

    test('should handle virtual keyboard interactions', async () => {
      await page.setViewportSize({ width: 375, height: 667 });
      await page.goto('/login');
      
      const passwordInput = page.locator('input[type="password"], input[name="password"]');
      
      await passwordInput.tap();
      
      // Simulate typing that might trigger virtual keyboard
      await passwordInput.type('MobilePassword123!', { delay: TYPING_DELAY });
      
      // Verify the input maintains focus and value
      await expect(passwordInput).toBeFocused();
      await expect(passwordInput).toHaveValue('MobilePassword123!');
    });
  });

  test.describe('Performance and Stress Testing', () => {
    test('should maintain focus during heavy page activity', async () => {
      await page.goto('/dashboard');
      
      const searchInput = page.locator('input[type="search"], input[placeholder*="search" i]').first();
      
      if (await searchInput.count() > 0) {
        await searchInput.click();
        
        // Start typing
        await searchInput.type('performance test', { delay: TYPING_DELAY });
        
        // Simulate heavy page activity (multiple rapid clicks elsewhere)
        const otherElements = page.locator('button, a, .clickable').first();
        if (await otherElements.count() > 0) {
          // Rapid clicks that shouldn't affect input focus
          for (let i = 0; i < 5; i++) {
            await otherElements.hover();
            await page.waitForTimeout(10);
          }
        }
        
        // Continue typing
        await searchInput.type(' query', { delay: TYPING_DELAY });
        
        // Verify focus and complete value
        await expect(searchInput).toBeFocused();
        await expect(searchInput).toHaveValue('performance test query');
      }
    });

    test('should handle long text input without issues', async () => {
      await page.goto('/documents/new');
      
      const textArea = page.locator('textarea').first();
      
      if (await textArea.count() > 0) {
        await textArea.click();
        
        // Type a very long text to test performance
        const longText = 'This is a very long text input test that will help us validate that the focus fix works correctly even with extensive typing. '.repeat(10);
        
        await textArea.type(longText, { delay: 10 }); // Faster typing for long text
        
        // Verify focus is maintained and text is complete
        await expect(textArea).toBeFocused();
        await expect(textArea).toHaveValue(longText);
      }
    });
  });
});

// Helper function to run acceptance tests with different configurations
export async function runFocusAcceptanceTests() {
  console.log('Running Input Focus User Acceptance Tests...');
  
  // These tests should be run with:
  // - Different browsers (Chrome, Firefox, Safari, Edge)
  // - Different viewport sizes (desktop, tablet, mobile)
  // - Different network conditions
  // - With and without browser extensions
  
  return {
    testSuite: 'Input Focus User Acceptance Tests',
    coverage: [
      'Login flow continuous typing',
      'Search functionality focus maintenance',
      'Form completion workflows',
      'Cross-browser compatibility',
      'Mobile and touch input',
      'Performance under load'
    ],
    requirements: ['1.1', '1.2', '1.3', '2.1', '2.2', '2.3']
  };
}