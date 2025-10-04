import { chromium, FullConfig } from '@playwright/test';
import { execSync } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import path from 'path';

async function globalSetup(config: FullConfig) {
  console.log('🚀 Setting up Playwright E2E test environment...');
  
  // Ensure test results directory exists
  const testResultsDir = path.join(__dirname, '../test-results');
  if (!existsSync(testResultsDir)) {
    mkdirSync(testResultsDir, { recursive: true });
  }
  
  // Set test environment variables
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'file:./test-playwright.db';
  process.env.JWT_SECRET = 'test-secret-key-for-playwright-testing-very-long-and-secure';
  process.env.PORT = '3001';
  process.env.UPLOAD_DIR = './data/test-uploads';
  process.env.ENABLE_AI = 'false'; // Default to disabled for consistent testing
  
  // Ensure upload directory exists
  const uploadDir = path.join(__dirname, '../../../../data/test-uploads');
  if (!existsSync(uploadDir)) {
    mkdirSync(uploadDir, { recursive: true });
  }
  
  try {
    // Generate Prisma client for test database
    console.log('📦 Generating Prisma client...');
    execSync('pnpm db:generate', { 
      cwd: path.join(__dirname, '../../../..'),
      stdio: 'inherit' 
    });
    
    // Push database schema
    console.log('🗄️  Setting up test database...');
    execSync('pnpm db:push', { 
      cwd: path.join(__dirname, '../../../..'),
      stdio: 'inherit',
      env: { ...process.env, DATABASE_URL: 'file:./test-playwright.db' }
    });
    
    console.log('✅ Playwright E2E test environment setup complete');
  } catch (error) {
    console.error('❌ Failed to setup Playwright E2E test environment:', error);
    throw error;
  }
}

export default globalSetup;