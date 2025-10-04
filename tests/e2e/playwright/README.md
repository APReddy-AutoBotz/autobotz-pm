# Playwright E2E Testing Framework

This directory contains the Playwright E2E testing framework setup for the AutoBotZ PM application.

## Overview

The Playwright framework is configured to test critical user flows with a focus on:
- Input focus stability and continuous typing behavior
- Global shortcut blocking during typing
- Cross-browser compatibility
- Mobile responsiveness
- Authentication flows
- Form interactions

## Directory Structure

```
tests/e2e/playwright/
├── fixtures/           # Test fixtures and helpers
│   ├── base.ts         # Base test configuration with custom fixtures
│   ├── test-data.ts    # Database test data management
│   ├── auth-helpers.ts # Authentication helper functions
│   └── focus-helpers.ts # Focus behavior testing utilities
├── setup/              # Global setup and teardown
│   ├── global-setup.ts
│   └── global-teardown.ts
├── example.spec.ts     # Example test demonstrating setup
└── README.md          # This file
```

## Configuration

The Playwright configuration is defined in `playwright.config.ts` at the project root and includes:

- **Headless by default**: Tests run in headless mode for CI/CD
- **Traces on failure**: Automatic trace collection when tests fail
- **Screenshots on failure**: Screenshots captured for failed tests
- **Video on failure**: Video recordings retained for failed tests
- **Multiple browsers**: Chrome, Firefox, Safari, Edge, and mobile browsers
- **Parallel execution**: Tests run in parallel for faster execution

## Test Projects

The framework is configured to run tests across multiple browser projects:

- **Desktop Browsers**: Chrome, Firefox, Safari, Edge
- **Mobile Browsers**: Mobile Chrome (Pixel 5), Mobile Safari (iPhone 12)
- **Branded Browsers**: Microsoft Edge, Google Chrome

## Running Tests

### Basic Commands

```bash
# Run all Playwright tests
pnpm test:e2e:playwright

# Run tests with browser UI visible
pnpm test:e2e:playwright:headed

# Debug tests interactively
pnpm test:e2e:playwright:debug

# Open Playwright UI for test development
pnpm test:e2e:playwright:ui
```

### Specific Test Execution

```bash
# Run specific test file
npx playwright test example.spec.ts

# Run tests matching a pattern
npx playwright test --grep "focus"

# Run tests in specific browser
npx playwright test --project=chromium

# Run tests with specific reporter
npx playwright test --reporter=html
```

## Test Fixtures

### Base Fixtures

The `base.ts` fixture provides:
- `testData`: Database test data management
- `authHelpers`: Authentication utilities
- `focusHelpers`: Focus behavior testing utilities
- `testUser`: Pre-created test user
- `testOrg`: Pre-created test organization

### Usage Example

```typescript
import { test, expect } from './fixtures/base';

test('should test login flow', async ({ page, testUser, authHelpers }) => {
  await authHelpers.login(testUser);
  await expect(page).toHaveURL(/\/dashboard/);
});
```

## Focus Testing Utilities

The `FocusHelpers` class provides specialized methods for testing input focus behavior:

- `testContinuousTyping()`: Verify uninterrupted typing
- `testBackspaceArrowKeys()`: Test navigation key behavior
- `testShortcutBlocking()`: Verify global shortcuts don't interfere
- `testFocusRestoration()`: Test focus after re-renders
- `testMultiFieldForm()`: Test tab navigation between fields

## Test Data Management

The `TestDataManager` class handles:
- Creating test organizations and users
- Setting up test projects and tasks
- Cleaning up test data between tests
- Managing database connections

## Environment Setup

Tests use a separate test database (`test-playwright.db`) and isolated environment:

- `NODE_ENV=test`
- `DATABASE_URL=file:./test-playwright.db`
- `JWT_SECRET=test-secret-key-for-playwright-testing-very-long-and-secure`
- `PORT=3001`
- `UPLOAD_DIR=./data/test-uploads`
- `ENABLE_AI=false`

## CI/CD Integration

The framework is configured for CI/CD with:
- Retry logic for flaky tests
- Artifact collection (traces, screenshots, videos)
- Parallel execution control
- Proper cleanup and teardown

## Best Practices

1. **Use Page Object Model**: Create page objects for complex interactions
2. **Leverage Fixtures**: Use the provided fixtures for common setup
3. **Test Focus Behavior**: Use `FocusHelpers` for input focus testing
4. **Clean Test Data**: Always clean up test data between tests
5. **Use Stable Selectors**: Prefer semantic selectors over CSS classes
6. **Test Across Browsers**: Ensure cross-browser compatibility
7. **Handle Async Operations**: Properly wait for elements and actions

## Debugging

### Local Debugging

```bash
# Run with browser visible
pnpm test:e2e:playwright:headed

# Interactive debugging
pnpm test:e2e:playwright:debug

# Open test results in browser
npx playwright show-report
```

### CI Debugging

When tests fail in CI, check the uploaded artifacts:
- HTML report with test results
- Screenshots of failures
- Video recordings of failed tests
- Trace files for detailed debugging

## Adding New Tests

1. Create test files in the `tests/e2e/playwright/` directory
2. Use the base fixtures from `./fixtures/base`
3. Follow the naming convention: `*.spec.ts`
4. Group related tests using `test.describe()`
5. Use appropriate helpers for focus and auth testing

Example:

```typescript
import { test, expect } from './fixtures/base';

test.describe('Feature Name', () => {
  test.beforeEach(async ({ testData }) => {
    await testData.cleanupTestData();
  });

  test('should test specific behavior', async ({ page, focusHelpers }) => {
    // Test implementation
  });
});
```