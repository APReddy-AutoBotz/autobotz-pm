import { FullConfig } from '@playwright/test';
import { existsSync } from 'fs';
import path from 'path';

async function globalTeardown(config: FullConfig) {
  console.log('🧹 Cleaning up Playwright E2E test environment...');
  
  // Clean up test database and uploads
  try {
    const fs = await import('fs/promises');
    const testDbPath = path.join(__dirname, '../../../../packages/db/test-playwright.db');
    const uploadDir = path.join(__dirname, '../../../../data/test-uploads');
    
    if (existsSync(testDbPath)) {
      await fs.unlink(testDbPath);
    }
    
    if (existsSync(uploadDir)) {
      await fs.rm(uploadDir, { recursive: true, force: true });
    }
    
    console.log('✅ Playwright E2E test environment cleanup complete');
  } catch (error) {
    console.warn('⚠️  Warning: Could not clean up all test files:', error);
  }
}

export default globalTeardown;