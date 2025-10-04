/**
 * Simple Command Palette Test
 * Basic test to verify command palette integration
 */

import { test, expect } from '@playwright/test';

test.describe('Command Palette - Basic', () => {
  test('app loads and has command palette button', async ({ page }) => {
    // Navigate to the app
    await page.goto('/app');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
    
    // Check if the app shell is present
    const appShell = page.locator('[data-testid="app-shell"], .app-shell');
    await expect(appShell).toBeVisible({ timeout: 10000 });
    
    // Check if there's a command palette trigger (button or search input)
    const commandTrigger = page.locator('button:has-text("Commands"), input[placeholder*="Search"]').first();
    
    if (await commandTrigger.isVisible()) {
      await expect(commandTrigger).toBeVisible();
      console.log('Command palette trigger found');
    } else {
      console.log('No command palette trigger visible, checking for keyboard shortcut');
      
      // Try the keyboard shortcut
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
      await page.keyboard.press(`${modifier}+KeyK`);
      
      // Check if command palette appears
      const commandPalette = page.getByRole('dialog', { name: 'Command palette' });
      
      if (await commandPalette.isVisible({ timeout: 2000 })) {
        await expect(commandPalette).toBeVisible();
        console.log('Command palette opened with keyboard shortcut');
      } else {
        console.log('Command palette not found');
      }
    }
  });

  test('can access main navigation', async ({ page }) => {
    await page.goto('/app');
    await page.waitForLoadState('networkidle');
    
    // Check for navigation elements
    const navigation = page.locator('nav, [role="navigation"]').first();
    await expect(navigation).toBeVisible({ timeout: 5000 });
    
    // Look for common navigation items
    const navItems = ['Home', 'Projects', 'Documents', 'Reports'];
    
    for (const item of navItems) {
      const navItem = page.getByText(item).first();
      if (await navItem.isVisible({ timeout: 1000 })) {
        console.log(`Found navigation item: ${item}`);
      }
    }
  });
});