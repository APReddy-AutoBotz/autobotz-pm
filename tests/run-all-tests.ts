#!/usr/bin/env tsx

import { execSync } from 'child_process';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';

interface TestResult {
  suite: string;
  passed: boolean;
  duration: number;
  error?: string;
  coverage?: any;
}

interface TestReport {
  timestamp: string;
  totalDuration: number;
  results: TestResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    coverage: {
      statements: number;
      branches: number;
      functions: number;
      lines: number;
    };
  };
}

async function runTestSuite(name: string, command: string, cwd?: string): Promise<TestResult> {
  console.log(`\n🧪 Running ${name}...`);
  const startTime = Date.now();
  
  try {
    const output = execSync(command, {
      cwd: cwd || process.cwd(),
      stdio: 'inherit',
      encoding: 'utf8'
    });
    
    const duration = Date.now() - startTime;
    console.log(`✅ ${name} completed in ${duration}ms`);
    
    return {
      suite: name,
      passed: true,
      duration
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;
    console.error(`❌ ${name} failed after ${duration}ms`);
    console.error(error.message);
    
    return {
      suite: name,
      passed: false,
      duration,
      error: error.message
    };
  }
}

async function main() {
  console.log('🚀 Starting comprehensive test suite...\n');
  
  const startTime = Date.now();
  const results: TestResult[] = [];
  
  // Ensure test results directory exists
  const testResultsDir = path.join(__dirname, 'results');
  if (!existsSync(testResultsDir)) {
    mkdirSync(testResultsDir, { recursive: true });
  }
  
  // 1. Unit Tests - API
  results.push(await runTestSuite(
    'API Unit Tests',
    'npm run test',
    path.join(__dirname, '../apps/api')
  ));
  
  // 2. Unit Tests - Web
  results.push(await runTestSuite(
    'Web Unit Tests',
    'npm run test',
    path.join(__dirname, '../apps/web')
  ));
  
  // 3. Unit Tests - Packages
  results.push(await runTestSuite(
    'Packages Unit Tests',
    'npm run test --workspaces',
    path.join(__dirname, '..')
  ));
  
  // 4. Integration Tests
  results.push(await runTestSuite(
    'Integration Tests',
    'npx vitest run --config tests/integration/vitest.config.ts',
    path.join(__dirname, '..')
  ));
  
  // 5. End-to-End Tests
  results.push(await runTestSuite(
    'End-to-End Tests',
    'npx vitest run --config tests/e2e/vitest.config.ts',
    path.join(__dirname, '..')
  ));
  
  // 6. Security Audit Tests
  results.push(await runTestSuite(
    'Security Audit Tests',
    'npx vitest run tests/security/security-audit.test.ts',
    path.join(__dirname, '..')
  ));
  
  // 7. Performance Tests (subset of E2E)
  results.push(await runTestSuite(
    'Performance Tests',
    'npx vitest run tests/e2e/scenarios/performance.test.ts',
    path.join(__dirname, '..')
  ));
  
  // 8. OpenAPI Validation Tests
  results.push(await runTestSuite(
    'OpenAPI Validation Tests',
    'npx vitest run tests/e2e/scenarios/openapi-validation.test.ts',
    path.join(__dirname, '..')
  ));
  
  // 9. Type Checking
  results.push(await runTestSuite(
    'TypeScript Type Checking',
    'npm run typecheck',
    path.join(__dirname, '..')
  ));
  
  // 10. Linting
  results.push(await runTestSuite(
    'ESLint Code Quality',
    'npm run lint',
    path.join(__dirname, '..')
  ));
  
  // 11. Code Formatting
  results.push(await runTestSuite(
    'Prettier Code Formatting',
    'npm run format:check',
    path.join(__dirname, '..')
  ));
  
  const totalDuration = Date.now() - startTime;
  
  // Generate test report
  const report: TestReport = {
    timestamp: new Date().toISOString(),
    totalDuration,
    results,
    summary: {
      total: results.length,
      passed: results.filter(r => r.passed).length,
      failed: results.filter(r => !r.passed).length,
      coverage: {
        statements: 0, // Would be calculated from actual coverage reports
        branches: 0,
        functions: 0,
        lines: 0
      }
    }
  };
  
  // Save test report
  const reportPath = path.join(testResultsDir, 'test-report.json');
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
  
  // Print summary
  console.log('\n📊 Test Summary:');
  console.log('================');
  console.log(`Total Duration: ${totalDuration}ms (${(totalDuration / 1000).toFixed(2)}s)`);
  console.log(`Total Tests: ${report.summary.total}`);
  console.log(`Passed: ${report.summary.passed}`);
  console.log(`Failed: ${report.summary.failed}`);
  console.log(`Success Rate: ${((report.summary.passed / report.summary.total) * 100).toFixed(1)}%`);
  
  if (report.summary.failed > 0) {
    console.log('\n❌ Failed Test Suites:');
    results.filter(r => !r.passed).forEach(result => {
      console.log(`  - ${result.suite}: ${result.error}`);
    });
  }
  
  console.log(`\n📄 Full report saved to: ${reportPath}`);
  
  // Exit with error code if any tests failed
  if (report.summary.failed > 0) {
    process.exit(1);
  } else {
    console.log('\n🎉 All tests passed!');
    process.exit(0);
  }
}

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

main().catch((error) => {
  console.error('❌ Test runner failed:', error);
  process.exit(1);
});