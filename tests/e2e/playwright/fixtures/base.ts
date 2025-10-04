import { test as base } from '@playwright/test';
import { TestDataManager, TestUser, TestOrganization } from './test-data';
import { AuthHelpers } from './auth-helpers';
import { FocusHelpers } from './focus-helpers';

// Extend the base test with our custom fixtures
export const test = base.extend<{
  testData: TestDataManager;
  authHelpers: AuthHelpers;
  focusHelpers: FocusHelpers;
  testUser: TestUser;
  testOrg: TestOrganization;
}>({
  // Test data manager fixture
  testData: async ({}, use) => {
    const testData = new TestDataManager();
    await use(testData);
    await testData.disconnect();
  },

  // Auth helpers fixture
  authHelpers: async ({ page }, use) => {
    const authHelpers = new AuthHelpers(page);
    await use(authHelpers);
  },

  // Focus helpers fixture
  focusHelpers: async ({ page }, use) => {
    const focusHelpers = new FocusHelpers(page);
    await use(focusHelpers);
  },

  // Test organization fixture
  testOrg: async ({ testData }, use) => {
    const org = await testData.createTestOrganization();
    await use(org);
    // Cleanup happens in testData fixture
  },

  // Test user fixture
  testUser: async ({ testData, testOrg }, use) => {
    const user = await testData.createTestUser(testOrg.id, 'MEMBER');
    await use(user);
    // Cleanup happens in testData fixture
  },
});

export { expect } from '@playwright/test';