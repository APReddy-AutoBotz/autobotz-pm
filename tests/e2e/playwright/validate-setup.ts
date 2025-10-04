#!/usr/bin/env tsx

/**
 * Validation script for Playwright E2E setup
 * This script verifies that all components are properly configured
 */

import { existsSync } from 'fs';
import path from 'path';

interface ValidationResult {
  name: string;
  passed: boolean;
  message: string;
}

const results: ValidationResult[] = [];

function validate(name: string, condition: boolean, message: string) {
  results.push({
    name,
    passed: condition,
    message: condition ? `✅ ${message}` : `❌ ${message}`
  });
}

async function validatePlaywrightSetup() {
  console.log('🔍 Validating Playwright E2E Setup...\n');

  // Check if Playwright is installed
  try {
    require('@playwright/test');
    validate('Playwright Installation', true, 'Playwright is installed');
  } catch (error) {
    validate('Playwright Installation', false, 'Playwright is not installed');
  }

  // Check configuration files
  const configPath = path.join(process.cwd(), 'playwright.config.ts');
  validate('Configuration File', existsSync(configPath), 'playwright.config.ts exists');

  // Check test directory structure
  const testDir = path.join(process.cwd(), 'tests/e2e/playwright');
  validate('Test Directory', existsSync(testDir), 'Test directory exists');

  // Check fixtures
  const fixturesDir = path.join(testDir, 'fixtures');
  validate('Fixtures Directory', existsSync(fixturesDir), 'Fixtures directory exists');

  const baseFixture = path.join(fixturesDir, 'base.ts');
  validate('Base Fixture', existsSync(baseFixture), 'Base fixture exists');

  const testDataFixture = path.join(fixturesDir, 'test-data.ts');
  validate('Test Data Fixture', existsSync(testDataFixture), 'Test data fixture exists');

  const authFixture = path.join(fixturesDir, 'auth-helpers.ts');
  validate('Auth Fixture', existsSync(authFixture), 'Auth helpers fixture exists');

  const focusFixture = path.join(fixturesDir, 'focus-helpers.ts');
  validate('Focus Fixture', existsSync(focusFixture), 'Focus helpers fixture exists');

  // Check setup files
  const setupDir = path.join(testDir, 'setup');
  validate('Setup Directory', existsSync(setupDir), 'Setup directory exists');

  const globalSetup = path.join(setupDir, 'global-setup.ts');
  validate('Global Setup', existsSync(globalSetup), 'Global setup file exists');

  const globalTeardown = path.join(setupDir, 'global-teardown.ts');
  validate('Global Teardown', existsSync(globalTeardown), 'Global teardown file exists');

  // Check example test
  const exampleTest = path.join(testDir, 'example.spec.ts');
  validate('Example Test', existsSync(exampleTest), 'Example test file exists');

  // Check test results directory
  const testResultsDir = path.join(testDir, 'test-results');
  validate('Test Results Directory', existsSync(testResultsDir), 'Test results directory exists');

  // Check Prisma client
  try {
    require('@autobotz-pm/db');
    validate('Prisma Client', true, 'Prisma client is available');
  } catch (error) {
    validate('Prisma Client', false, 'Prisma client is not available - run pnpm db:generate');
  }

  // Check package.json scripts
  const packageJson = require(path.join(process.cwd(), 'package.json'));
  const hasPlaywrightScripts = packageJson.scripts && packageJson.scripts['test:e2e:playwright'];
  validate('Package Scripts', hasPlaywrightScripts, 'Playwright scripts are configured in package.json');

  // Print results
  console.log('\n📊 Validation Results:\n');
  
  let passed = 0;
  let failed = 0;

  results.forEach(result => {
    console.log(result.message);
    if (result.passed) {
      passed++;
    } else {
      failed++;
    }
  });

  console.log(`\n📈 Summary: ${passed} passed, ${failed} failed\n`);

  if (failed === 0) {
    console.log('🎉 Playwright E2E setup is complete and ready to use!');
    console.log('\nNext steps:');
    console.log('1. Run tests: pnpm test:e2e:playwright');
    console.log('2. Run with UI: pnpm test:e2e:playwright:ui');
    console.log('3. Debug tests: pnpm test:e2e:playwright:debug');
  } else {
    console.log('⚠️  Some validation checks failed. Please fix the issues above.');
    process.exit(1);
  }
}

// Run validation if this script is executed directly
if (require.main === module) {
  validatePlaywrightSetup().catch(error => {
    console.error('❌ Validation failed:', error);
    process.exit(1);
  });
}

export { validatePlaywrightSetup };