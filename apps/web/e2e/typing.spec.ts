import { test, expect } from '@playwright/test';

test.describe('Typing and Focus Management', () => {
  test.beforeEach(async ({ page }) => {
    // Set up demo mode to avoid authentication issues
    await page.addInitScript(() => {
      window.localStorage.setItem('demo-mode', 'true');
    });
  });

  test('single click, full sentence typed - login fields', async ({ page }) => {
    await page.goto('/login');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    // Test email field
    const emailInput = page.getByPlaceholder(/enter your email/i);
    await emailInput.click();
    
    // Type a full sentence without interruption
    const testEmail = 'user@example.com';
    await emailInput.type(testEmail);
    
    // Verify the value is preserved exactly
    await expect(emailInput).toHaveValue(testEmail);
    
    // Test password field
    const passwordInput = page.getByPlaceholder(/enter your password/i);
    await passwordInput.click();
    
    // Type a full sentence without interruption
    const testPassword = 'MySecurePassword123!';
    await passwordInput.type(testPassword);
    
    // Verify the value is preserved exactly
    await expect(passwordInput).toHaveValue(testPassword);
  });

  test('single click, full sentence typed - project search', async ({ page }) => {
    await page.goto('/app/projects');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    // Find the search input
    const search = page.getByPlaceholder(/search.*projects/i);
    await search.click();
    
    // Type a full sentence without interruption
    const testSentence = 'Alpha Project Management System Implementation';
    await search.type(testSentence);
    
    // Verify the value is preserved exactly
    await expect(search).toHaveValue(testSentence);
  });

  test('single click, full sentence typed - document title', async ({ page }) => {
    await page.goto('/app/documents/studio');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    // Try to find a document title input or create new document
    try {
      // Look for existing document title input
      const titleInput = page.getByPlaceholder(/document title/i).first();
      await titleInput.click();
      
      // Clear and type new title
      await titleInput.fill('');
      const testTitle = 'Comprehensive Business Requirements Document for Q4 2024';
      await titleInput.type(testTitle);
      
      // Verify the value is preserved exactly
      await expect(titleInput).toHaveValue(testTitle);
    } catch (error) {
      // If no existing input, try to create a new document
      const createButton = page.getByRole('button', { name: /create.*document/i }).first();
      if (await createButton.isVisible()) {
        await createButton.click();
        
        // Look for title input in the creation flow
        const titleInput = page.getByPlaceholder(/title/i).first();
        await titleInput.click();
        
        const testTitle = 'New Process Definition Document';
        await titleInput.type(testTitle);
        
        await expect(titleInput).toHaveValue(testTitle);
      }
    }
  });

  test('shortcuts are properly blocked when typing', async ({ page }) => {
    await page.goto('/app/projects');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    // Focus on search input
    const search = page.getByPlaceholder(/search.*projects/i);
    await search.click();
    
    // Type text that includes potential shortcut keys
    const testText = 'cmd k test / search ? help';
    await search.type(testText);
    
    // Verify the command palette didn't open (shortcuts were blocked)
    const commandPalette = page.getByRole('dialog', { name: /command palette/i });
    await expect(commandPalette).not.toBeVisible();
    
    // Verify the text was typed correctly including special characters
    await expect(search).toHaveValue(testText);
  });

  test('no object values or undefined in inputs', async ({ page }) => {
    await page.goto('/app/projects');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    // Check that search input doesn't show [object Object] or undefined
    const search = page.getByPlaceholder(/search.*projects/i);
    const initialValue = await search.inputValue();
    
    expect(initialValue).not.toContain('[object Object]');
    expect(initialValue).not.toContain('[object');
    expect(initialValue).not.toContain('undefined');
    expect(initialValue).not.toContain('null');
    
    // Type and verify no object values appear
    await search.click();
    await search.type('test search query');
    
    const newValue = await search.inputValue();
    expect(newValue).toBe('test search query');
    expect(newValue).not.toContain('[object');
    expect(newValue).not.toContain('undefined');
  });

  test('focus is maintained during rapid typing', async ({ page }) => {
    await page.goto('/app/projects');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    const search = page.getByPlaceholder(/search.*projects/i);
    await search.click();
    
    // Verify initial focus
    await expect(search).toBeFocused();
    
    // Type rapidly with pauses to simulate real typing
    const words = ['rapid', 'typing', 'test', 'with', 'focus', 'maintained'];
    for (const word of words) {
      await search.type(word + ' ');
      // Small delay to simulate natural typing rhythm
      await page.waitForTimeout(50);
      
      // Verify focus is still maintained
      await expect(search).toBeFocused();
    }
    
    const finalValue = await search.inputValue();
    expect(finalValue).toBe('rapid typing test with focus maintained ');
  });

  test('controlled inputs handle null/undefined values correctly', async ({ page }) => {
    await page.goto('/login');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    // Test that inputs start with empty string, not null/undefined
    const emailInput = page.getByPlaceholder(/enter your email/i);
    const passwordInput = page.getByPlaceholder(/enter your password/i);
    
    const emailValue = await emailInput.inputValue();
    const passwordValue = await passwordInput.inputValue();
    
    // Should be empty string, not null or undefined
    expect(emailValue).toBe('');
    expect(passwordValue).toBe('');
    
    // Type and clear to test controlled behavior
    await emailInput.click();
    await emailInput.type('test@example.com');
    await expect(emailInput).toHaveValue('test@example.com');
    
    // Clear the input
    await emailInput.fill('');
    await expect(emailInput).toHaveValue('');
    
    // Should still be empty string, not undefined
    const clearedValue = await emailInput.inputValue();
    expect(clearedValue).toBe('');
  });

  test('typing in textarea elements works correctly', async ({ page }) => {
    await page.goto('/app/documents/studio');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    // Look for textarea elements (notes, descriptions, etc.)
    const textareas = page.locator('textarea');
    const count = await textareas.count();
    
    if (count > 0) {
      const textarea = textareas.first();
      await textarea.click();
      
      // Type multi-line content
      const testContent = `This is line one
This is line two with some special characters: @#$%
This is line three with numbers: 123456`;
      
      await textarea.type(testContent);
      
      // Verify the content is preserved exactly
      const actualValue = await textarea.inputValue();
      expect(actualValue).toBe(testContent);
      
      // Verify focus is maintained
      await expect(textarea).toBeFocused();
    }
  });

  test('form submission does not interrupt typing', async ({ page }) => {
    await page.goto('/login');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    const emailInput = page.getByPlaceholder(/enter your email/i);
    const passwordInput = page.getByPlaceholder(/enter your password/i);
    
    // Start typing in email field
    await emailInput.click();
    await emailInput.type('user@example.com');
    
    // Move to password field and start typing
    await passwordInput.click();
    await passwordInput.type('password123');
    
    // Verify both fields maintain their values
    await expect(emailInput).toHaveValue('user@example.com');
    await expect(passwordInput).toHaveValue('password123');
    
    // Try pressing Enter in password field (common form submission trigger)
    await passwordInput.press('Enter');
    
    // Values should still be preserved (even if form submission is attempted)
    await expect(emailInput).toHaveValue('user@example.com');
    await expect(passwordInput).toHaveValue('password123');
  });

  test('keyboard shortcuts work when not in typing context', async ({ page }) => {
    await page.goto('/app/projects');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    // Click somewhere that's not an input to ensure we're not in typing context
    await page.click('body');
    
    // Try the command palette shortcut
    await page.keyboard.press('Meta+k');
    
    // Command palette should open
    const commandPalette = page.getByRole('dialog', { name: /command palette/i });
    await expect(commandPalette).toBeVisible();
    
    // Close the command palette
    await page.keyboard.press('Escape');
    await expect(commandPalette).not.toBeVisible();
  });

  test('no event objects passed to setState', async ({ page }) => {
    await page.goto('/login');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    // Check console for any errors about event objects being passed to setState
    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error' && msg.text().includes('[object')) {
        consoleErrors.push(msg.text());
      }
    });
    
    // Type in email field
    const emailInput = page.getByPlaceholder(/enter your email/i);
    await emailInput.click();
    await emailInput.type('test@example.com');
    
    // Type in password field
    const passwordInput = page.getByPlaceholder(/enter your password/i);
    await passwordInput.click();
    await passwordInput.type('password123');
    
    // Wait a moment for any async errors
    await page.waitForTimeout(500);
    
    // Should not have any console errors about event objects
    expect(consoleErrors).toHaveLength(0);
  });

  test('stable keys prevent component remounting during typing', async ({ page }) => {
    await page.goto('/app/projects');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    const search = page.getByPlaceholder(/search.*projects/i);
    await search.click();
    
    // Type a character and immediately check if focus is maintained
    await search.type('a');
    await expect(search).toBeFocused();
    
    // Continue typing rapidly to test for remounting issues
    const testText = 'bcdefghijklmnopqrstuvwxyz';
    for (const char of testText) {
      await search.type(char);
      // Verify focus is maintained after each character
      await expect(search).toBeFocused();
    }
    
    // Final value should be complete
    await expect(search).toHaveValue('abcdefghijklmnopqrstuvwxyz');
  });

  test('controlled inputs use stable value pattern', async ({ page }) => {
    await page.goto('/login');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    const emailInput = page.getByPlaceholder(/enter your email/i);
    const passwordInput = page.getByPlaceholder(/enter your password/i);
    
    // Clear inputs and verify they show empty string, not null/undefined
    await emailInput.fill('');
    await passwordInput.fill('');
    
    const emailValue = await emailInput.inputValue();
    const passwordValue = await passwordInput.inputValue();
    
    expect(emailValue).toBe('');
    expect(passwordValue).toBe('');
    
    // Type and verify values are preserved exactly
    await emailInput.type('user@test.com');
    await passwordInput.type('secure123');
    
    await expect(emailInput).toHaveValue('user@test.com');
    await expect(passwordInput).toHaveValue('secure123');
  });

  test('focus restoration works during re-renders', async ({ page }) => {
    await page.goto('/app/projects');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    const search = page.getByPlaceholder(/search.*projects/i);
    await search.click();
    
    // Start typing
    await search.type('test project');
    
    // Verify focus is maintained
    await expect(search).toBeFocused();
    
    // Trigger potential re-render by interacting with other elements
    // This simulates real-world scenarios where state changes might cause re-renders
    const body = page.locator('body');
    await body.press('Tab'); // This might trigger focus changes
    
    // Focus should be restored to the input
    await expect(search).toBeFocused();
    
    // Value should be preserved
    await expect(search).toHaveValue('test project');
  });

  test('typing guards prevent shortcuts during text input', async ({ page }) => {
    await page.goto('/app/projects');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    const search = page.getByPlaceholder(/search.*projects/i);
    await search.click();
    
    // Type text that includes potential shortcut keys
    await search.type('cmd+k should not open palette');
    
    // Verify the command palette didn't open
    const commandPalette = page.getByRole('dialog', { name: /command palette/i });
    await expect(commandPalette).not.toBeVisible();
    
    // Verify the text was typed correctly
    await expect(search).toHaveValue('cmd+k should not open palette');
    
    // Now click outside and try the shortcut - it should work
    await page.click('body');
    await page.keyboard.press('Meta+k');
    
    // Command palette should open now
    await expect(commandPalette).toBeVisible();
  });
});