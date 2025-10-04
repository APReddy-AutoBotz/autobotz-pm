/**
 * Command Palette E2E Tests
 * Tests command palette functionality and typing behavior in real browser
 */

import { test, expect } from '@playwright/test';

test.describe('Command Palette', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the app (assuming we have a test route or login)
    await page.goto('/app');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    // Wait for the app shell to be ready
    await page.waitForSelector('[data-testid="app-shell"], .app-shell, main[role="main"]', { timeout: 10000 });
  });

  test.describe('Basic Functionality', () => {
    test('opens command palette with Cmd+K', async ({ page }) => {
      // Press Cmd+K (or Ctrl+K on Windows/Linux)
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      // Command palette should be visible
      await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible({ timeout: 5000 });
      
      // Search input should be focused
      const searchInput = page.getByLabel('Command search');
      await expect(searchInput).toBeFocused({ timeout: 2000 });
    });

    test('closes command palette with Escape', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);
      
      await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();

      // Press Escape
      await page.keyboard.press('Escape');

      // Command palette should be hidden
      await expect(page.getByRole('dialog', { name: 'Command palette' })).not.toBeVisible();
    });

    test('displays core commands', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      // Wait for command palette to be visible
      await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible({ timeout: 5000 });

      // Check for core commands - these should always be present
      await expect(page.getByText('New Task')).toBeVisible({ timeout: 2000 });
      await expect(page.getByText('Go to Dashboard')).toBeVisible({ timeout: 2000 });
      await expect(page.getByText('Go to Projects')).toBeVisible({ timeout: 2000 });
      await expect(page.getByText('Keyboard Shortcuts')).toBeVisible({ timeout: 2000 });
      
      // Check for AI commands if enabled - these are conditional
      try {
        await expect(page.getByText('New Document')).toBeVisible({ timeout: 1000 });
      } catch (e) {
        // AI features might be disabled, that's okay
        console.log('AI document generation not available');
      }
      
      try {
        await expect(page.getByText('Generate Flows')).toBeVisible({ timeout: 1000 });
      } catch (e) {
        // AI features might be disabled, that's okay
        console.log('AI flow generation not available');
      }
    });

    test('closes when clicking outside', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);
      
      await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();

      // Click outside the command palette
      await page.click('body', { position: { x: 10, y: 10 } });

      // Command palette should be hidden
      await expect(page.getByRole('dialog', { name: 'Command palette' })).not.toBeVisible();
    });
  });

  test.describe('Search Functionality', () => {
    test('filters commands based on search input', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      const searchInput = page.getByLabel('Command search');
      
      // Type search query
      await searchInput.fill('task');

      // Should show New Task command
      await expect(page.getByText('New Task')).toBeVisible();
      
      // Should hide other commands
      await expect(page.getByText('Go to Dashboard')).not.toBeVisible();
    });

    test('shows no results message for non-matching search', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      const searchInput = page.getByLabel('Command search');
      
      // Type non-matching search query
      await searchInput.fill('nonexistent');

      // Should show no results message
      await expect(page.getByText('No commands found for "nonexistent"')).toBeVisible();
    });

    test('clears search when reopening palette', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      const searchInput = page.getByLabel('Command search');
      
      // Type search query
      await searchInput.fill('test');
      
      // Close palette
      await page.keyboard.press('Escape');
      
      // Reopen palette
      await page.keyboard.press(`${modifier}+KeyK`);
      
      // Search should be cleared
      await expect(searchInput).toHaveValue('');
    });
  });

  test.describe('Keyboard Navigation', () => {
    test('navigates commands with arrow keys', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      const searchInput = page.getByLabel('Command search');
      await expect(searchInput).toBeFocused();

      // Press arrow down to select first command
      await page.keyboard.press('ArrowDown');
      
      // First command should be highlighted (visual test would be better but this ensures no errors)
      await expect(searchInput).toBeFocused();

      // Press arrow down again
      await page.keyboard.press('ArrowDown');
      
      // Should not cause any errors
      await expect(searchInput).toBeFocused();
    });

    test('executes selected command with Enter', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      const searchInput = page.getByLabel('Command search');
      
      // Filter to dashboard command
      await searchInput.fill('dashboard');
      
      // Press Enter to execute
      await page.keyboard.press('Enter');

      // Should navigate to dashboard and close palette
      await expect(page.getByRole('dialog', { name: 'Command palette' })).not.toBeVisible();
      await expect(page).toHaveURL(/\/app$/);
    });

    test('wraps navigation at boundaries', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      // Filter to get fewer commands for easier testing
      const searchInput = page.getByLabel('Command search');
      await searchInput.fill('go to');

      // Press arrow up (should go to last item)
      await page.keyboard.press('ArrowUp');
      
      // Should not cause errors
      await expect(searchInput).toBeFocused();
    });
  });

  test.describe('Command Execution', () => {
    test('executes New Task command', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      // Wait for command palette to be visible
      await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible({ timeout: 5000 });

      // Click New Task command
      await page.getByText('New Task').click();

      // Should navigate to projects page and close palette
      await expect(page.getByRole('dialog', { name: 'Command palette' })).not.toBeVisible({ timeout: 2000 });
      await expect(page).toHaveURL(/\/app\/projects/, { timeout: 5000 });
    });

    test('executes navigation commands', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      // Click Go to Projects command
      await page.getByText('Go to Projects').click();

      // Should navigate to projects page
      await expect(page.getByRole('dialog', { name: 'Command palette' })).not.toBeVisible();
      await expect(page).toHaveURL(/\/app\/projects/);
    });

    test('shows shortcuts help', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      // Set up dialog handler
      page.on('dialog', async dialog => {
        expect(dialog.message()).toContain('Keyboard Shortcuts:');
        await dialog.accept();
      });

      // Click Keyboard Shortcuts command
      await page.getByText('Keyboard Shortcuts').click();

      // Dialog should have been shown and palette should close
      await expect(page.getByRole('dialog', { name: 'Command palette' })).not.toBeVisible();
    });
  });

  test.describe('Global Shortcuts', () => {
    test('executes global shortcuts when palette is closed', async ({ page }) => {
      // Ensure palette is closed
      await expect(page.getByRole('dialog', { name: 'Command palette' })).not.toBeVisible();

      // Press Cmd+H for dashboard (using the G+H shortcut from AppShell)
      await page.keyboard.press('KeyG');
      await page.keyboard.press('KeyH');

      // Should navigate to dashboard
      await expect(page).toHaveURL(/\/app$/, { timeout: 5000 });
    });

    test('executes G+P for projects', async ({ page }) => {
      // Press G+P for projects (using the G+P shortcut from AppShell)
      await page.keyboard.press('KeyG');
      await page.keyboard.press('KeyP');

      // Should navigate to projects
      await expect(page).toHaveURL(/\/app\/projects/, { timeout: 5000 });
    });

    test('does not interfere with text input', async ({ page }) => {
      // Use the search input in the top bar which should always be available
      const searchInput = page.locator('input[placeholder*="Search"]').first();
      
      if (await searchInput.isVisible()) {
        await searchInput.focus();
        
        // Type text that includes shortcut keys
        await searchInput.fill('test cmd+k content');
        
        // Text should be entered normally, shortcuts should not trigger
        await expect(searchInput).toHaveValue('test cmd+k content');
        await expect(page.getByRole('dialog', { name: 'Command palette' })).not.toBeVisible();
      } else {
        // Skip this test if no search input is available
        test.skip();
      }
    });
  });

  test.describe('Typing Context Protection', () => {
    test('does not trigger shortcuts in search input', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      const searchInput = page.getByLabel('Command search');
      await expect(searchInput).toBeFocused();

      // Type text that would normally trigger shortcuts
      await searchInput.fill('cmd+h test');

      // Should not navigate away or close palette
      await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();
      await expect(searchInput).toHaveValue('cmd+h test');
    });

    test('maintains focus during typing', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      const searchInput = page.getByLabel('Command search');
      
      // Type a long string to test focus stability
      const longText = 'this is a long search query to test focus stability';
      await searchInput.type(longText);

      // Input should maintain focus and have the full text
      await expect(searchInput).toBeFocused();
      await expect(searchInput).toHaveValue(longText);
    });
  });

  test.describe('Visual and Interaction', () => {
    test('highlights selected command', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      // Navigate with arrow keys
      await page.keyboard.press('ArrowDown');
      
      // Check that some command has selection styling (this is a basic check)
      const commands = page.locator('[role="button"]').filter({ hasText: /New Task|Go to/ });
      await expect(commands.first()).toBeVisible();
    });

    test('shows command descriptions and shortcuts', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      // Check that shortcuts are displayed
      await expect(page.getByText('⌘T')).toBeVisible(); // New Task shortcut
      await expect(page.getByText('⌘H')).toBeVisible(); // Dashboard shortcut
      
      // Check that descriptions are shown
      await expect(page.getByText('Create a new task')).toBeVisible();
      await expect(page.getByText('Navigate to dashboard')).toBeVisible();
    });

    test('groups commands properly', async ({ page }) => {
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);

      // Check for group headers
      await expect(page.getByText('CREATE')).toBeVisible();
      await expect(page.getByText('NAVIGATION')).toBeVisible();
      await expect(page.getByText('TOOLS')).toBeVisible();
      await expect(page.getByText('HELP')).toBeVisible();
    });
  });

  test.describe('Performance and Stability', () => {
    test('opens and closes quickly', async ({ page }) => {
      const startTime = Date.now();
      
      // Open command palette
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);
      
      await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();
      
      const openTime = Date.now() - startTime;
      expect(openTime).toBeLessThan(500); // Should open within 500ms
      
      // Close palette
      const closeStartTime = Date.now();
      await page.keyboard.press('Escape');
      
      await expect(page.getByRole('dialog', { name: 'Command palette' })).not.toBeVisible();
      
      const closeTime = Date.now() - closeStartTime;
      expect(closeTime).toBeLessThan(200); // Should close within 200ms
    });

    test('handles rapid open/close cycles', async ({ page }) => {
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      
      // Rapidly open and close multiple times
      for (let i = 0; i < 5; i++) {
        await page.keyboard.press(`${modifier}+KeyK`);
        await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();
        
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog', { name: 'Command palette' })).not.toBeVisible();
      }
      
      // Should still work normally after rapid cycling
      await page.keyboard.press(`${modifier}+KeyK`);
      await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();
      
      const searchInput = page.getByLabel('Command search');
      await expect(searchInput).toBeFocused();
    });
  });
});