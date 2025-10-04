import { test, expect } from './fixtures/base';

test.describe('Playwright E2E Setup Verification', () => {
  test.beforeEach(async ({ testData }) => {
    // Clean up before each test
    await testData.cleanupTestData();
  });

  test('should load the application homepage', async ({ page }) => {
    await page.goto('/');
    
    // Verify the page loads
    await expect(page).toHaveTitle(/AutoBotZ PM|PM Tool/);
  });

  test('should navigate to login page', async ({ page }) => {
    await page.goto('/auth/login');
    
    // Verify login form elements are present
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in|login/i })).toBeVisible();
  });

  test('should create test data and login', async ({ page, testUser, authHelpers }) => {
    // Verify test user was created
    expect(testUser.email).toContain('@example.com');
    expect(testUser.role).toBe('MEMBER');
    
    // Test login functionality
    await authHelpers.ensureLoggedOut();
    await authHelpers.login(testUser);
    
    // Verify successful login
    await expect(page).toHaveURL(/\/(app|dashboard)/);
  });

  test('should test basic focus behavior', async ({ page, focusHelpers }) => {
    await page.goto('/auth/login');
    
    const emailInput = page.getByLabel(/email/i);
    
    // Test continuous typing
    await focusHelpers.testContinuousTyping(emailInput, 'test@example.com');
    
    // Test backspace and arrow keys
    await focusHelpers.testBackspaceArrowKeys(emailInput, 'test@example.com');
  });

  test('should test shortcut blocking during typing', async ({ page, focusHelpers }) => {
    await page.goto('/auth/login');
    
    const emailInput = page.getByLabel(/email/i);
    
    // Test that Cmd/Ctrl+K doesn't trigger while typing
    await focusHelpers.testShortcutBlocking(emailInput, 'Meta+k');
    await focusHelpers.testShortcutBlocking(emailInput, 'Control+k');
  });
});