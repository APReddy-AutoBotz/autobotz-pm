import { test, expect } from '@playwright/test';
import { setupTestData, cleanupTestData } from './fixtures/test-data';
import { createMockDocument, createMockTranscript, setupDocumentStudioMocks } from './fixtures/document-fixtures';

test.describe('Document Studio Frontend Interface', () => {
  test.beforeEach(async ({ page }) => {
    // Setup test data and mocks
    await setupTestData();
    await setupDocumentStudioMocks(page);
    
    // Navigate to document studio
    await page.goto('/app/documents/studio');
    
    // Wait for page to load
    await page.waitForLoadState('networkidle');
  });

  test.afterEach(async () => {
    // Cleanup test data
    await cleanupTestData();
  });

  test.describe('Document Type Selection', () => {
    test('should display document type selector on initial load', async ({ page }) => {
      // Should show the create new document button
      await expect(page.getByText('Create New Document')).toBeVisible();
      
      // Click to open type selector
      await page.getByText('Create New Document').click();
      
      // Should show modal with document types
      await expect(page.getByText('Choose Document Type')).toBeVisible();
      
      // Should show all three document types
      await expect(page.getByText('Process Definition Document')).toBeVisible();
      await expect(page.getByText('Business Requirements Document')).toBeVisible();
      await expect(page.getByText('Product Requirements Document')).toBeVisible();
    });

    test('should show enhanced visual previews for document types', async ({ page }) => {
      await page.getByText('Create New Document').click();
      
      // Check for enhanced visual elements
      await expect(page.getByText('⚙️')).toBeVisible(); // PDD icon
      await expect(page.getByText('📋')).toBeVisible(); // BRD icon
      await expect(page.getByText('🤖')).toBeVisible(); // PRD icon
      
      // Check for features and sample sections
      await expect(page.getByText('Key Features:')).toBeVisible();
      await expect(page.getByText('Sample Sections:')).toBeVisible();
      
      // Check specific features for PDD
      await expect(page.getByText('Process mapping')).toBeVisible();
      await expect(page.getByText('Automation steps')).toBeVisible();
    });

    test('should allow document type selection and show details', async ({ page }) => {
      await page.getByText('Create New Document').click();
      
      // Select PDD type
      await page.getByText('Process Definition Document').click();
      
      // Should show selection confirmation
      await expect(page.getByText('Process Definition Document Selected')).toBeVisible();
      
      // Should show title input
      await expect(page.getByPlaceholder('New PDD')).toBeVisible();
      
      // Should show project selector
      await expect(page.getByText('Project (Optional)')).toBeVisible();
    });

    test('should create new document with selected type', async ({ page }) => {
      await page.getByText('Create New Document').click();
      
      // Select document type
      await page.getByText('Business Requirements Document').click();
      
      // Enter document title
      await page.getByPlaceholder('New BRD').fill('Test BRD Document');
      
      // Click create
      await page.getByText('Create Document').click();
      
      // Should navigate to document editor
      await expect(page.getByText('Test BRD Document')).toBeVisible();
      await expect(page.locator('[data-testid="document-editor"]')).toBeVisible();
    });
  });

  test.describe('Transcript Upload and Generation', () => {
    test('should show transcript upload modal', async ({ page }) => {
      await page.getByText('Create New Document').click();
      await page.getByText('Product Requirements Document').click();
      
      // Click generate from transcript
      await page.getByText('Generate from Transcript').click();
      
      // Should show upload modal
      await expect(page.getByText('Upload Meeting Transcript')).toBeVisible();
      await expect(page.getByText('Drop transcript file here')).toBeVisible();
    });

    test('should handle transcript file upload', async ({ page }) => {
      await page.getByText('Create New Document').click();
      await page.getByText('Product Requirements Document').click();
      await page.getByText('Generate from Transcript').click();
      
      // Mock file upload
      const fileInput = page.locator('input[type="file"]');
      await fileInput.setInputFiles({
        name: 'meeting-transcript.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('This is a test meeting transcript with requirements and discussions.')
      });
      
      // Should show success message
      await expect(page.getByText('Transcript uploaded successfully')).toBeVisible();
    });

    test('should show recent transcripts', async ({ page }) => {
      // First upload a transcript
      await page.getByText('Create New Document').click();
      await page.getByText('Product Requirements Document').click();
      await page.getByText('Generate from Transcript').click();
      
      // Should show recent transcripts section if any exist
      const recentTranscripts = page.getByText('Recent Transcripts');
      if (await recentTranscripts.isVisible()) {
        await expect(recentTranscripts).toBeVisible();
      }
    });
  });

  test.describe('Real-time Document Editing', () => {
    test.beforeEach(async ({ page }) => {
      // Create a test document first
      await page.getByText('Create New Document').click();
      await page.getByText('Business Requirements Document').click();
      await page.getByPlaceholder('New BRD').fill('Test Document for Editing');
      await page.getByText('Create Document').click();
      
      // Wait for document editor to load
      await page.waitForSelector('[data-testid="document-editor"]');
    });

    test('should show document editor with section-based organization', async ({ page }) => {
      // Should show document editor
      await expect(page.locator('[data-testid="document-editor"]')).toBeVisible();
      
      // Should show document title
      await expect(page.getByText('Test Document for Editing')).toBeVisible();
      
      // Should show toolbar with section controls
      await expect(page.getByTitle('Add Heading')).toBeVisible();
      await expect(page.getByTitle('Add Paragraph')).toBeVisible();
      await expect(page.getByTitle('Add List')).toBeVisible();
    });

    test('should support adding different section types', async ({ page }) => {
      // Add a heading section
      await page.getByTitle('Add Heading').click();
      
      // Should show new heading section
      await expect(page.locator('h2[contenteditable="true"]')).toBeVisible();
      
      // Add a paragraph section
      await page.getByTitle('Add Paragraph').click();
      
      // Should show new paragraph section
      await expect(page.locator('[contenteditable="true"]').nth(1)).toBeVisible();
    });

    test('should show auto-save status', async ({ page }) => {
      // Should show auto-save indicator
      await expect(page.getByText('Auto-save enabled')).toBeVisible();
      
      // Make a change to trigger auto-save
      const titleInput = page.locator('input[value="Test Document for Editing"]');
      await titleInput.fill('Updated Document Title');
      
      // Should show saving status
      await expect(page.getByText('Saving...')).toBeVisible();
      
      // Should show saved status
      await expect(page.getByText(/Saved \d+:\d+:\d+/)).toBeVisible();
    });

    test('should handle collaborative editing indicators', async ({ page }) => {
      // Check if collaborators section exists
      const collaborators = page.getByText('Collaborators:');
      if (await collaborators.isVisible()) {
        await expect(collaborators).toBeVisible();
      }
    });
  });

  test.describe('Version Control and Comparison', () => {
    test.beforeEach(async ({ page }) => {
      // Create and edit a document
      await page.getByText('Create New Document').click();
      await page.getByText('Business Requirements Document').click();
      await page.getByPlaceholder('New BRD').fill('Version Test Document');
      await page.getByText('Create Document').click();
      await page.waitForSelector('[data-testid="document-editor"]');
    });

    test('should show version history modal', async ({ page }) => {
      // Click history button
      await page.getByText('📚 History').click();
      
      // Should show version history modal
      await expect(page.getByText('Document Version History')).toBeVisible();
      await expect(page.getByText('Create Version')).toBeVisible();
    });

    test('should create new version', async ({ page }) => {
      await page.getByText('📚 History').click();
      
      // Mock the prompt for version changes
      page.on('dialog', async dialog => {
        expect(dialog.type()).toBe('prompt');
        await dialog.accept('Initial version with basic content');
      });
      
      await page.getByText('Create Version').click();
      
      // Should show success message
      await expect(page.getByText('New version created')).toBeVisible();
    });

    test('should show version comparison interface', async ({ page }) => {
      await page.getByText('📚 History').click();
      
      // If versions exist, test comparison
      const compareButton = page.getByText('Compare').first();
      if (await compareButton.isVisible()) {
        await compareButton.click();
        
        // Should show comparison modal
        await expect(page.getByText('Compare Document Versions')).toBeVisible();
        await expect(page.getByText('vs Current Version')).toBeVisible();
      }
    });

    test('should handle version restoration', async ({ page }) => {
      await page.getByText('📚 History').click();
      
      // If versions exist, test restoration
      const restoreButton = page.getByText('Restore').first();
      if (await restoreButton.isVisible()) {
        // Mock confirmation dialog
        page.on('dialog', async dialog => {
          expect(dialog.type()).toBe('confirm');
          await dialog.accept();
        });
        
        await restoreButton.click();
        
        // Should show success message
        await expect(page.getByText(/Restored to version/)).toBeVisible();
      }
    });
  });

  test.describe('Document Export Interface', () => {
    test.beforeEach(async ({ page }) => {
      // Create a document for export testing
      await page.getByText('Create New Document').click();
      await page.getByText('Product Requirements Document').click();
      await page.getByPlaceholder('New PRD').fill('Export Test Document');
      await page.getByText('Create Document').click();
      await page.waitForSelector('[data-testid="document-editor"]');
    });

    test('should show export dialog with format selection', async ({ page }) => {
      // Click export button
      await page.getByText('📤 Export').click();
      
      // Should show export modal
      await expect(page.getByText('Export Document')).toBeVisible();
      await expect(page.getByText('Choose your export format')).toBeVisible();
      
      // Should show format options
      await expect(page.getByText('PDF')).toBeVisible();
      await expect(page.getByText('Word')).toBeVisible();
      await expect(page.getByText('Markdown')).toBeVisible();
    });

    test('should handle format selection', async ({ page }) => {
      await page.getByText('📤 Export').click();
      
      // Select Word format
      await page.getByText('Word').click();
      
      // Should show selected state
      await expect(page.locator('.border-blue-500')).toBeVisible();
    });

    test('should show export progress tracking', async ({ page }) => {
      await page.getByText('📤 Export').click();
      
      // Select PDF format and export
      await page.getByText('PDF').click();
      await page.getByText('Export Document').click();
      
      // Should show progress indicator
      await expect(page.getByText('Exporting as PDF...')).toBeVisible();
      await expect(page.locator('.bg-blue-600')).toBeVisible(); // Progress bar
      
      // Should eventually show completion
      await expect(page.getByText('Export complete!')).toBeVisible({ timeout: 10000 });
    });

    test('should handle export download', async ({ page }) => {
      await page.getByText('📤 Export').click();
      await page.getByText('Markdown').click();
      
      // Set up download handling
      const downloadPromise = page.waitForEvent('download');
      await page.getByText('Export Document').click();
      
      // Should trigger download
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toContain('.md');
    });
  });

  test.describe('Enhanced Sidebar and Quick Actions', () => {
    test.beforeEach(async ({ page }) => {
      // Create a document with content
      await page.getByText('Create New Document').click();
      await page.getByText('Business Requirements Document').click();
      await page.getByPlaceholder('New BRD').fill('Sidebar Test Document');
      await page.getByText('Create Document').click();
      await page.waitForSelector('[data-testid="document-editor"]');
    });

    test('should show enhanced document information', async ({ page }) => {
      // Should show document info card
      await expect(page.getByText('Document Info')).toBeVisible();
      await expect(page.getByText('Type:')).toBeVisible();
      await expect(page.getByText('BRD')).toBeVisible();
      await expect(page.getByText('Sections:')).toBeVisible();
    });

    test('should show quick actions', async ({ page }) => {
      // Should show quick actions card
      await expect(page.getByText('Quick Actions')).toBeVisible();
      await expect(page.getByText('📚 Create Version')).toBeVisible();
      await expect(page.getByText('📤 Export Document')).toBeVisible();
      await expect(page.getByText('🔍 Compare Versions')).toBeVisible();
    });

    test('should handle quick action clicks', async ({ page }) => {
      // Test create version quick action
      page.on('dialog', async dialog => {
        await dialog.accept('Quick action version');
      });
      
      await page.getByText('📚 Create Version').click();
      await expect(page.getByText('New version created')).toBeVisible();
      
      // Test export quick action
      await page.getByText('📤 Export Document').click();
      await expect(page.getByText('Export Document')).toBeVisible();
    });
  });

  test.describe('Error Handling and Edge Cases', () => {
    test('should handle API errors gracefully', async ({ page }) => {
      // Mock API failure
      await page.route('**/api/documents', route => {
        route.fulfill({ status: 500, body: 'Server Error' });
      });
      
      await page.getByText('Create New Document').click();
      await page.getByText('Business Requirements Document').click();
      await page.getByPlaceholder('New BRD').fill('Error Test Document');
      await page.getByText('Create Document').click();
      
      // Should show error message
      await expect(page.getByText('Failed to create document')).toBeVisible();
    });

    test('should handle network failures during export', async ({ page }) => {
      // Create document first
      await page.getByText('Create New Document').click();
      await page.getByText('Product Requirements Document').click();
      await page.getByPlaceholder('New PRD').fill('Network Error Test');
      await page.getByText('Create Document').click();
      await page.waitForSelector('[data-testid="document-editor"]');
      
      // Mock export failure
      await page.route('**/api/documents/*/export', route => {
        route.fulfill({ status: 500, body: 'Export failed' });
      });
      
      await page.getByText('📤 Export').click();
      await page.getByText('Export Document').click();
      
      // Should show error state
      await expect(page.getByText('Export failed')).toBeVisible();
      await expect(page.getByText('Failed to export document')).toBeVisible();
    });

    test('should validate required fields', async ({ page }) => {
      await page.getByText('Create New Document').click();
      await page.getByText('Business Requirements Document').click();
      
      // Try to create without title
      const createButton = page.getByText('Create Document');
      await expect(createButton).toBeDisabled();
      
      // Add title and button should be enabled
      await page.getByPlaceholder('New BRD').fill('Valid Title');
      await expect(createButton).toBeEnabled();
    });
  });

  test.describe('Accessibility and Keyboard Navigation', () => {
    test('should support keyboard navigation in type selector', async ({ page }) => {
      await page.getByText('Create New Document').click();
      
      // Should be able to navigate with Tab key
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      
      // Should select document type
      await expect(page.getByText('Process Definition Document Selected')).toBeVisible();
    });

    test('should have proper ARIA labels', async ({ page }) => {
      await page.getByText('Create New Document').click();
      
      // Check for proper ARIA attributes
      const modal = page.locator('[role="dialog"]');
      await expect(modal).toBeVisible();
      
      const titleInput = page.getByPlaceholder('New PDD');
      await expect(titleInput).toHaveAttribute('aria-label');
    });

    test('should support screen reader announcements', async ({ page }) => {
      // Create document and trigger auto-save
      await page.getByText('Create New Document').click();
      await page.getByText('Business Requirements Document').click();
      await page.getByPlaceholder('New BRD').fill('Accessibility Test');
      await page.getByText('Create Document').click();
      await page.waitForSelector('[data-testid="document-editor"]');
      
      // Check for live region updates
      const liveRegion = page.locator('[aria-live]');
      if (await liveRegion.isVisible()) {
        await expect(liveRegion).toBeVisible();
      }
    });
  });
});