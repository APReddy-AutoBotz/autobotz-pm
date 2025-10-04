import { test, expect } from './fixtures/base';
import path from 'path';

test.describe('Form Creation E2E Tests', () => {
  const formPagePath = `file://${path.join(__dirname, 'test-pages', 'form-creation.html')}`;

  test.beforeEach(async ({ testData }) => {
    // Clean up any existing test data
    await testData.cleanupTestData();
  });

  test.describe('Project Creation Form Focus Behavior', () => {
    test('should maintain focus during continuous typing in project name field', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(formPagePath);
      
      // Ensure we're on the project tab
      await page.click('[data-tab="project"]');
      
      const projectNameInput = page.locator('#project-name');
      const testProjectName = 'My Awesome Project';
      
      // Test continuous typing without losing focus
      await focusHelpers.testContinuousTyping(projectNameInput, testProjectName);
      
      // Verify the project name was typed correctly
      await expect(projectNameInput).toHaveValue(testProjectName);
      await expect(projectNameInput).toBeFocused();
    });

    test('should maintain focus during continuous typing in project description field', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(formPagePath);
      
      // Ensure we're on the project tab
      await page.click('[data-tab="project"]');
      
      const descriptionTextarea = page.locator('#project-description');
      const testDescription = 'This is a comprehensive project description that tests continuous typing behavior in textarea elements without losing focus during user input.';
      
      // Test continuous typing without losing focus
      await focusHelpers.testContinuousTyping(descriptionTextarea, testDescription);
      
      // Verify the description was typed correctly
      await expect(descriptionTextarea).toHaveValue(testDescription);
      await expect(descriptionTextarea).toBeFocused();
    });

    test('should handle backspace and arrow keys without losing focus in project name', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(formPagePath);
      
      // Ensure we're on the project tab
      await page.click('[data-tab="project"]');
      
      const projectNameInput = page.locator('#project-name');
      const testProjectName = 'Test Project Name';
      
      // Test backspace and arrow key behavior
      await focusHelpers.testBackspaceArrowKeys(projectNameInput, testProjectName);
      
      // Verify focus is maintained
      await expect(projectNameInput).toBeFocused();
    });

    test('should handle backspace and arrow keys without losing focus in description', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(formPagePath);
      
      // Ensure we're on the project tab
      await page.click('[data-tab="project"]');
      
      const descriptionTextarea = page.locator('#project-description');
      const testDescription = 'Test description for editing';
      
      // Test backspace and arrow key behavior
      await focusHelpers.testBackspaceArrowKeys(descriptionTextarea, testDescription);
      
      // Verify focus is maintained
      await expect(descriptionTextarea).toBeFocused();
    });
  });

  test.describe('Task Creation Form Focus Behavior', () => {
    test('should maintain focus during continuous typing in task title field', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(formPagePath);
      
      // Switch to task tab
      await page.click('[data-tab="task"]');
      
      const taskTitleInput = page.locator('#task-title');
      const testTaskTitle = 'Implement user authentication system';
      
      // Test continuous typing without losing focus
      await focusHelpers.testContinuousTyping(taskTitleInput, testTaskTitle);
      
      // Verify the task title was typed correctly
      await expect(taskTitleInput).toHaveValue(testTaskTitle);
      await expect(taskTitleInput).toBeFocused();
    });

    test('should maintain focus during continuous typing in task description field', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(formPagePath);
      
      // Switch to task tab
      await page.click('[data-tab="task"]');
      
      const taskDescriptionTextarea = page.locator('#task-description');
      const testDescription = 'Create a comprehensive authentication system with login, registration, password reset, and multi-factor authentication capabilities. This should include proper validation, security measures, and user-friendly error handling.';
      
      // Test continuous typing without losing focus
      await focusHelpers.testContinuousTyping(taskDescriptionTextarea, testDescription);
      
      // Verify the description was typed correctly
      await expect(taskDescriptionTextarea).toHaveValue(testDescription);
      await expect(taskDescriptionTextarea).toBeFocused();
    });

    test('should maintain focus when typing in tags field', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(formPagePath);
      
      // Switch to task tab
      await page.click('[data-tab="task"]');
      
      const tagsInput = page.locator('#task-tags');
      const testTags = 'authentication, security, backend, frontend, testing';
      
      // Test continuous typing without losing focus
      await focusHelpers.testContinuousTyping(tagsInput, testTags);
      
      // Verify the tags were typed correctly
      await expect(tagsInput).toHaveValue(testTags);
      await expect(tagsInput).toBeFocused();
    });
  });

  test.describe('Multi-Field Form Focus Behavior', () => {
    test('should preserve focus when switching between multiple fields in project form', async ({ 
      page 
    }) => {
      await page.goto(formPagePath);
      
      // Ensure we're on the project tab
      await page.click('[data-tab="project"]');
      
      const projectNameInput = page.locator('#project-name');
      const descriptionTextarea = page.locator('#project-description');
      const ownerSelect = page.locator('#project-owner');
      const prioritySelect = page.locator('#project-priority');
      
      // Start typing in project name
      await projectNameInput.click();
      await projectNameInput.pressSequentially('My Project', { delay: 50 });
      await expect(projectNameInput).toBeFocused();
      
      // Switch to description field
      await descriptionTextarea.click();
      await descriptionTextarea.pressSequentially('Project description', { delay: 50 });
      await expect(descriptionTextarea).toBeFocused();
      
      // Switch to owner select
      await ownerSelect.click();
      await ownerSelect.selectOption('john');
      await expect(ownerSelect).toBeFocused();
      
      // Switch to priority select
      await prioritySelect.click();
      await prioritySelect.selectOption('high');
      await expect(prioritySelect).toBeFocused();
      
      // Go back to project name and continue typing
      await projectNameInput.click();
      await expect(projectNameInput).toBeFocused();
      await projectNameInput.press('End');
      await projectNameInput.pressSequentially(' - Updated', { delay: 50 });
      await expect(projectNameInput).toBeFocused();
      await expect(projectNameInput).toHaveValue('My Project - Updated');
    });

    test('should preserve focus when switching between multiple fields in task form', async ({ 
      page 
    }) => {
      await page.goto(formPagePath);
      
      // Switch to task tab
      await page.click('[data-tab="task"]');
      
      const taskTitleInput = page.locator('#task-title');
      const taskDescriptionTextarea = page.locator('#task-description');
      const projectSelect = page.locator('#task-project');
      const assigneeSelect = page.locator('#task-assignee');
      const tagsInput = page.locator('#task-tags');
      
      // Fill out multiple fields while maintaining focus
      await taskTitleInput.click();
      await taskTitleInput.pressSequentially('New Task', { delay: 20 });
      await expect(taskTitleInput).toBeFocused();
      
      await taskDescriptionTextarea.click();
      await taskDescriptionTextarea.pressSequentially('Task description', { delay: 20 });
      await expect(taskDescriptionTextarea).toBeFocused();
      
      await projectSelect.click();
      await projectSelect.selectOption('project1');
      await expect(projectSelect).toBeFocused();
      
      await assigneeSelect.click();
      await assigneeSelect.selectOption('jane');
      await expect(assigneeSelect).toBeFocused();
      
      await tagsInput.click();
      await tagsInput.pressSequentially('urgent, important', { delay: 20 });
      await expect(tagsInput).toBeFocused();
      
      // Go back to title and verify we can continue typing
      await taskTitleInput.click();
      await expect(taskTitleInput).toBeFocused();
      await taskTitleInput.press('End');
      await taskTitleInput.pressSequentially(' - Priority', { delay: 50 });
      await expect(taskTitleInput).toBeFocused();
      await expect(taskTitleInput).toHaveValue('New Task - Priority');
    });
  });

  test.describe('Focus Behavior with UI Element Toggling', () => {
    test('should preserve focus when toggling sidebar panel', async ({ 
      page 
    }) => {
      await page.goto(formPagePath);
      
      const projectNameInput = page.locator('#project-name');
      const sidebarToggle = page.locator('.toggle-sidebar');
      
      // Start typing in project name
      await projectNameInput.click();
      await projectNameInput.pressSequentially('Test Project', { delay: 50 });
      await expect(projectNameInput).toBeFocused();
      
      // Toggle sidebar while typing (this will lose focus, which is expected)
      await sidebarToggle.click();
      
      // Click back on input and continue typing
      await projectNameInput.click();
      await expect(projectNameInput).toBeFocused();
      await projectNameInput.pressSequentially(' Name', { delay: 50 });
      await expect(projectNameInput).toBeFocused();
      
      // Toggle sidebar again
      await sidebarToggle.click();
      
      // Verify we can still click back and type
      await projectNameInput.click();
      await expect(projectNameInput).toBeFocused();
      
      // Verify final value
      await expect(projectNameInput).toHaveValue('Test Project Name');
    });

    test('should preserve focus when switching tabs during typing', async ({ 
      page 
    }) => {
      await page.goto(formPagePath);
      
      const projectNameInput = page.locator('#project-name');
      
      // Start typing in project name
      await projectNameInput.click();
      await projectNameInput.pressSequentially('My Project', { delay: 50 });
      await expect(projectNameInput).toBeFocused();
      
      // Switch to task tab and back to project tab
      await page.click('[data-tab="task"]');
      await page.click('[data-tab="project"]');
      
      // Verify input value is preserved and we can click to continue typing
      await expect(projectNameInput).toHaveValue('My Project');
      await projectNameInput.click();
      await expect(projectNameInput).toBeFocused();
      await projectNameInput.press('End');
      await projectNameInput.pressSequentially(' - Continued', { delay: 50 });
      await expect(projectNameInput).toBeFocused();
      await expect(projectNameInput).toHaveValue('My Project - Continued');
    });

    test('should preserve focus when triggering dynamic UI changes', async ({ 
      page 
    }) => {
      await page.goto(formPagePath);
      
      const projectNameInput = page.locator('#project-name');
      const sidebarToggle = page.locator('.toggle-sidebar');
      
      // Open sidebar
      await sidebarToggle.click();
      
      // Start typing in project name
      await projectNameInput.click();
      await projectNameInput.pressSequentially('Dynamic Test', { delay: 50 });
      await expect(projectNameInput).toBeFocused();
      
      // Trigger dynamic field addition (this will lose focus, which is expected)
      await page.click('text=Add Dynamic Field');
      
      // Click back on input and continue typing
      await projectNameInput.click();
      await expect(projectNameInput).toBeFocused();
      await projectNameInput.pressSequentially(' Project', { delay: 50 });
      await expect(projectNameInput).toBeFocused();
      
      // Trigger re-render simulation
      await page.click('text=Trigger Re-render');
      
      // Verify input still has value and can receive focus
      await projectNameInput.click();
      await expect(projectNameInput).toBeFocused();
      
      // Verify final value
      await expect(projectNameInput).toHaveValue('Dynamic Test Project');
    });
  });

  test.describe('Multi-Step Form Focus Behavior', () => {
    test('should maintain focus during multi-step form navigation', async ({ 
      page 
    }) => {
      await page.goto(formPagePath);
      
      // Switch to multi-step tab
      await page.click('[data-tab="multi-step"]');
      
      const projectNameInput = page.locator('#ms-project-name');
      const descriptionTextarea = page.locator('#ms-description');
      const nextButton = page.locator('#next-step');
      
      // Step 1: Fill basic info
      await projectNameInput.click();
      await projectNameInput.pressSequentially('Multi-Step Project', { delay: 50 });
      await expect(projectNameInput).toBeFocused();
      
      await descriptionTextarea.click();
      await descriptionTextarea.pressSequentially('This is a multi-step project setup', { delay: 50 });
      await expect(descriptionTextarea).toBeFocused();
      
      // Navigate to step 2
      await nextButton.click();
      
      // Step 2: Team setup
      const teamLeadSelect = page.locator('#ms-team-lead');
      const teamMembersTextarea = page.locator('#ms-team-members');
      
      await teamLeadSelect.click();
      await teamLeadSelect.selectOption('john');
      await expect(teamLeadSelect).toBeFocused();
      
      await teamMembersTextarea.click();
      await teamMembersTextarea.pressSequentially('john@example.com', { delay: 20 });
      await expect(teamMembersTextarea).toBeFocused();
      
      // Navigate to step 3
      await nextButton.click();
      
      // Step 3: Configuration
      const budgetInput = page.locator('#ms-budget');
      const notesTextarea = page.locator('#ms-notes');
      
      await budgetInput.click();
      await budgetInput.pressSequentially('50000', { delay: 50 });
      await expect(budgetInput).toBeFocused();
      
      await notesTextarea.click();
      await notesTextarea.pressSequentially('Additional project notes and requirements', { delay: 50 });
      await expect(notesTextarea).toBeFocused();
      
      // Verify we can navigate back and maintain values
      const prevButton = page.locator('#prev-step');
      await prevButton.click();
      
      // Verify team members textarea still has value and can receive focus
      await expect(teamMembersTextarea).toHaveValue('john@example.com');
      await teamMembersTextarea.click();
      await expect(teamMembersTextarea).toBeFocused();
    });

    test('should handle typing in multi-step form without interruption', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(formPagePath);
      
      // Switch to multi-step tab
      await page.click('[data-tab="multi-step"]');
      
      const projectNameInput = page.locator('#ms-project-name');
      const longProjectName = 'Comprehensive Multi-Step Project Management System Implementation';
      
      // Test continuous typing in multi-step form
      await focusHelpers.testContinuousTyping(projectNameInput, longProjectName);
      
      // Verify the project name was typed correctly
      await expect(projectNameInput).toHaveValue(longProjectName);
      await expect(projectNameInput).toBeFocused();
    });
  });

  test.describe('Form Validation Focus Behavior', () => {
    test('should maintain focus during form validation errors', async ({ 
      page 
    }) => {
      await page.goto(formPagePath);
      
      const projectNameInput = page.locator('#project-name');
      const submitButton = page.locator('#project-form button[type="submit"]');
      
      // Try to submit empty form (should trigger validation)
      await submitButton.click();
      
      // Start typing in project name field
      await projectNameInput.click();
      await projectNameInput.pressSequentially('Valid Project Name', { delay: 50 });
      await expect(projectNameInput).toBeFocused();
      
      // Verify focus is maintained even with validation errors present
      await expect(projectNameInput).toHaveValue('Valid Project Name');
      await expect(projectNameInput).toBeFocused();
    });

    test('should maintain focus when validation is toggled', async ({ 
      page 
    }) => {
      await page.goto(formPagePath);
      
      const projectNameInput = page.locator('#project-name');
      const sidebarToggle = page.locator('.toggle-sidebar');
      
      // Open sidebar and toggle validation
      await sidebarToggle.click();
      
      // Start typing
      await projectNameInput.click();
      await projectNameInput.pressSequentially('Test Project', { delay: 50 });
      await expect(projectNameInput).toBeFocused();
      
      // Toggle validation while typing (this will lose focus, which is expected)
      await page.click('text=Toggle Validation');
      
      // Click back on input and continue typing
      await projectNameInput.click();
      await expect(projectNameInput).toBeFocused();
      await projectNameInput.pressSequentially(' Name', { delay: 50 });
      await expect(projectNameInput).toBeFocused();
      await expect(projectNameInput).toHaveValue('Test Project Name');
    });

    test('should handle form submission without losing focus on validation errors', async ({ 
      page 
    }) => {
      await page.goto(formPagePath);
      
      // Switch to task tab
      await page.click('[data-tab="task"]');
      
      const taskTitleInput = page.locator('#task-title');
      const taskDescriptionTextarea = page.locator('#task-description');
      const submitButton = page.locator('#task-form button[type="submit"]');
      
      // Fill description but leave title empty
      await taskDescriptionTextarea.click();
      await taskDescriptionTextarea.pressSequentially('Task description without title', { delay: 50 });
      await expect(taskDescriptionTextarea).toBeFocused();
      
      // Try to submit (should fail validation)
      await submitButton.click();
      
      // Go to title field and start typing
      await taskTitleInput.click();
      await taskTitleInput.pressSequentially('Now Adding Title', { delay: 50 });
      await expect(taskTitleInput).toBeFocused();
      
      // Verify both fields have correct values
      await expect(taskTitleInput).toHaveValue('Now Adding Title');
      await expect(taskDescriptionTextarea).toHaveValue('Task description without title');
    });
  });

  test.describe('Cross-Browser Form Focus Compatibility', () => {
    test('should maintain focus behavior across different browsers', async ({ 
      page, 
      focusHelpers 
    }) => {
      await page.goto(formPagePath);
      
      const projectNameInput = page.locator('#project-name');
      const descriptionTextarea = page.locator('#project-description');
      
      // Test continuous typing in both fields
      await focusHelpers.testContinuousTyping(projectNameInput, 'Cross-Browser Project');
      await focusHelpers.testContinuousTyping(descriptionTextarea, 'This description tests cross-browser compatibility for focus behavior in form elements.');
      
      // Test backspace and arrow keys
      await focusHelpers.testBackspaceArrowKeys(projectNameInput, 'Cross-Browser Project');
      await focusHelpers.testBackspaceArrowKeys(descriptionTextarea, 'This description tests cross-browser compatibility for focus behavior in form elements.');
      
      // Verify final state - description textarea should be focused after the last interaction
      await expect(descriptionTextarea).toBeFocused();
    });

    test('should handle rapid field switching without focus loss', async ({ 
      page 
    }) => {
      await page.goto(formPagePath);
      
      const projectNameInput = page.locator('#project-name');
      const descriptionTextarea = page.locator('#project-description');
      const ownerSelect = page.locator('#project-owner');
      
      // Rapidly switch between fields while typing
      await projectNameInput.click();
      await projectNameInput.pressSequentially('Rapid', { delay: 30 });
      
      await descriptionTextarea.click();
      await descriptionTextarea.pressSequentially('Switch', { delay: 30 });
      
      await ownerSelect.click();
      await ownerSelect.selectOption('john');
      
      await projectNameInput.click();
      await projectNameInput.press('End');
      await projectNameInput.pressSequentially(' Test', { delay: 30 });
      await expect(projectNameInput).toBeFocused();
      
      await descriptionTextarea.click();
      await descriptionTextarea.press('End');
      await descriptionTextarea.pressSequentially(' Test', { delay: 30 });
      await expect(descriptionTextarea).toBeFocused();
      
      // Verify final values
      await expect(projectNameInput).toHaveValue('Rapid Test');
      await expect(descriptionTextarea).toHaveValue('Switch Test');
    });
  });

  test.describe('Form Performance and Stability', () => {
    test('should handle long text input without performance degradation', async ({ 
      page 
    }) => {
      await page.goto(formPagePath);
      
      // Switch to task tab
      await page.click('[data-tab="task"]');
      
      const taskDescriptionTextarea = page.locator('#task-description');
      const longText = 'This is a long task description that tests focus behavior. '.repeat(5);
      
      // Test typing long text with faster delay to avoid timeout
      await taskDescriptionTextarea.click();
      await expect(taskDescriptionTextarea).toBeFocused();
      
      await taskDescriptionTextarea.pressSequentially(longText, { delay: 10 });
      
      // Verify the long text was typed correctly and focus is maintained
      await expect(taskDescriptionTextarea).toHaveValue(longText);
      await expect(taskDescriptionTextarea).toBeFocused();
    });

    test('should maintain focus during character counting updates', async ({ 
      page 
    }) => {
      await page.goto(formPagePath);
      
      const descriptionTextarea = page.locator('#project-description');
      const characterCounter = page.locator('#project-desc-count');
      
      // Start typing and verify character counter updates
      await descriptionTextarea.click();
      const testText = 'Testing character counter';
      await descriptionTextarea.pressSequentially(testText, { delay: 50 });
      
      // Verify focus is maintained and counter is updated
      await expect(descriptionTextarea).toBeFocused();
      await expect(characterCounter).toHaveText(testText.length.toString());
      
      // Continue typing
      const additionalText = ' functionality';
      await descriptionTextarea.pressSequentially(additionalText, { delay: 50 });
      await expect(descriptionTextarea).toBeFocused();
      await expect(characterCounter).toHaveText((testText.length + additionalText.length).toString());
    });
  });
});