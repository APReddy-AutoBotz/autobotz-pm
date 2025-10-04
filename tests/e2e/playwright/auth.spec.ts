import { test, expect } from './fixtures/base';
import path from 'path';

test.describe('Authentication Flow E2E Tests', () => {
  const loginPagePath = `file://${path.join(__dirname, 'test-pages', 'login.html')}`;

  test.beforeEach(async ({ testData }) => {
    // Clean up any existing test data
    await testData.cleanupTestData();
  });

  test.describe('Login Form Focus Behavior', () => {
    test('should maintain focus during continuous typing in email field', async ({ 
      page, 
      focusHelpers, 
      testUser 
    }) => {
      await page.goto(loginPagePath);
      
      const emailInput = page.getByLabel(/email/i);
      
      // Test continuous typing without losing focus
      await focusHelpers.testContinuousTyping(emailInput, testUser.email);
      
      // Verify the email was typed correctly
      await expect(emailInput).toHaveValue(testUser.email);
      await expect(emailInput).toBeFocused();
    });

    test('should maintain focus during continuous typing in password field', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(loginPagePath);
      
      const passwordInput = page.getByLabel(/password/i);
      const testPassword = 'testpassword123';
      
      // Test continuous typing without losing focus
      await focusHelpers.testContinuousTyping(passwordInput, testPassword);
      
      // Verify the password was typed correctly
      await expect(passwordInput).toHaveValue(testPassword);
      await expect(passwordInput).toBeFocused();
    });

    test('should handle backspace and arrow keys without losing focus in email field', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(loginPagePath);
      
      const emailInput = page.getByLabel(/email/i);
      const testEmail = 'test@example.com';
      
      // Test backspace and arrow key behavior
      await focusHelpers.testBackspaceArrowKeys(emailInput, testEmail);
      
      // Verify focus is maintained
      await expect(emailInput).toBeFocused();
    });

    test('should handle backspace and arrow keys without losing focus in password field', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(loginPagePath);
      
      const passwordInput = page.getByLabel(/password/i);
      const testPassword = 'testpassword123';
      
      // Test backspace and arrow key behavior
      await focusHelpers.testBackspaceArrowKeys(passwordInput, testPassword);
      
      // Verify focus is maintained
      await expect(passwordInput).toBeFocused();
    });

    test('should not lose focus when clicking between email and password fields', async ({ 
      page 
    }) => {
      await page.goto(loginPagePath);
      
      const emailInput = page.getByLabel(/email/i);
      const passwordInput = page.getByLabel(/password/i);
      
      // Start typing in email
      await emailInput.click();
      await emailInput.pressSequentially('user@example.com', { delay: 50 });
      await expect(emailInput).toBeFocused();
      
      // Switch to password field
      await passwordInput.click();
      await passwordInput.pressSequentially('password123', { delay: 50 });
      await expect(passwordInput).toBeFocused();
      
      // Switch back to email field
      await emailInput.click();
      await expect(emailInput).toBeFocused();
      
      // Continue typing in email
      await emailInput.press('End');
      await emailInput.pressSequentially('.test', { delay: 50 });
      await expect(emailInput).toBeFocused();
      await expect(emailInput).toHaveValue('user@example.com.test');
    });
  });

  test.describe('Login Form Submission', () => {
    test('should successfully submit login form after continuous typing', async ({ 
      page, 
      testUser, 
      focusHelpers 
    }) => {
      await page.goto(loginPagePath);
      
      const emailInput = page.getByLabel(/email/i);
      const passwordInput = page.getByLabel(/password/i);
      const submitButton = page.getByRole('button', { name: /sign in|login/i });
      
      // Type email continuously
      await focusHelpers.testContinuousTyping(emailInput, testUser.email);
      
      // Type password continuously
      await focusHelpers.testContinuousTyping(passwordInput, 'testpassword123');
      
      // Submit the form
      await submitButton.click();
      
      // Wait for successful login indicator (simulated in our test page)
      await expect(page.locator('#success')).toBeVisible({ timeout: 5000 });
    });

    test('should handle form submission with Enter key after typing', async ({ 
      page, 
      testUser, 
      focusHelpers 
    }) => {
      await page.goto(loginPagePath);
      
      const emailInput = page.getByLabel(/email/i);
      const passwordInput = page.getByLabel(/password/i);
      
      // Type email continuously
      await focusHelpers.testContinuousTyping(emailInput, testUser.email);
      
      // Type password continuously
      await focusHelpers.testContinuousTyping(passwordInput, 'testpassword123');
      
      // Submit with Enter key
      await passwordInput.press('Enter');
      
      // Wait for successful login indicator (simulated in our test page)
      await expect(page.locator('#success')).toBeVisible({ timeout: 5000 });
    });

    test('should show error message without losing focus when login fails', async ({ 
      page 
    }) => {
      await page.goto(loginPagePath);
      
      const emailInput = page.getByLabel(/email/i);
      const passwordInput = page.getByLabel(/password/i);
      const submitButton = page.getByRole('button', { name: /sign in|login/i });
      
      // Type invalid credentials
      await emailInput.pressSequentially('invalid@example.com', { delay: 50 });
      await passwordInput.pressSequentially('wrongpassword', { delay: 50 });
      
      // Submit the form
      await submitButton.click();
      
      // Wait for error message to appear
      await expect(page.locator('#error')).toBeVisible({ timeout: 5000 });
      
      // Verify inputs still have values and can receive focus
      await expect(emailInput).toHaveValue('invalid@example.com');
      await expect(passwordInput).toHaveValue('wrongpassword');
      
      // Test that we can still type in the fields after error
      await emailInput.click();
      await expect(emailInput).toBeFocused();
      await emailInput.press('End');
      await emailInput.pressSequentially('.corrected', { delay: 50 });
      await expect(emailInput).toBeFocused();
    });
  });

  test.describe('Focus Restoration and Stability', () => {
    test('should maintain focus during form validation', async ({ 
      page 
    }) => {
      await page.goto(loginPagePath);
      
      const emailInput = page.getByLabel(/email/i);
      const passwordInput = page.getByLabel(/password/i);
      const submitButton = page.getByRole('button', { name: /sign in|login/i });
      
      // Try to submit empty form
      await submitButton.click();
      
      // Start typing in email field
      await emailInput.click();
      await emailInput.pressSequentially('test@example.com', { delay: 50 });
      await expect(emailInput).toBeFocused();
      
      // Try to submit with only email filled
      await submitButton.click();
      
      // Continue typing in password field
      await passwordInput.click();
      await passwordInput.pressSequentially('password123', { delay: 50 });
      await expect(passwordInput).toBeFocused();
    });

    test('should handle rapid switching between fields without focus loss', async ({ 
      page 
    }) => {
      await page.goto(loginPagePath);
      
      const emailInput = page.getByLabel(/email/i);
      const passwordInput = page.getByLabel(/password/i);
      
      // Rapidly switch between fields while typing
      await emailInput.click();
      await emailInput.pressSequentially('user', { delay: 30 });
      
      await passwordInput.click();
      await passwordInput.pressSequentially('pass', { delay: 30 });
      
      await emailInput.click();
      await emailInput.press('End');
      await emailInput.pressSequentially('@example.com', { delay: 30 });
      await expect(emailInput).toBeFocused();
      
      await passwordInput.click();
      await passwordInput.press('End');
      await passwordInput.pressSequentially('word123', { delay: 30 });
      await expect(passwordInput).toBeFocused();
      
      // Verify final values
      await expect(emailInput).toHaveValue('user@example.com');
      await expect(passwordInput).toHaveValue('password123');
    });

    test('should maintain focus during loading state', async ({ 
      page, 
      testUser 
    }) => {
      await page.goto(loginPagePath);
      
      const emailInput = page.getByLabel(/email/i);
      const passwordInput = page.getByLabel(/password/i);
      const submitButton = page.getByRole('button', { name: /sign in|login/i });
      
      // Fill form
      await emailInput.pressSequentially(testUser.email, { delay: 50 });
      await passwordInput.pressSequentially('testpassword123', { delay: 50 });
      
      // Submit form and check loading state
      await submitButton.click();
      
      // During loading, inputs should be disabled but maintain their values
      await expect(emailInput).toBeDisabled();
      await expect(passwordInput).toBeDisabled();
      await expect(emailInput).toHaveValue(testUser.email);
      await expect(passwordInput).toHaveValue('testpassword123');
      
      // Wait for successful login indicator
      await expect(page.locator('#success')).toBeVisible({ timeout: 5000 });
    });
  });

  test.describe('Keyboard Navigation', () => {
    test('should support tab navigation between form fields', async ({ 
      page 
    }) => {
      await page.goto(loginPagePath);
      
      const emailInput = page.getByLabel(/email/i);
      const passwordInput = page.getByLabel(/password/i);
      const submitButton = page.getByRole('button', { name: /sign in|login/i });
      
      // Start at email field
      await emailInput.click();
      await expect(emailInput).toBeFocused();
      
      // Tab to password field
      await page.keyboard.press('Tab');
      await expect(passwordInput).toBeFocused();
      
      // Tab to submit button
      await page.keyboard.press('Tab');
      await expect(submitButton).toBeFocused();
      
      // Shift+Tab back to password
      await page.keyboard.press('Shift+Tab');
      await expect(passwordInput).toBeFocused();
      
      // Shift+Tab back to email
      await page.keyboard.press('Shift+Tab');
      await expect(emailInput).toBeFocused();
    });

    test('should handle tab navigation while typing', async ({ 
      page 
    }) => {
      await page.goto(loginPagePath);
      
      const emailInput = page.getByLabel(/email/i);
      const passwordInput = page.getByLabel(/password/i);
      
      // Type in email field
      await emailInput.click();
      await emailInput.pressSequentially('user@example.com', { delay: 50 });
      await expect(emailInput).toBeFocused();
      
      // Tab to password field
      await page.keyboard.press('Tab');
      await expect(passwordInput).toBeFocused();
      
      // Type in password field
      await passwordInput.pressSequentially('password123', { delay: 50 });
      await expect(passwordInput).toBeFocused();
      
      // Verify values are preserved
      await expect(emailInput).toHaveValue('user@example.com');
      await expect(passwordInput).toHaveValue('password123');
    });
  });

  test.describe('Cross-browser Compatibility', () => {
    test('should maintain focus behavior across different browsers', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(loginPagePath);
      
      const emailInput = page.getByLabel(/email/i);
      const passwordInput = page.getByLabel(/password/i);
      
      // Test continuous typing in both fields
      await focusHelpers.testContinuousTyping(emailInput, 'test@example.com');
      await focusHelpers.testContinuousTyping(passwordInput, 'password123');
      
      // Test backspace and arrow keys
      await focusHelpers.testBackspaceArrowKeys(emailInput, 'test@example.com');
      await focusHelpers.testBackspaceArrowKeys(passwordInput, 'password123');
      
      // Verify final state - password input should be focused after the last interaction
      // Note: testBackspaceArrowKeys modifies the text (moves left twice, backspace, type 'x')
      // So 'password123' becomes 'passwordx23' (the '1' gets replaced with 'x')
      await expect(passwordInput).toBeFocused();
      await expect(passwordInput).toHaveValue('passwordx23');
    });
  });
});