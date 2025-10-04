import { Page, expect, Locator } from '@playwright/test';

export class FocusHelpers {
  constructor(private page: Page) {}

  /**
   * Test continuous typing in an input field without losing focus
   */
  async testContinuousTyping(input: Locator, text: string) {
    await input.click();
    await expect(input).toBeFocused();
    
    // Type the text character by character to simulate real user typing
    await input.pressSequentially(text, { delay: 30 });
    // Verify focus is maintained after typing
    await expect(input).toBeFocused();
    
    // Verify final value
    await expect(input).toHaveValue(text);
    await expect(input).toBeFocused();
  }

  /**
   * Test that backspace and arrow keys maintain focus
   */
  async testBackspaceArrowKeys(input: Locator, initialText: string) {
    await input.click();
    await input.fill(initialText);
    await expect(input).toBeFocused();
    
    // Test arrow key navigation
    await input.press('ArrowLeft');
    await expect(input).toBeFocused();
    
    await input.press('ArrowLeft');
    await expect(input).toBeFocused();
    
    // Test backspace
    await input.press('Backspace');
    await expect(input).toBeFocused();
    
    // Verify we can continue typing
    await input.pressSequentially('x');
    await expect(input).toBeFocused();
  }

  /**
   * Test that global shortcuts don't trigger while typing
   */
  async testShortcutBlocking(input: Locator, shortcut: string, dialogSelector?: string) {
    await input.click();
    await input.type('typing in input');
    await expect(input).toBeFocused();
    
    // Try to trigger the shortcut
    await this.page.keyboard.press(shortcut);
    
    // Verify focus is still on input
    await expect(input).toBeFocused();
    
    // If a dialog selector is provided, verify it doesn't appear
    if (dialogSelector) {
      await expect(this.page.locator(dialogSelector)).not.toBeVisible();
    }
  }

  /**
   * Test focus restoration after component re-renders
   */
  async testFocusRestoration(input: Locator, triggerRerender: () => Promise<void>) {
    await input.click();
    await input.type('test');
    await expect(input).toBeFocused();
    
    // Trigger something that might cause a re-render
    await triggerRerender();
    
    // Verify focus is maintained
    await expect(input).toBeFocused();
    
    // Verify we can continue typing
    await input.pressSequentially(' more text');
    await expect(input).toBeFocused();
  }

  /**
   * Test multi-field form focus behavior
   */
  async testMultiFieldForm(fields: Locator[]) {
    for (let i = 0; i < fields.length; i++) {
      const field = fields[i];
      await field.click();
      await expect(field).toBeFocused();
      
      await field.pressSequentially(`field${i + 1}value`);
      await expect(field).toBeFocused();
      
      // Tab to next field (except for last field)
      if (i < fields.length - 1) {
        await field.press('Tab');
        await expect(fields[i + 1]).toBeFocused();
      }
    }
  }

  /**
   * Wait for any potential focus-stealing effects to settle
   */
  async waitForFocusStability(timeout = 1000) {
    await this.page.waitForTimeout(timeout);
  }

  /**
   * Get the currently focused element
   */
  async getFocusedElement() {
    return await this.page.evaluateHandle(() => document.activeElement);
  }

  /**
   * Verify no focus loss during typing session
   */
  async verifyNoFocusLoss(input: Locator, text: string) {
    await input.click();
    
    let focusLost = false;
    
    // Listen for blur events
    await this.page.evaluate(() => {
      (window as any).focusLossDetected = false;
      document.addEventListener('blur', () => {
        (window as any).focusLossDetected = true;
      }, true);
    });
    
    // Type the text
    await input.pressSequentially(text);
    
    // Check if focus was lost
    const focusLossDetected = await this.page.evaluate(() => (window as any).focusLossDetected);
    expect(focusLossDetected).toBe(false);
    
    await expect(input).toBeFocused();
  }
}