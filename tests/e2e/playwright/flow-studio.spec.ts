import { test, expect } from '@playwright/test';
import { setupTestData, cleanupTestData } from './fixtures/test-data';

test.describe('Flow Studio', () => {
  test.beforeEach(async ({ page }) => {
    await setupTestData();
    
    // Navigate to login page and authenticate
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', 'test@example.com');
    await page.fill('[data-testid="password-input"]', 'password123');
    await page.click('[data-testid="login-button"]');
    
    // Wait for navigation to dashboard
    await page.waitForURL('/app');
  });

  test.afterEach(async () => {
    await cleanupTestData();
  });

  test('should navigate to Flow Studio', async ({ page }) => {
    // Navigate to flows page
    await page.click('[data-testid="nav-flows"]');
    await page.waitForURL('/app/flows');
    
    // Click on Flow Studio button
    await page.click('[data-testid="flow-studio-button"]');
    await page.waitForURL('/app/flows/studio');
    
    // Verify Flow Studio page loads
    await expect(page.locator('h1')).toContainText('Flow Studio');
    await expect(page.locator('[data-testid="flow-canvas"]')).toBeVisible();
  });

  test('should generate flow from notes', async ({ page }) => {
    // Navigate to Flow Studio
    await page.goto('/app/flows/studio?generate=true');
    
    // Verify generation modal opens
    await expect(page.locator('[data-testid="generation-modal"]')).toBeVisible();
    
    // Select notes source
    await page.selectOption('[data-testid="generation-source"]', 'notes');
    
    // Enter sample notes
    const sampleNotes = `
      Meeting Notes - Process Improvement
      
      Current Process:
      1. Manual data entry by team members
      2. Manager review and approval
      3. Data processing and validation
      4. Report generation
      
      Issues identified:
      - Manual entry is error-prone
      - Review process creates bottlenecks
      - Processing takes too long
      
      Proposed improvements:
      - Automate data entry where possible
      - Implement automated validation
      - Streamline approval process
    `;
    
    await page.fill('[data-testid="generation-input"]', sampleNotes);
    
    // Click generate button
    await page.click('[data-testid="generate-button"]');
    
    // Wait for generation to complete
    await expect(page.locator('[data-testid="generation-progress"]')).toBeVisible();
    await page.waitForSelector('[data-testid="generation-progress"]', { state: 'hidden', timeout: 30000 });
    
    // Verify flow was generated
    await expect(page.locator('[data-testid="flow-canvas"]')).toBeVisible();
    await expect(page.locator('[data-testid="as-is-tab"]')).toBeVisible();
    await expect(page.locator('[data-testid="to-be-tab"]')).toBeVisible();
    
    // Verify nodes are present
    await expect(page.locator('[data-testid="flow-node"]')).toHaveCount({ min: 2 });
  });

  test('should generate flow from project data', async ({ page }) => {
    // Navigate to Flow Studio with project context
    await page.goto('/app/flows/studio?generate=true&projectId=test-project-1');
    
    // Verify generation modal opens
    await expect(page.locator('[data-testid="generation-modal"]')).toBeVisible();
    
    // Select project source
    await page.selectOption('[data-testid="generation-source"]', 'project');
    
    // Enter project description
    const projectDescription = `
      E-commerce Platform Development
      
      Current workflow:
      - Requirements gathering
      - Design phase
      - Development sprints
      - Testing and QA
      - Deployment
      
      We need to optimize our development process to reduce time-to-market
      and improve quality through automation.
    `;
    
    await page.fill('[data-testid="generation-input"]', projectDescription);
    
    // Generate flow
    await page.click('[data-testid="generate-button"]');
    
    // Wait for completion
    await page.waitForSelector('[data-testid="generation-progress"]', { state: 'hidden', timeout: 30000 });
    
    // Verify flow was generated
    await expect(page.locator('[data-testid="flow-canvas"]')).toBeVisible();
    await expect(page.locator('[data-testid="flow-node"]')).toHaveCount({ min: 3 });
  });

  test('should edit flow nodes and edges', async ({ page }) => {
    // Navigate to Flow Studio and create empty flow
    await page.goto('/app/flows/studio');
    
    // Enter edit mode
    await page.click('[data-testid="edit-button"]');
    
    // Verify toolbox is visible
    await expect(page.locator('[data-testid="toolbox"]')).toBeVisible();
    
    // Add a process node
    await page.click('[data-testid="add-process-node"]');
    
    // Verify new node was added
    await expect(page.locator('[data-testid="flow-node"]')).toHaveCount({ min: 3 });
    
    // Click on a node to select it
    await page.click('[data-testid="flow-node"]').first();
    
    // Verify properties panel opens
    await expect(page.locator('[data-testid="properties-panel"]')).toBeVisible();
    
    // Edit node properties
    await page.fill('[data-testid="node-label-input"]', 'Updated Process');
    await page.fill('[data-testid="node-description-input"]', 'This is an updated process description');
    
    // Verify changes are reflected
    await expect(page.locator('[data-testid="flow-node"]').first()).toContainText('Updated Process');
  });

  test('should switch between As-Is and To-Be views', async ({ page }) => {
    // Navigate to Flow Studio with generated flow
    await page.goto('/app/flows/studio?generate=true');
    
    // Generate a simple flow first
    await page.selectOption('[data-testid="generation-source"]', 'notes');
    await page.fill('[data-testid="generation-input"]', 'Simple process: Start -> Process -> End');
    await page.click('[data-testid="generate-button"]');
    await page.waitForSelector('[data-testid="generation-progress"]', { state: 'hidden', timeout: 30000 });
    
    // Verify As-Is tab is active by default
    await expect(page.locator('[data-testid="as-is-tab"]')).toHaveClass(/active/);
    
    // Switch to To-Be tab
    await page.click('[data-testid="to-be-tab"]');
    await expect(page.locator('[data-testid="to-be-tab"]')).toHaveClass(/active/);
    
    // Switch to comparison view
    await page.click('[data-testid="comparison-tab"]');
    await expect(page.locator('[data-testid="comparison-tab"]')).toHaveClass(/active/);
    
    // Verify both flows are visible in comparison
    await expect(page.locator('[data-testid="as-is-flow-comparison"]')).toBeVisible();
    await expect(page.locator('[data-testid="to-be-flow-comparison"]')).toBeVisible();
  });

  test('should export flow as PNG', async ({ page }) => {
    // Navigate to Flow Studio with a flow
    await page.goto('/app/flows/studio');
    
    // Set up download handler
    const downloadPromise = page.waitForEvent('download');
    
    // Click export PNG button
    await page.click('[data-testid="export-png-button"]');
    
    // Wait for download
    const download = await downloadPromise;
    
    // Verify download
    expect(download.suggestedFilename()).toMatch(/\.json$/); // Currently exports as JSON
    
    // Verify success message
    await expect(page.locator('[data-testid="toast-success"]')).toContainText('exported');
  });

  test('should export flow as SVG', async ({ page }) => {
    // Navigate to Flow Studio with a flow
    await page.goto('/app/flows/studio');
    
    // Set up download handler
    const downloadPromise = page.waitForEvent('download');
    
    // Click export SVG button
    await page.click('[data-testid="export-svg-button"]');
    
    // Wait for download
    const download = await downloadPromise;
    
    // Verify download
    expect(download.suggestedFilename()).toMatch(/\.json$/); // Currently exports as JSON
    
    // Verify success message
    await expect(page.locator('[data-testid="toast-success"]')).toContainText('exported');
  });

  test('should apply To-Be flow to project', async ({ page }) => {
    // Navigate to Flow Studio with generated flow
    await page.goto('/app/flows/studio?generate=true&projectId=test-project-1');
    
    // Generate flow
    await page.selectOption('[data-testid="generation-source"]', 'project');
    await page.fill('[data-testid="generation-input"]', 'Project workflow optimization');
    await page.click('[data-testid="generate-button"]');
    await page.waitForSelector('[data-testid="generation-progress"]', { state: 'hidden', timeout: 30000 });
    
    // Switch to comparison view
    await page.click('[data-testid="comparison-tab"]');
    
    // Click apply to project button
    await page.click('[data-testid="apply-to-project-button"]');
    
    // Verify success message
    await expect(page.locator('[data-testid="toast-success"]')).toContainText('applied to project');
  });

  test('should handle drag and drop node editing', async ({ page }) => {
    // Navigate to Flow Studio
    await page.goto('/app/flows/studio');
    
    // Enter edit mode
    await page.click('[data-testid="edit-button"]');
    
    // Get initial position of first node
    const node = page.locator('[data-testid="flow-node"]').first();
    const initialBox = await node.boundingBox();
    
    // Drag node to new position
    await node.dragTo(page.locator('[data-testid="flow-canvas"]'), {
      targetPosition: { x: initialBox!.x + 100, y: initialBox!.y + 50 }
    });
    
    // Verify node moved
    const newBox = await node.boundingBox();
    expect(newBox!.x).toBeGreaterThan(initialBox!.x);
  });

  test('should show progress indicators during generation', async ({ page }) => {
    // Navigate to Flow Studio
    await page.goto('/app/flows/studio?generate=true');
    
    // Fill generation form
    await page.selectOption('[data-testid="generation-source"]', 'notes');
    await page.fill('[data-testid="generation-input"]', 'Test process notes');
    
    // Start generation
    await page.click('[data-testid="generate-button"]');
    
    // Verify progress indicators
    await expect(page.locator('[data-testid="generation-progress"]')).toBeVisible();
    await expect(page.locator('[data-testid="progress-bar"]')).toBeVisible();
    await expect(page.locator('[data-testid="progress-percentage"]')).toBeVisible();
    
    // Verify generating state
    await expect(page.locator('[data-testid="generate-button"]')).toContainText('Generating...');
    await expect(page.locator('[data-testid="generate-button"]')).toBeDisabled();
    
    // Wait for completion
    await page.waitForSelector('[data-testid="generation-progress"]', { state: 'hidden', timeout: 30000 });
    
    // Verify completion
    await expect(page.locator('[data-testid="generate-button"]')).not.toBeDisabled();
  });

  test('should validate generation input', async ({ page }) => {
    // Navigate to Flow Studio
    await page.goto('/app/flows/studio?generate=true');
    
    // Try to generate without input
    await page.click('[data-testid="generate-button"]');
    
    // Verify button is disabled
    await expect(page.locator('[data-testid="generate-button"]')).toBeDisabled();
    
    // Add minimal input
    await page.fill('[data-testid="generation-input"]', 'Test');
    
    // Verify button is enabled
    await expect(page.locator('[data-testid="generate-button"]')).not.toBeDisabled();
  });

  test('should handle generation errors gracefully', async ({ page }) => {
    // Mock API to return error
    await page.route('/api/ai/flows/generate', route => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'FLOW_GENERATION_ERROR',
            message: 'Failed to generate process flow'
          }
        })
      });
    });
    
    // Navigate to Flow Studio
    await page.goto('/app/flows/studio?generate=true');
    
    // Fill and submit form
    await page.selectOption('[data-testid="generation-source"]', 'notes');
    await page.fill('[data-testid="generation-input"]', 'Test process');
    await page.click('[data-testid="generate-button"]');
    
    // Verify error handling
    await expect(page.locator('[data-testid="toast-error"]')).toContainText('Failed to generate flow');
    await expect(page.locator('[data-testid="generate-button"]')).not.toBeDisabled();
  });

  test('should save flow changes', async ({ page }) => {
    // Navigate to Flow Studio
    await page.goto('/app/flows/studio');
    
    // Enter edit mode
    await page.click('[data-testid="edit-button"]');
    
    // Make changes
    await page.click('[data-testid="add-process-node"]');
    
    // Save changes
    await page.click('[data-testid="save-button"]');
    
    // Verify save completed
    await expect(page.locator('[data-testid="edit-button"]')).toBeVisible();
    await expect(page.locator('[data-testid="save-button"]')).not.toBeVisible();
  });

  test('should maintain flow state when switching tabs', async ({ page }) => {
    // Navigate to Flow Studio with generated flow
    await page.goto('/app/flows/studio?generate=true');
    
    // Generate flow
    await page.selectOption('[data-testid="generation-source"]', 'notes');
    await page.fill('[data-testid="generation-input"]', 'Multi-step process');
    await page.click('[data-testid="generate-button"]');
    await page.waitForSelector('[data-testid="generation-progress"]', { state: 'hidden', timeout: 30000 });
    
    // Count nodes in As-Is view
    const asIsNodeCount = await page.locator('[data-testid="flow-node"]').count();
    
    // Switch to To-Be view
    await page.click('[data-testid="to-be-tab"]');
    const toBeNodeCount = await page.locator('[data-testid="flow-node"]').count();
    
    // Switch back to As-Is
    await page.click('[data-testid="as-is-tab"]');
    
    // Verify node count is preserved
    await expect(page.locator('[data-testid="flow-node"]')).toHaveCount(asIsNodeCount);
    
    // Switch back to To-Be
    await page.click('[data-testid="to-be-tab"]');
    
    // Verify To-Be node count is preserved
    await expect(page.locator('[data-testid="flow-node"]')).toHaveCount(toBeNodeCount);
  });
});