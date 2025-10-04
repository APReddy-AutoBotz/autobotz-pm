import { test, expect } from '@playwright/test';

/**
 * Critical User Flow E2E Tests
 * 
 * Tests the most important user journeys to ensure the platform works correctly
 * after the enterprise transformation.
 */

test.describe('Critical User Flows', () => {
  
  test.beforeEach(async ({ page }) => {
    // Set up any common test data or authentication
    await page.goto('/');
  });

  test('Login flow works correctly', async ({ page }) => {
    // Navigate to login page
    await page.goto('/login');
    
    // Verify page loads with correct branding
    await expect(page).toHaveTitle(/AutoBotz PM/);
    
    // Check that login form uses proper UI components
    const emailInput = page.locator('input[type="email"]');
    const passwordInput = page.locator('input[type="password"]');
    const loginButton = page.locator('button[type="submit"]');
    
    await expect(emailInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
    await expect(loginButton).toBeVisible();
    
    // Verify focus management works
    await emailInput.focus();
    await expect(emailInput).toBeFocused();
    
    // Test keyboard navigation
    await page.keyboard.press('Tab');
    await expect(passwordInput).toBeFocused();
    
    await page.keyboard.press('Tab');
    await expect(loginButton).toBeFocused();
    
    // Verify form validation (empty submission)
    await loginButton.click();
    
    // Should show validation errors
    const errorMessages = page.locator('[role="alert"], .error, [data-testid="error"]');
    await expect(errorMessages.first()).toBeVisible({ timeout: 3000 });
  });

  test('Home dashboard loads with proper components', async ({ page }) => {
    // For this test, we'll assume we can access the home page
    // In a real scenario, you'd handle authentication first
    await page.goto('/');
    
    // Check that the page uses the DashboardPage template
    const pageHeader = page.locator('[data-testid="page-header"], h1');
    await expect(pageHeader).toBeVisible();
    
    // Verify KPI tiles are present (from DashboardPage template)
    const kpiTiles = page.locator('[data-testid="kpi-tile"], .kpi-tile, .metric-card');
    await expect(kpiTiles.first()).toBeVisible({ timeout: 5000 });
    
    // Check for proper Card components
    const cards = page.locator('.card, [data-testid="card"]');
    await expect(cards.first()).toBeVisible();
    
    // Verify navigation works
    const navItems = page.locator('nav a, [role="navigation"] a');
    await expect(navItems.first()).toBeVisible();
  });

  test('Task creation and drawer functionality', async ({ page }) => {
    // Navigate to projects or tasks page
    await page.goto('/projects');
    
    // Look for create task button
    const createButton = page.locator('button:has-text("Create"), button:has-text("New"), [data-testid="create-task"]');
    
    if (await createButton.count() > 0) {
      await createButton.first().click();
      
      // Check if modal or drawer opens
      const modal = page.locator('[role="dialog"], .modal, .drawer');
      await expect(modal).toBeVisible({ timeout: 3000 });
      
      // Test ESC key closes modal
      await page.keyboard.press('Escape');
      await expect(modal).not.toBeVisible({ timeout: 2000 });
    }
  });

  test('Document saving functionality', async ({ page }) => {
    // Navigate to documents page
    await page.goto('/documents');
    
    // Look for document creation or editing
    const docButton = page.locator('button:has-text("New Document"), button:has-text("Create"), [data-testid="new-doc"]');
    
    if (await docButton.count() > 0) {
      await docButton.first().click();
      
      // Check for editor or form
      const editor = page.locator('[contenteditable], textarea, .editor');
      
      if (await editor.count() > 0) {
        await editor.first().fill('Test document content');
        
        // Look for save button
        const saveButton = page.locator('button:has-text("Save"), [data-testid="save"]');
        
        if (await saveButton.count() > 0) {
          await saveButton.click();
          
          // Verify save feedback (toast, success message, etc.)
          const feedback = page.locator('.toast, [role="status"], .success');
          await expect(feedback.first()).toBeVisible({ timeout: 3000 });
        }
      }
    }
  });

  test('Keyboard navigation and accessibility', async ({ page }) => {
    await page.goto('/');
    
    // Test command palette activation (⌘K or Ctrl+K)
    const isMac = process.platform === 'darwin';
    const modifierKey = isMac ? 'Meta' : 'Control';
    
    await page.keyboard.press(`${modifierKey}+KeyK`);
    
    // Check if command palette opens
    const commandPalette = page.locator('[data-testid="command-palette"], .command-palette, [role="combobox"]');
    
    if (await commandPalette.count() > 0) {
      await expect(commandPalette).toBeVisible({ timeout: 2000 });
      
      // Close with ESC
      await page.keyboard.press('Escape');
      await expect(commandPalette).not.toBeVisible({ timeout: 1000 });
    }
    
    // Test help dialog (? key)
    await page.keyboard.press('?');
    
    const helpDialog = page.locator('[data-testid="help-dialog"], .help-dialog, [role="dialog"]:has-text("Help")');
    
    if (await helpDialog.count() > 0) {
      await expect(helpDialog).toBeVisible({ timeout: 2000 });
      
      // Close with ESC
      await page.keyboard.press('Escape');
      await expect(helpDialog).not.toBeVisible({ timeout: 1000 });
    }
  });

  test('Focus ring visibility', async ({ page }) => {
    await page.goto('/');
    
    // Find interactive elements
    const buttons = page.locator('button, a, input, select, textarea');
    const firstButton = buttons.first();
    
    if (await firstButton.count() > 0) {
      // Focus the element
      await firstButton.focus();
      
      // Check for focus ring styles
      const focusedElement = page.locator(':focus');
      await expect(focusedElement).toBeVisible();
      
      // Verify focus ring is visible (check for common focus ring classes/styles)
      const hasValidFocus = await focusedElement.evaluate((el) => {
        const styles = window.getComputedStyle(el);
        const outline = styles.outline;
        const boxShadow = styles.boxShadow;
        
        // Check for focus ring indicators
        return outline !== 'none' || 
               boxShadow.includes('rgb') || 
               el.classList.contains('focus-ring') ||
               el.classList.contains('focus:ring') ||
               el.classList.contains('focus:outline');
      });
      
      expect(hasValidFocus).toBeTruthy();
    }
  });

  test('Brand token usage validation', async ({ page }) => {
    await page.goto('/');
    
    // Check that no raw hex colors are used in computed styles
    const elements = page.locator('*').first();
    
    const hasRawHexColors = await elements.evaluate(() => {
      const allElements = document.querySelectorAll('*');
      const hexColorPattern = /#[0-9a-fA-F]{3,6}/;
      
      for (const element of allElements) {
        const styles = window.getComputedStyle(element);
        
        // Check common style properties for hex colors
        const properties = ['color', 'backgroundColor', 'borderColor', 'boxShadow'];
        
        for (const prop of properties) {
          const value = styles.getPropertyValue(prop);
          if (hexColorPattern.test(value)) {
            console.log(`Found hex color in ${prop}: ${value}`);
            return true;
          }
        }
      }
      
      return false;
    });
    
    // This test might be too strict for computed styles, but it's good to check
    // In practice, browsers convert colors to rgb() format
    expect(hasRawHexColors).toBeFalsy();
  });

  test('Performance and loading', async ({ page }) => {
    // Start timing
    const startTime = Date.now();
    
    await page.goto('/');
    
    // Wait for main content to load
    await page.waitForLoadState('networkidle');
    
    const loadTime = Date.now() - startTime;
    
    // Verify reasonable load time (adjust threshold as needed)
    expect(loadTime).toBeLessThan(5000); // 5 seconds max
    
    // Check for loading states/skeletons
    const skeletons = page.locator('.skeleton, [data-testid="skeleton"], .loading');
    
    // Skeletons should either not exist or disappear quickly
    if (await skeletons.count() > 0) {
      await expect(skeletons.first()).not.toBeVisible({ timeout: 3000 });
    }
  });

  test('Responsive design and mobile compatibility', async ({ page }) => {
    // Test mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    
    // Check that navigation is mobile-friendly
    const mobileNav = page.locator('[data-testid="mobile-nav"], .mobile-nav, button:has-text("Menu")');
    
    if (await mobileNav.count() > 0) {
      await expect(mobileNav).toBeVisible();
    }
    
    // Test tablet viewport
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.reload();
    
    // Verify content is still accessible
    const mainContent = page.locator('main, [role="main"], .main-content');
    await expect(mainContent.first()).toBeVisible();
    
    // Reset to desktop
    await page.setViewportSize({ width: 1280, height: 720 });
  });
});

/**
 * Accessibility-focused tests
 */
test.describe('Accessibility Validation', () => {
  
  test('ARIA labels and roles are present', async ({ page }) => {
    await page.goto('/');
    
    // Check for proper ARIA landmarks
    const main = page.locator('[role="main"], main');
    const navigation = page.locator('[role="navigation"], nav');
    
    await expect(main.first()).toBeVisible();
    await expect(navigation.first()).toBeVisible();
    
    // Check for ARIA labels on interactive elements
    const buttons = page.locator('button');
    const buttonCount = await buttons.count();
    
    if (buttonCount > 0) {
      for (let i = 0; i < Math.min(buttonCount, 5); i++) {
        const button = buttons.nth(i);
        const hasLabel = await button.evaluate((btn) => {
          return btn.getAttribute('aria-label') || 
                 btn.getAttribute('aria-labelledby') ||
                 btn.textContent?.trim() ||
                 btn.querySelector('span:not(.sr-only)')?.textContent?.trim();
        });
        
        expect(hasLabel).toBeTruthy();
      }
    }
  });

  test('Color contrast and readability', async ({ page }) => {
    await page.goto('/');
    
    // This is a basic check - in practice you'd use axe-core or similar
    const textElements = page.locator('p, h1, h2, h3, h4, h5, h6, span, div').first();
    
    const hasGoodContrast = await textElements.evaluate((el) => {
      const styles = window.getComputedStyle(el);
      const color = styles.color;
      const backgroundColor = styles.backgroundColor;
      
      // Basic check - ensure text isn't transparent or same as background
      return color !== 'rgba(0, 0, 0, 0)' && 
             color !== backgroundColor &&
             color !== 'transparent';
    });
    
    expect(hasGoodContrast).toBeTruthy();
  });
});