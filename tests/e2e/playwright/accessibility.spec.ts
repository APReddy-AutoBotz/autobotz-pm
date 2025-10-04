import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Accessibility Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should not have any automatically detectable accessibility issues', async ({ page }) => {
    const accessibilityScanResults = await new AxeBuilder({ page }).analyze();
    expect(accessibilityScanResults.violations).toEqual([]);
  });

  test('should support keyboard navigation', async ({ page }) => {
    // Test tab navigation
    await page.keyboard.press('Tab');
    const firstFocusable = await page.locator(':focus').first();
    await expect(firstFocusable).toBeVisible();

    // Test skip links
    await page.keyboard.press('Tab');
    const skipLink = page.locator('text=Skip to main content');
    if (await skipLink.isVisible()) {
      await skipLink.click();
      const mainContent = page.locator('#main-content');
      await expect(mainContent).toBeFocused();
    }
  });

  test('should support screen reader navigation', async ({ page }) => {
    // Test heading structure
    const headings = page.locator('h1, h2, h3, h4, h5, h6');
    const headingCount = await headings.count();
    expect(headingCount).toBeGreaterThan(0);

    // Test landmark regions
    const main = page.locator('main, [role="main"]');
    await expect(main).toBeVisible();

    const nav = page.locator('nav, [role="navigation"]');
    if (await nav.count() > 0) {
      await expect(nav.first()).toBeVisible();
    }
  });

  test('should have proper form accessibility', async ({ page }) => {
    // Navigate to a page with forms (e.g., login)
    await page.goto('/login');

    // Test form labels
    const emailInput = page.locator('input[type="email"]');
    if (await emailInput.count() > 0) {
      const emailLabel = await emailInput.getAttribute('aria-label') || 
                        await page.locator('label[for="' + await emailInput.getAttribute('id') + '"]').textContent();
      expect(emailLabel).toBeTruthy();
    }

    // Test required field indicators
    const requiredInputs = page.locator('input[required]');
    const requiredCount = await requiredInputs.count();
    if (requiredCount > 0) {
      for (let i = 0; i < requiredCount; i++) {
        const input = requiredInputs.nth(i);
        const ariaRequired = await input.getAttribute('aria-required');
        const required = await input.getAttribute('required');
        expect(ariaRequired === 'true' || required !== null).toBeTruthy();
      }
    }
  });

  test('should support high contrast mode', async ({ page }) => {
    // Enable high contrast mode
    await page.goto('/settings');
    
    const highContrastToggle = page.locator('input[id="high-contrast"]');
    if (await highContrastToggle.count() > 0) {
      await highContrastToggle.check();
      
      // Verify high contrast class is applied
      const htmlElement = page.locator('html');
      await expect(htmlElement).toHaveClass(/high-contrast/);
    }
  });

  test('should support reduced motion preferences', async ({ page }) => {
    // Test with reduced motion preference
    await page.emulateMedia({ reducedMotion: 'reduce' });
    
    await page.goto('/settings');
    const reducedMotionToggle = page.locator('input[id="reduced-motion"]');
    if (await reducedMotionToggle.count() > 0) {
      await reducedMotionToggle.check();
      
      // Verify reduced motion class is applied
      const htmlElement = page.locator('html');
      await expect(htmlElement).toHaveClass(/reduced-motion/);
    }
  });

  test('should support different font sizes', async ({ page }) => {
    await page.goto('/settings');
    
    const fontSizeSelect = page.locator('select[id="font-size"]');
    if (await fontSizeSelect.count() > 0) {
      await fontSizeSelect.selectOption('large');
      
      // Verify font size class is applied
      const htmlElement = page.locator('html');
      await expect(htmlElement).toHaveClass(/font-large/);
    }
  });

  test('should support RTL languages', async ({ page }) => {
    // Test Arabic language
    const languageSwitcher = page.locator('button:has-text("English")');
    if (await languageSwitcher.count() > 0) {
      await languageSwitcher.click();
      
      const arabicOption = page.locator('button:has-text("العربية")');
      if (await arabicOption.count() > 0) {
        await arabicOption.click();
        
        // Wait for language change
        await page.waitForTimeout(1000);
        
        // Verify RTL attributes
        const htmlElement = page.locator('html');
        await expect(htmlElement).toHaveAttribute('dir', 'rtl');
        await expect(htmlElement).toHaveAttribute('lang', 'ar');
        await expect(htmlElement).toHaveClass(/rtl/);
      }
    }
  });

  test('should handle focus trapping in modals', async ({ page }) => {
    // Look for a button that opens a modal
    const modalTrigger = page.locator('button:has-text("Create"), button:has-text("Add"), button:has-text("New")').first();
    
    if (await modalTrigger.count() > 0) {
      await modalTrigger.click();
      
      // Wait for modal to appear
      const modal = page.locator('[role="dialog"], .modal');
      if (await modal.count() > 0) {
        await expect(modal.first()).toBeVisible();
        
        // Test focus trapping
        const focusableElements = modal.locator('button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
        const focusableCount = await focusableElements.count();
        
        if (focusableCount > 1) {
          // Focus should be on first element
          await expect(focusableElements.first()).toBeFocused();
          
          // Tab to last element
          for (let i = 0; i < focusableCount - 1; i++) {
            await page.keyboard.press('Tab');
          }
          await expect(focusableElements.last()).toBeFocused();
          
          // Tab should wrap to first element
          await page.keyboard.press('Tab');
          await expect(focusableElements.first()).toBeFocused();
          
          // Shift+Tab should go to last element
          await page.keyboard.press('Shift+Tab');
          await expect(focusableElements.last()).toBeFocused();
        }
        
        // Close modal with Escape
        await page.keyboard.press('Escape');
        await expect(modal.first()).not.toBeVisible();
      }
    }
  });

  test('should announce dynamic content changes', async ({ page }) => {
    // Test live regions and announcements
    await page.goto('/projects');
    
    // Look for actions that might trigger announcements
    const createButton = page.locator('button:has-text("Create")').first();
    if (await createButton.count() > 0) {
      await createButton.click();
      
      // Check for live regions
      const liveRegions = page.locator('[aria-live]');
      if (await liveRegions.count() > 0) {
        // Verify live region has content
        const liveRegion = liveRegions.first();
        const content = await liveRegion.textContent();
        expect(content?.trim()).toBeTruthy();
      }
    }
  });

  test('should have proper error message accessibility', async ({ page }) => {
    await page.goto('/login');
    
    // Try to submit form without required fields
    const submitButton = page.locator('button[type="submit"]');
    if (await submitButton.count() > 0) {
      await submitButton.click();
      
      // Check for error messages
      const errorMessages = page.locator('[role="alert"], .error-message, [aria-invalid="true"]');
      if (await errorMessages.count() > 0) {
        const errorMessage = errorMessages.first();
        await expect(errorMessage).toBeVisible();
        
        // Verify error message is associated with input
        const invalidInput = page.locator('[aria-invalid="true"]').first();
        if (await invalidInput.count() > 0) {
          const describedBy = await invalidInput.getAttribute('aria-describedby');
          if (describedBy) {
            const errorElement = page.locator(`#${describedBy}`);
            await expect(errorElement).toBeVisible();
          }
        }
      }
    }
  });

  test('should support keyboard shortcuts', async ({ page }) => {
    // Test common keyboard shortcuts
    await page.keyboard.press('Control+k'); // Command palette
    
    const commandPalette = page.locator('[role="combobox"], .command-palette');
    if (await commandPalette.count() > 0) {
      await expect(commandPalette.first()).toBeVisible();
      
      // Close with Escape
      await page.keyboard.press('Escape');
      await expect(commandPalette.first()).not.toBeVisible();
    }
  });

  test('should have accessible data tables', async ({ page }) => {
    // Navigate to a page with tables
    await page.goto('/projects');
    
    const tables = page.locator('table, [role="table"]');
    if (await tables.count() > 0) {
      const table = tables.first();
      
      // Check for table headers
      const headers = table.locator('th, [role="columnheader"]');
      const headerCount = await headers.count();
      expect(headerCount).toBeGreaterThan(0);
      
      // Check for proper table structure
      const rows = table.locator('tr, [role="row"]');
      const rowCount = await rows.count();
      expect(rowCount).toBeGreaterThan(0);
      
      // Verify table has accessible name
      const tableLabel = await table.getAttribute('aria-label') || 
                        await table.getAttribute('aria-labelledby');
      expect(tableLabel).toBeTruthy();
    }
  });

  test('should handle loading states accessibly', async ({ page }) => {
    // Test loading indicators
    await page.goto('/projects');
    
    // Look for loading indicators
    const loadingIndicators = page.locator('[aria-busy="true"], .loading, .spinner');
    if (await loadingIndicators.count() > 0) {
      const loader = loadingIndicators.first();
      
      // Verify loading state is announced
      const ariaLabel = await loader.getAttribute('aria-label');
      const textContent = await loader.textContent();
      expect(ariaLabel || textContent).toMatch(/loading|wait/i);
    }
  });

  test('should support touch accessibility on mobile', async ({ page, isMobile }) => {
    if (!isMobile) {
      test.skip('Skipping mobile-specific test on desktop');
    }
    
    // Test touch targets are large enough (44px minimum)
    const buttons = page.locator('button');
    const buttonCount = await buttons.count();
    
    for (let i = 0; i < Math.min(buttonCount, 5); i++) {
      const button = buttons.nth(i);
      const boundingBox = await button.boundingBox();
      
      if (boundingBox) {
        expect(boundingBox.width).toBeGreaterThanOrEqual(44);
        expect(boundingBox.height).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test('should maintain accessibility across page navigation', async ({ page }) => {
    // Test multiple pages for accessibility
    const pages = ['/', '/projects', '/tasks', '/documents'];
    
    for (const pagePath of pages) {
      await page.goto(pagePath);
      
      // Run accessibility scan on each page
      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      
      expect(accessibilityScanResults.violations).toEqual([]);
      
      // Verify page has proper title
      const title = await page.title();
      expect(title).toBeTruthy();
      expect(title.length).toBeGreaterThan(0);
      
      // Verify page has main landmark
      const main = page.locator('main, [role="main"]');
      await expect(main).toBeVisible();
    }
  });
});