import { test, expect } from './fixtures/base';
import path from 'path';

test.describe('Global Shortcut Blocking Tests', () => {
  const shortcutsPagePath = `file://${path.join(__dirname, 'test-pages', 'shortcuts.html')}`;

  test.beforeEach(async ({ page }) => {
    await page.goto(shortcutsPagePath);
    // Wait for page to fully load - use domcontentloaded for file:// URLs
    await page.waitForLoadState('domcontentloaded');
    // Wait a bit for JavaScript to initialize
    await page.waitForTimeout(500);
  });

  test.describe('Command Palette (Cmd/Ctrl+K) Blocking', () => {
    test('should not trigger command palette while typing in text input', async ({ page }) => {
      const titleInput = page.locator('#title-input');
      const commandPalette = page.locator('#command-palette-modal');
      
      // Click on input and start typing
      await titleInput.click();
      await expect(titleInput).toBeFocused();
      
      // Type some text
      await titleInput.pressSequentially('typing in input field');
      await expect(titleInput).toBeFocused();
      
      // Try to trigger command palette with Cmd/Ctrl+K
      await page.keyboard.press('Meta+k'); // Mac
      await page.keyboard.press('Control+k'); // Windows/Linux
      
      // Command palette should NOT appear
      await expect(commandPalette).not.toHaveClass(/show/);
      await expect(commandPalette).not.toBeVisible();
      
      // Input should still be focused and contain the text
      await expect(titleInput).toBeFocused();
      await expect(titleInput).toHaveValue('typing in input field');
    });

    test('should not trigger command palette while typing in textarea', async ({ page }) => {
      const textarea = page.locator('#description-textarea');
      const commandPalette = page.locator('#command-palette-modal');
      
      // Click on textarea and start typing
      await textarea.click();
      await expect(textarea).toBeFocused();
      
      // Type some text
      await textarea.pressSequentially('typing in textarea field');
      await expect(textarea).toBeFocused();
      
      // Try to trigger command palette with Cmd/Ctrl+K
      await page.keyboard.press('Meta+k'); // Mac
      await page.keyboard.press('Control+k'); // Windows/Linux
      
      // Command palette should NOT appear
      await expect(commandPalette).not.toHaveClass(/show/);
      await expect(commandPalette).not.toBeVisible();
      
      // Textarea should still be focused and contain the text
      await expect(textarea).toBeFocused();
      await expect(textarea).toHaveValue('typing in textarea field');
    });

    test('should not trigger command palette while typing in contenteditable', async ({ page }) => {
      const contentEditable = page.locator('#contenteditable-div');
      const commandPalette = page.locator('#command-palette-modal');
      
      // Click on contenteditable and start typing
      await contentEditable.click();
      await expect(contentEditable).toBeFocused();
      
      // Clear placeholder and type some text
      await page.keyboard.press('Control+a');
      await contentEditable.pressSequentially('typing in contenteditable');
      await expect(contentEditable).toBeFocused();
      
      // Try to trigger command palette with Cmd/Ctrl+K
      await page.keyboard.press('Meta+k'); // Mac
      await page.keyboard.press('Control+k'); // Windows/Linux
      
      // Command palette should NOT appear
      await expect(commandPalette).not.toHaveClass(/show/);
      await expect(commandPalette).not.toBeVisible();
      
      // Contenteditable should still be focused
      await expect(contentEditable).toBeFocused();
      await expect(contentEditable).toContainText('typing in contenteditable');
    });

    test('should not trigger command palette while typing in search input', async ({ page }) => {
      const searchInput = page.locator('#search-input');
      const commandPalette = page.locator('#command-palette-modal');
      
      // Click on search input and start typing
      await searchInput.click();
      await expect(searchInput).toBeFocused();
      
      // Type some text
      await searchInput.pressSequentially('searching for something');
      await expect(searchInput).toBeFocused();
      
      // Try to trigger command palette with Cmd/Ctrl+K
      await page.keyboard.press('Meta+k'); // Mac
      await page.keyboard.press('Control+k'); // Windows/Linux
      
      // Command palette should NOT appear
      await expect(commandPalette).not.toHaveClass(/show/);
      await expect(commandPalette).not.toBeVisible();
      
      // Search input should still be focused and contain the text
      await expect(searchInput).toBeFocused();
      await expect(searchInput).toHaveValue('searching for something');
    });

    test('should trigger command palette when not typing in any input', async ({ page }) => {
      const commandPalette = page.locator('#command-palette-modal');
      
      // Make sure no input is focused and no modals are open
      await page.locator('body').click();
      await page.waitForTimeout(100);
      
      // Try to trigger command palette with Cmd/Ctrl+K
      await page.keyboard.press('Meta+k'); // Mac
      
      // Command palette SHOULD appear
      await expect(commandPalette).toHaveClass(/show/);
      await expect(commandPalette).toBeVisible();
      
      // Close the modal by clicking outside
      await page.locator('#command-palette-modal').click();
      await page.waitForTimeout(100);
      await expect(commandPalette).not.toHaveClass(/show/);
    });
  });

  test.describe('Quick Search (/) Blocking', () => {
    test('should not trigger quick search while typing in text input', async ({ page }) => {
      const titleInput = page.locator('#title-input');
      const quickSearch = page.locator('#quick-search-modal');
      
      // Click on input and start typing
      await titleInput.click();
      await expect(titleInput).toBeFocused();
      
      // Type text that includes forward slash
      await titleInput.pressSequentially('typing/with/slashes');
      await expect(titleInput).toBeFocused();
      
      // Quick search should NOT appear
      await expect(quickSearch).not.toHaveClass(/show/);
      await expect(quickSearch).not.toBeVisible();
      
      // Input should still be focused and contain the text with slashes
      await expect(titleInput).toBeFocused();
      await expect(titleInput).toHaveValue('typing/with/slashes');
    });

    test('should not trigger quick search while typing in textarea', async ({ page }) => {
      const textarea = page.locator('#description-textarea');
      const quickSearch = page.locator('#quick-search-modal');
      
      // Click on textarea and start typing
      await textarea.click();
      await expect(textarea).toBeFocused();
      
      // Type text that includes forward slash
      await textarea.pressSequentially('path/to/file.txt');
      await expect(textarea).toBeFocused();
      
      // Quick search should NOT appear
      await expect(quickSearch).not.toHaveClass(/show/);
      await expect(quickSearch).not.toBeVisible();
      
      // Textarea should still be focused and contain the text
      await expect(textarea).toBeFocused();
      await expect(textarea).toHaveValue('path/to/file.txt');
    });

    test('should not trigger quick search while typing in contenteditable', async ({ page }) => {
      const contentEditable = page.locator('#contenteditable-div');
      const quickSearch = page.locator('#quick-search-modal');
      
      // Click on contenteditable and start typing
      await contentEditable.click();
      await expect(contentEditable).toBeFocused();
      
      // Clear placeholder and type text with slashes
      await page.keyboard.press('Control+a');
      await contentEditable.pressSequentially('url/path/example');
      await expect(contentEditable).toBeFocused();
      
      // Quick search should NOT appear
      await expect(quickSearch).not.toHaveClass(/show/);
      await expect(quickSearch).not.toBeVisible();
      
      // Contenteditable should still be focused
      await expect(contentEditable).toBeFocused();
      await expect(contentEditable).toContainText('url/path/example');
    });

    test('should trigger quick search when not typing in any input', async ({ page }) => {
      const quickSearch = page.locator('#quick-search-modal');
      
      // Make sure no input is focused
      await page.locator('body').click();
      
      // Try to trigger quick search with /
      await page.keyboard.press('/');
      
      // Quick search SHOULD appear
      await expect(quickSearch).toHaveClass(/show/);
      await expect(quickSearch).toBeVisible();
      
      // Close the modal by clicking outside
      await page.locator('#quick-search-modal').click();
      await page.waitForTimeout(100);
      await expect(quickSearch).not.toHaveClass(/show/);
    });
  });

  test.describe('Help Dialog (?) Blocking', () => {
    test('should not trigger help dialog while typing in text input', async ({ page }) => {
      const titleInput = page.locator('#title-input');
      const helpModal = page.locator('#help-modal');
      
      // Click on input and start typing
      await titleInput.click();
      await expect(titleInput).toBeFocused();
      
      // Type text that includes question marks
      await titleInput.pressSequentially('what? why? how?');
      await expect(titleInput).toBeFocused();
      
      // Help dialog should NOT appear
      await expect(helpModal).not.toHaveClass(/show/);
      await expect(helpModal).not.toBeVisible();
      
      // Input should still be focused and contain the text
      await expect(titleInput).toBeFocused();
      await expect(titleInput).toHaveValue('what? why? how?');
    });

    test('should not trigger help dialog while typing in textarea', async ({ page }) => {
      const textarea = page.locator('#description-textarea');
      const helpModal = page.locator('#help-modal');
      
      // Click on textarea and start typing
      await textarea.click();
      await expect(textarea).toBeFocused();
      
      // Type text that includes question marks
      await textarea.pressSequentially('Is this working? Yes!');
      await expect(textarea).toBeFocused();
      
      // Help dialog should NOT appear
      await expect(helpModal).not.toHaveClass(/show/);
      await expect(helpModal).not.toBeVisible();
      
      // Textarea should still be focused and contain the text
      await expect(textarea).toBeFocused();
      await expect(textarea).toHaveValue('Is this working? Yes!');
    });

    test('should trigger help dialog when not typing in any input', async ({ page }) => {
      const helpModal = page.locator('#help-modal');
      
      // Make sure no input is focused
      await page.locator('body').click();
      
      // Try to trigger help dialog with Shift+?
      await page.keyboard.press('Shift+?');
      
      // Help dialog SHOULD appear
      await expect(helpModal).toHaveClass(/show/);
      await expect(helpModal).toBeVisible();
      
      // Close the modal
      await page.keyboard.press('Escape');
      await expect(helpModal).not.toHaveClass(/show/);
    });
  });

  test.describe('Settings (Cmd/Ctrl+,) Blocking', () => {
    test('should not trigger settings while typing in text input', async ({ page }) => {
      const titleInput = page.locator('#title-input');
      const settingsModal = page.locator('#settings-modal');
      
      // Click on input and start typing
      await titleInput.click();
      await expect(titleInput).toBeFocused();
      
      // Type some text
      await titleInput.pressSequentially('typing in input');
      await expect(titleInput).toBeFocused();
      
      // Try to trigger settings with Cmd/Ctrl+,
      await page.keyboard.press('Meta+,'); // Mac
      await page.keyboard.press('Control+,'); // Windows/Linux
      
      // Settings should NOT appear
      await expect(settingsModal).not.toHaveClass(/show/);
      await expect(settingsModal).not.toBeVisible();
      
      // Input should still be focused
      await expect(titleInput).toBeFocused();
      await expect(titleInput).toHaveValue('typing in input');
    });

    test('should trigger settings when not typing in any input', async ({ page }) => {
      const settingsModal = page.locator('#settings-modal');
      
      // Make sure no input is focused
      await page.locator('body').click();
      
      // Try to trigger settings with Cmd/Ctrl+,
      await page.keyboard.press('Meta+,'); // Mac
      
      // Settings SHOULD appear
      await expect(settingsModal).toHaveClass(/show/);
      await expect(settingsModal).toBeVisible();
      
      // Close the modal
      await page.keyboard.press('Escape');
      await expect(settingsModal).not.toHaveClass(/show/);
    });
  });

  test.describe('New Item (Cmd/Ctrl+N) Blocking', () => {
    test('should not trigger new item shortcut while typing in text input', async ({ page }) => {
      const titleInput = page.locator('#title-input');
      
      // Click on input and start typing
      await titleInput.click();
      await expect(titleInput).toBeFocused();
      
      // Type some text
      await titleInput.pressSequentially('typing in input');
      await expect(titleInput).toBeFocused();
      
      // Try to trigger new item with Cmd/Ctrl+N
      await page.keyboard.press('Meta+n'); // Mac
      await page.keyboard.press('Control+n'); // Windows/Linux
      
      // Input should still be focused and no status should appear
      await expect(titleInput).toBeFocused();
      await expect(titleInput).toHaveValue('typing in input');
      
      // No success status should appear (which would indicate the shortcut fired)
      await expect(page.locator('.status.success')).not.toBeVisible();
    });

    test('should trigger new item shortcut when not typing in any input', async ({ page }) => {
      // Make sure no input is focused
      await page.locator('body').click();
      
      // Try to trigger new item with Cmd/Ctrl+N
      await page.keyboard.press('Meta+n'); // Mac
      
      // Success status should appear indicating the shortcut fired
      await expect(page.locator('.status.success')).toBeVisible();
      await expect(page.locator('.status.success')).toContainText('New item shortcut triggered');
    });
  });

  test.describe('Focus Restoration After Shortcut Blocking', () => {
    test('should maintain focus and allow continued typing after blocked shortcuts', async ({ page, focusHelpers }) => {
      const titleInput = page.locator('#title-input');
      
      // Start typing in input
      await titleInput.click();
      await titleInput.pressSequentially('initial text');
      await expect(titleInput).toBeFocused();
      
      // Try blocked shortcuts that should not trigger modals
      await page.keyboard.press('Meta+k'); // Command palette - should be blocked
      await page.keyboard.press('Meta+,'); // Settings - should be blocked
      await page.keyboard.press('Meta+n'); // New item - should be blocked
      
      // Focus should still be maintained and no extra characters should be added
      await expect(titleInput).toBeFocused();
      await expect(titleInput).toHaveValue('initial text');
      
      // Should be able to continue typing
      await titleInput.pressSequentially(' continued typing');
      await expect(titleInput).toBeFocused();
      await expect(titleInput).toHaveValue('initial text continued typing');
    });

    test('should handle rapid shortcut attempts without losing focus', async ({ page }) => {
      const textarea = page.locator('#description-textarea');
      
      // Start typing in textarea
      await textarea.click();
      await textarea.pressSequentially('rapid typing test');
      await expect(textarea).toBeFocused();
      
      // Rapidly try multiple shortcuts that should be blocked
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press('Meta+k'); // Should be blocked
        await page.keyboard.press('Meta+,'); // Should be blocked
      }
      
      // Focus should still be maintained
      await expect(textarea).toBeFocused();
      await expect(textarea).toHaveValue('rapid typing test');
      
      // Should be able to continue typing
      await textarea.pressSequentially(' still working');
      await expect(textarea).toBeFocused();
      await expect(textarea).toHaveValue('rapid typing test still working');
    });
  });

  test.describe('Multi-field Form Focus Behavior', () => {
    test('should block shortcuts across different form fields', async ({ page }) => {
      const titleInput = page.locator('#title-input');
      const textarea = page.locator('#description-textarea');
      const tagsInput = page.locator('#tags-input');
      const commandPalette = page.locator('#command-palette-modal');
      const quickSearch = page.locator('#quick-search-modal');
      
      // Test in title input
      await titleInput.click();
      await titleInput.pressSequentially('project title');
      await page.keyboard.press('Meta+k');
      await expect(commandPalette).not.toBeVisible();
      await expect(titleInput).toBeFocused();
      
      // Tab to textarea
      await page.keyboard.press('Tab');
      await expect(textarea).toBeFocused();
      await textarea.pressSequentially('project description');
      await page.keyboard.press('Meta+k'); // Use Meta+k instead of / to avoid typing the character
      await expect(commandPalette).not.toBeVisible();
      await expect(textarea).toBeFocused();
      
      // Tab to tags input
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab'); // Skip select element
      await expect(tagsInput).toBeFocused();
      await tagsInput.pressSequentially('tag1, tag2');
      await page.keyboard.press('Meta+k');
      await expect(commandPalette).not.toBeVisible();
      await expect(tagsInput).toBeFocused();
      
      // Verify all values are preserved
      await expect(titleInput).toHaveValue('project title');
      await expect(textarea).toHaveValue('project description');
      await expect(tagsInput).toHaveValue('tag1, tag2');
    });
  });

  test.describe('Select Element Focus Behavior', () => {
    test('should allow shortcuts when select element is focused', async ({ page }) => {
      const categorySelect = page.locator('#category-select');
      const commandPalette = page.locator('#command-palette-modal');
      
      // Make sure no modals are open first
      await page.locator('body').click();
      await page.waitForTimeout(100);
      
      // Focus on select element by tabbing to it or clicking
      await categorySelect.focus();
      await expect(categorySelect).toBeFocused();
      
      // Wait a moment for focus to settle
      await page.waitForTimeout(200);
      
      // Select elements should not block shortcuts (they're not typing contexts)
      await page.keyboard.press('Meta+k');
      
      // Command palette SHOULD appear
      await expect(commandPalette).toHaveClass(/show/);
      await expect(commandPalette).toBeVisible();
      
      // Close the modal by clicking outside
      await page.locator('#command-palette-modal').click();
      await page.waitForTimeout(100);
      await expect(commandPalette).not.toHaveClass(/show/);
    });
  });

  test.describe('Modal Input Focus Behavior', () => {
    test('should block shortcuts when typing in modal inputs', async ({ page }) => {
      const commandPalette = page.locator('#command-palette-modal');
      const commandSearch = page.locator('#command-search');
      const quickSearch = page.locator('#quick-search-modal');
      
      // Open command palette manually
      await page.locator('body').click();
      await page.keyboard.press('Meta+k');
      await expect(commandPalette).toBeVisible();
      await expect(commandSearch).toBeFocused();
      
      // Type in command search
      await commandSearch.pressSequentially('search query');
      
      // Try to trigger other shortcuts while typing in command palette
      await page.keyboard.press('Meta+,'); // Settings shortcut should be blocked
      
      // Quick search should NOT open and settings should not open
      await expect(quickSearch).not.toBeVisible();
      const settingsModal = page.locator('#settings-modal');
      await expect(settingsModal).not.toBeVisible();
      
      // Command search should still be focused with the text
      await expect(commandSearch).toBeFocused();
      await expect(commandSearch).toHaveValue('search query');
    });
  });

  test.describe('Cross-browser Compatibility', () => {
    test('should block shortcuts consistently across different browsers', async ({ page }) => {
      const titleInput = page.locator('#title-input');
      const commandPalette = page.locator('#command-palette-modal');
      const quickSearch = page.locator('#quick-search-modal');
      const helpModal = page.locator('#help-modal');
      
      // Start typing
      await titleInput.click();
      await titleInput.pressSequentially('cross-browser test');
      await expect(titleInput).toBeFocused();
      
      // Test shortcuts that should be blocked
      await page.keyboard.press('Meta+k');
      await page.keyboard.press('Control+k');
      await page.keyboard.press('Meta+,');
      await page.keyboard.press('Meta+n');
      
      // None should trigger
      await expect(commandPalette).not.toBeVisible();
      await expect(quickSearch).not.toBeVisible();
      await expect(helpModal).not.toBeVisible();
      
      // Focus and text should be preserved
      await expect(titleInput).toBeFocused();
      await expect(titleInput).toHaveValue('cross-browser test');
    });
  });
});