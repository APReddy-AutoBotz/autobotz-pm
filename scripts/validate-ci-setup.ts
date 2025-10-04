#!/usr/bin/env tsx

/**
 * Comprehensive CI Pipeline Validation Script
 * Verifies that all CI pipeline components are properly configured for app stabilization
 */

import { execSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import path from 'path';

interface ValidationResult {
  name: string;
  passed: boolean;
  message: string;
  category: 'setup' | 'scripts' | 'files' | 'pipeline';
}

const results: ValidationResult[] = [];

function validateCommand(name: string, command: string, expectFailure = false, category: ValidationResult['category'] = 'scripts'): void {
  try {
    console.log(`🔍 Testing: ${name}`);
    execSync(command, { stdio: 'pipe', timeout: 30000 });
    results.push({
      name,
      passed: !expectFailure,
      message: expectFailure ? 'Expected failure but command succeeded' : 'Command executed successfully',
      category
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    results.push({
      name,
      passed: expectFailure,
      message: expectFailure ? 'Command failed as expected' : `Command failed: ${errorMessage.split('\n')[0]}`,
      category
    });
  }
}

function validateFileExists(name: string, filePath: string, category: ValidationResult['category'] = 'files'): void {
  const exists = existsSync(filePath);
  results.push({
    name,
    passed: exists,
    message: exists ? 'File exists' : `File not found: ${filePath}`,
    category
  });
}

function validatePackageJson(): void {
  try {
    const packageJson = JSON.parse(readFileSync('package.json', 'utf-8'));
    
    // Check package manager configuration
    const hasPackageManager = packageJson.packageManager?.includes('pnpm');
    results.push({
      name: 'Package manager (pnpm)',
      passed: hasPackageManager,
      message: hasPackageManager ? 'pnpm configured correctly' : 'pnpm not configured in packageManager field',
      category: 'setup'
    });
    
    // Check engines
    const hasNodeEngine = packageJson.engines?.node;
    results.push({
      name: 'Node.js engine requirement',
      passed: !!hasNodeEngine,
      message: hasNodeEngine ? `Node ${hasNodeEngine} required` : 'Node.js engine requirement missing',
      category: 'setup'
    });
    
    // Check CI scripts
    const requiredScripts = [
      'ci:install',
      'ci:dedupe', 
      'ci:lint',
      'ci:typecheck',
      'ci:scan',
      'ci:test:e2e',
      'ci:build',
      'ci:pipeline'
    ];
    
    requiredScripts.forEach(script => {
      const exists = !!packageJson.scripts?.[script];
      results.push({
        name: `CI script: ${script}`,
        passed: exists,
        message: exists ? 'Script defined' : 'Script missing',
        category: 'scripts'
      });
    });
    
  } catch (error) {
    results.push({
      name: 'Package.json validation',
      passed: false,
      message: `Failed to parse package.json: ${error}`,
      category: 'setup'
    });
  }
}

function validateWorkflowFile(): void {
  try {
    const workflowPath = '.github/workflows/quality-checks.yml';
    if (!existsSync(workflowPath)) {
      results.push({
        name: 'CI workflow file',
        passed: false,
        message: 'Workflow file not found',
        category: 'pipeline'
      });
      return;
    }
    
    const workflow = readFileSync(workflowPath, 'utf-8');
    
    // Check for required jobs
    const requiredJobs = [
      'setup-and-install',
      'lint-and-format',
      'typecheck',
      'dynamic-key-scan',
      'e2e-tests',
      'build',
      'windows-compatibility'
    ];
    
    requiredJobs.forEach(job => {
      const hasJob = workflow.includes(`${job}:`);
      results.push({
        name: `CI job: ${job}`,
        passed: hasJob,
        message: hasJob ? 'Job defined' : 'Job missing',
        category: 'pipeline'
      });
    });
    
    // Check for pnpm usage
    const usesPnpm = workflow.includes('pnpm/action-setup') && workflow.includes('pnpm install');
    results.push({
      name: 'pnpm in CI workflow',
      passed: usesPnpm,
      message: usesPnpm ? 'pnpm properly configured' : 'pnpm not configured in workflow',
      category: 'pipeline'
    });
    
    // Check for artifact uploads
    const hasArtifacts = workflow.includes('upload-artifact@v4');
    results.push({
      name: 'Artifact uploads',
      passed: hasArtifacts,
      message: hasArtifacts ? 'Artifact uploads configured' : 'No artifact uploads found',
      category: 'pipeline'
    });
    
  } catch (error) {
    results.push({
      name: 'Workflow validation',
      passed: false,
      message: `Failed to validate workflow: ${error}`,
      category: 'pipeline'
    });
  }
}

async function main() {
  console.log('🚀 Validating Comprehensive CI Pipeline for App Stabilization...\n');

  // Validate package.json configuration
  console.log('📦 Validating package.json configuration...');
  validatePackageJson();

  // Validate CI workflow
  console.log('⚙️  Validating CI workflow...');
  validateWorkflowFile();

  // Validate core CI commands (skip heavy operations for validation)
  console.log('🔧 Validating CI commands...');
  validateCommand('Dynamic key scan', 'pnpm scan:dynamic-keys', false, 'scripts');
  
  // Validate E2E test commands (check if they exist without running)
  console.log('🎭 Validating E2E test commands...');
  validateCommand('Playwright validation', 'pnpm test:e2e:playwright:validate', false, 'scripts');
  
  // Check if Playwright test commands are valid (without dry-run which isn't supported)
  try {
    execSync('playwright test --help', { stdio: 'pipe', timeout: 10000 });
    results.push({
      name: 'Playwright CLI available',
      passed: true,
      message: 'Playwright CLI is available',
      category: 'scripts'
    });
  } catch (error) {
    results.push({
      name: 'Playwright CLI available',
      passed: false,
      message: 'Playwright CLI not available',
      category: 'scripts'
    });
  }
  
  // Validate file structure
  console.log('📁 Validating file structure...');
  validateFileExists('Playwright config', 'playwright.config.ts');
  validateFileExists('pnpm workspace config', 'pnpm-workspace.yaml');
  validateFileExists('CI workflow', '.github/workflows/quality-checks.yml');
  validateFileExists('Auth E2E test', 'tests/e2e/playwright/auth.spec.ts');
  validateFileExists('Form E2E test', 'tests/e2e/playwright/form.spec.ts');
  validateFileExists('Shortcuts E2E test', 'tests/e2e/playwright/shortcuts.spec.ts');
  validateFileExists('Dynamic key scanner', 'scripts/scan-dynamic-keys.ts');
  validateFileExists('Windows path test script', 'scripts/test-windows-paths.js');
  
  // Print results by category
  console.log('\n📊 Validation Results:');
  console.log('='.repeat(80));
  
  const categories = ['setup', 'scripts', 'files', 'pipeline'] as const;
  let totalPassed = 0;
  let totalFailed = 0;
  
  categories.forEach(category => {
    const categoryResults = results.filter(r => r.category === category);
    if (categoryResults.length === 0) return;
    
    console.log(`\n📋 ${category.toUpperCase()}:`);
    console.log('-'.repeat(40));
    
    let categoryPassed = 0;
    let categoryFailed = 0;
    
    categoryResults.forEach(result => {
      const status = result.passed ? '✅' : '❌';
      console.log(`${status} ${result.name}: ${result.message}`);
      if (result.passed) {
        categoryPassed++;
        totalPassed++;
      } else {
        categoryFailed++;
        totalFailed++;
      }
    });
    
    console.log(`   Summary: ${categoryPassed} passed, ${categoryFailed} failed`);
  });
  
  console.log('\n' + '='.repeat(80));
  console.log(`📈 OVERALL SUMMARY: ${totalPassed} passed, ${totalFailed} failed`);
  
  if (totalFailed === 0) {
    console.log('\n🎉 Comprehensive CI Pipeline validation complete!');
    console.log('✅ All components are properly configured for app stabilization.');
    console.log('\n🚀 Ready for CI/CD with:');
    console.log('   - pnpm workspace management');
    console.log('   - TypeScript strict checking');
    console.log('   - Dynamic key violation scanning');
    console.log('   - Focus behavior E2E tests');
    console.log('   - Windows path compatibility');
    console.log('   - Artifact uploads on failure');
  } else {
    console.log('\n⚠️  Some validations failed. Please review the issues above.');
    console.log('\n🔧 Common fixes:');
    console.log('   - Run `pnpm install` to ensure dependencies are installed');
    console.log('   - Check that all required scripts are defined in package.json');
    console.log('   - Verify CI workflow file exists and has required jobs');
    console.log('   - Ensure E2E test files are present');
    process.exit(1);
  }
}

main().catch(console.error);